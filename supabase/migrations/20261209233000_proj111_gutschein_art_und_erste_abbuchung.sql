-- ---------------------------------------------------------------------------
-- PROJ-111: Gutschein -- Dauerrabatt oder nur die erste Abbuchung
--
-- Ein Gutschein senkte bisher den Preis des ersten Abos fuer immer: Der
-- rabattierte Betrag wurde zu subscriptions.price, und der Lastschriftlauf
-- buchte ihn Zyklus fuer Zyklus ab. Ein 20-%-Code war damit kein
-- Willkommensrabatt, sondern ein Dauerpreis von -20 %.
--
-- Ab jetzt entscheidet der Betreiber beim Anlegen des Codes, welches von
-- beidem gilt.
--
-- Entscheidung des Betreibers (2026-12-09): Der Rabatt der zweiten Art endet
-- **nach der ersten Abbuchung** -- nicht an einem Datum. Der naheliegende Weg
-- waere eine Vormerkung zum naechsten Zyklusbeginn gewesen (die Mechanik aus
-- PROJ-102 liegt bereit) und er waere falsch: Wer kurz vor Zyklusende
-- einsteigt und fuer diesen Zyklus keinen Lauf mehr bekommt, wird erstmals im
-- naechsten Zyklus abgebucht. Da ist die Vormerkung schon faellig, und der
-- Rabatt verfaellt, ohne dass jemand davon erfaehrt.
--
-- „Abgebucht" ist in diesem Projekt ein genauer Zeitpunkt: die Bestaetigung
-- des Bankuploads, in der aus Lastschriftpositionen Rechnungen werden
-- (PROJ-61). Genau dort endet der Rabatt -- und nirgends sonst. Ein Lauf, der
-- heruntergeladen, von der Bank abgelehnt, korrigiert oder verworfen wird,
-- verbraucht ihn deshalb nicht (PROJ-47).
--
-- Was diese Migration kann und was nicht:
--   Sie bringt die Art am Gutschein, den Merker am Abo, die Art in die
--   Gutscheinpruefung fuer den Kunden und das Abraeumen des Merkers in die
--   Freigabe des Lastschriftlaufs.
--   Sie aendert *keinen* bestehenden Gutschein und *kein* bestehendes Abo:
--   Alle Bestandscodes sind 'permanent', so haben sie immer gewirkt, und kein
--   Abo bekommt rueckwirkend einen Merker. Wer eingeloest hat, behaelt seinen
--   Preis.
--
-- Reihenfolge: Diese Migration zuerst einspielen, dann den Code ausliefern.
-- Code vor der Migration zeigt Fehler statt Gutscheinen.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1) Die Art am Gutschein
-- ---------------------------------------------------------------------------

alter table public.coupons
  add column if not exists discount_scope text not null default 'permanent';

-- Genau zwei moegliche Inhalte, und zwar hier und nicht nur im Formular:
-- Dieselbe Tabelle lesen die Gutscheinpruefung, das Einloesen und das
-- Bestaetigen der Buchungsanfrage.
alter table public.coupons drop constraint if exists coupons_discount_scope_check;
alter table public.coupons
  add constraint coupons_discount_scope_check
  check (discount_scope in ('permanent', 'first_charge'));

comment on column public.coupons.discount_scope is
  'PROJ-111: permanent = senkt den Abo-Beitrag dauerhaft. first_charge = nur die erste Abbuchung; danach gilt der regulaere Preis. Bestandscodes sind permanent, so haben sie immer gewirkt.';

-- ---------------------------------------------------------------------------
-- 2) Der Merker am Abo
-- ---------------------------------------------------------------------------
--
-- Zwei Betraege und nicht einer. Der regulaere allein wuerde genuegen, um ihn
-- herzustellen -- aber nicht, um zu erkennen, *ob* man ihn herstellen darf.
-- Hat die Verwaltung den Preis zwischenzeitlich von Hand gesetzt oder hat ein
-- Flatrate-Upgrade ihn ersetzt (PROJ-87/88), dann hat jemand anders
-- entschieden, und der Merker darf das nicht ueberschreiben. Dafuer muss der
-- Betrag bekannt sein, den der Merker selbst gesetzt hat. Dieselbe
-- Ueberlegung wie bei pending_price_old in PROJ-102.
--
-- Kein Datum: Der Merker haengt an einem Ereignis.

alter table public.subscriptions
  add column if not exists intro_price numeric(10,2),
  add column if not exists intro_regular_price numeric(10,2);

alter table public.subscriptions
  drop constraint if exists subscriptions_intro_beides_oder_nichts;
alter table public.subscriptions
  add constraint subscriptions_intro_beides_oder_nichts
  check (
    -- Entweder beide oder keiner. Ein halber Merker waere nicht zu deuten.
    (intro_price is null) = (intro_regular_price is null)
    -- Und der regulaere Preis ist nie *niedriger* als der rabattierte. Diese
    -- Richtung waere ein Rechenfehler, und zwar einer, der Geld bewegt.
    and (intro_price is null or intro_regular_price >= intro_price)
  );

comment on column public.subscriptions.intro_price is
  'PROJ-111: Der rabattierte Betrag, den das Bestaetigen als Preis gesetzt hat. Dient beim Abbuchen dem Vergleich: Stimmt price nicht mehr damit, hat jemand von Hand entschieden, und der Merker wird nur abgeraeumt. NULL = kein Rabatt auf die erste Abbuchung.';

comment on column public.subscriptions.intro_regular_price is
  'PROJ-111: Der regulaere Preis, der nach der ersten Abbuchung gilt. Kommt aus der Buchungsanfrage (PROJ-41) und steht seit damals fest.';

-- ---------------------------------------------------------------------------
-- 3) Die Gutscheinpruefung fuer den Kunden nennt die Art
-- ---------------------------------------------------------------------------
--
-- Der Rueckgabetyp waechst um eine Spalte, deshalb drop statt replace: Ein
-- "create or replace" mit anderem Rueckgabetyp scheitert, und ein Wechsel der
-- Signatur wuerde eine zweite Fassung danebenstellen statt die alte zu
-- ersetzen (dasselbe Vorgehen wie in PROJ-44). Beides in einer Migration,
-- damit die Buchung nie zwischen zwei Fassungen steht.
--
-- Die Art ist fuer den Kunden sichtbar, und das ist gewollt: Ohne sie koennte
-- der Hinweis beim Buchen nicht sagen, was der Code wirklich tut.

drop function if exists public.check_coupon_code(text);

create function public.check_coupon_code(p_code text)
returns table(
  valid boolean,
  code_kind text,
  discount_type text,
  discount_amount numeric,
  rate_limited boolean,
  discount_scope text
)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_customer_id uuid := auth.uid();
  v_coupon coupons;
  v_recent_attempts int;
  v_referrer_id uuid;
  v_referee_reward numeric;
  v_has_subscription boolean;
begin
  if v_customer_id is null then
    raise exception 'not authenticated';
  end if;

  -- Opportunistic cleanup so this table can't grow unbounded.
  delete from coupon_check_attempts where attempted_at < now() - interval '1 day';

  select count(*) into v_recent_attempts
  from coupon_check_attempts
  where customer_id = v_customer_id
    and attempted_at > now() - interval '15 minutes';

  -- Generous for a real customer fixing a typo, prohibitive for enumeration.
  -- Gilt jetzt auch fuer Empfehlungscodes -- die sind genau das, was jemand
  -- durchprobieren wuerde, um sich Guthaben zu verschaffen.
  if v_recent_attempts >= 10 then
    return query select false, null::text, null::text, null::numeric, true, null::text;
    return;
  end if;

  insert into coupon_check_attempts (customer_id) values (v_customer_id);

  select exists (select 1 from subscriptions where customer_id = v_customer_id)
    into v_has_subscription;

  select * into v_coupon
  from coupons
  where upper(code) = upper(trim(p_code))
    and active
    and (expires_at is null or expires_at >= public.heute_wien())
    and redemption_count < max_redemptions
  limit 1;

  if v_coupon.id is not null then
    if v_has_subscription then
      return query select false, null::text, null::text, null::numeric, false, null::text;
    else
      -- PROJ-111: Die Art kommt mit. Der Hinweis beim Buchen nennt bei
      -- 'first_charge' beide Betraege -- den rabattierten und den regulaeren
      -- danach -- damit die zweite Abbuchung niemanden ueberrascht.
      return query select
        true,
        'coupon'::text,
        v_coupon.discount_type,
        v_coupon.discount_amount,
        false,
        v_coupon.discount_scope;
    end if;
    return;
  end if;

  -- Kein Gutschein -- dann vielleicht ein Empfehlungscode.
  select id into v_referrer_id
  from profiles
  where upper(referral_code) = upper(trim(p_code))
    and role = 'customer'
  limit 1;

  select referral_reward_referee into v_referee_reward from dropin_pricing limit 1;

  -- Der eigene Code zaehlt nicht, ein Bestandskunde bekommt nichts, und wer
  -- bereits jemandem zugeordnet ist, wird nicht neu zugeordnet. Alle drei
  -- Faelle sehen fuer den Kunden gleich aus: der Code wird nicht anerkannt.
  if v_referrer_id is null
     or v_referrer_id = v_customer_id
     or v_has_subscription
     or coalesce(v_referee_reward, 0) <= 0
     or exists (select 1 from profiles where id = v_customer_id and referred_by is not null)
  then
    return query select false, null::text, null::text, null::numeric, false, null::text;
  else
    -- Ein Empfehlungscode hat keine Art: Er wird als Guthaben verrechnet und
    -- nicht als Abo-Preis. Deshalb NULL und nicht 'permanent' -- sonst sagte
    -- die Antwort etwas ueber einen Abo-Rabatt, den es hier nicht gibt.
    return query select true, 'referral'::text, null::text, v_referee_reward, false, null::text;
  end if;
end;
$function$;

comment on function public.check_coupon_code(text) is
  'PROJ-15/PROJ-44/PROJ-111: Prueft einen Gutschein- oder Empfehlungscode fuer den angemeldeten Kunden, mit Ratenbegrenzung. Liefert seit PROJ-111 auch die Art des Gutscheins (permanent/first_charge); bei einem Empfehlungscode ist sie NULL.';

-- ---------------------------------------------------------------------------
-- 4) Die Freigabe des Lastschriftlaufs raeumt den Merker ab
-- ---------------------------------------------------------------------------
--
-- Hier und nur hier: Diese Funktion macht aus Positionen Rechnungen. Vorher
-- ist nichts abgebucht, auch wenn die Bankdatei schon erzeugt wurde.
--
-- Unveraendert gegenueber PROJ-68 bis auf den einen neuen Abschnitt am Ende.

create or replace function public.release_collection_run(p_run_id uuid)
returns sepa_collection_runs
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_lauf sepa_collection_runs;
  v_anzahl int;
begin
  if "current_role"() <> 'admin' then
    raise exception 'not authorized';
  end if;

  -- Sperren, bevor irgendetwas geprueft wird: Zwei Betreiber, die gleichzeitig
  -- freigeben, duerfen keine zwei Rechnungssaetze erzeugen.
  select * into v_lauf from sepa_collection_runs where id = p_run_id for update;
  if v_lauf.id is null then
    raise exception 'collection run not found';
  end if;
  if v_lauf.released_at is not null then
    raise exception 'collection run already released';
  end if;

  select count(*) into v_anzahl from sepa_collection_items where run_id = p_run_id;
  if v_anzahl = 0 then
    -- Ein leerer Lauf ergaebe eine Bankdatei ohne Zeilen und Rechnungen ohne
    -- Anlass.
    raise exception 'collection run has no items';
  end if;

  -- Erst stempeln, dann die Rechnungen: Der Waechter auf den Positionen greift
  -- ab diesem Moment, und die Rechnungserstellung liest nur.
  update sepa_collection_runs
  set released_at = now(), released_by = auth.uid()
  where id = p_run_id
  returning * into v_lauf;

  perform create_invoices_for_collection_run(p_run_id);

  -- PROJ-111: Der Rabatt auf die erste Abbuchung ist verbraucht.
  --
  -- Geprueft wird an der *Rechnung* und nicht an der Position: Eine Rechnung
  -- ist der Beleg, dass abgebucht wurde. Beides faellt hier zusammen, aber die
  -- Rechnung ist der Grund, und an dem soll die Bedingung haengen.
  --
  -- Zuerst die Abos, deren Preis noch der rabattierte ist -- sie bekommen den
  -- regulaeren. Die Toleranz von einem halben Cent ist dieselbe wie in
  -- PROJ-102 (CENT in studentenpreis.ts): Zwei numerische Betraege auf
  -- Gleichheit zu pruefen ist eine Falle, die man nicht beim Geld aufstellt.
  update subscriptions s
  set price = s.intro_regular_price,
      intro_price = null,
      intro_regular_price = null
  where s.intro_price is not null
    and s.price is not null
    and abs(s.price - s.intro_price) <= 0.005
    and exists (
      select 1
      from invoices inv
      join sepa_collection_items i on i.id = inv.collection_item_id
      where i.run_id = p_run_id
        and i.subscription_id = s.id
    );

  -- Und nun die Uebrigen aus diesem Lauf: Dort stimmt der Preis nicht mehr mit
  -- dem rabattierten, also hat die Verwaltung ihn von Hand gesetzt oder ein
  -- Flatrate-Upgrade hat ihn ersetzt. Ein Preis von Hand sticht den Merker --
  -- dieselbe Regel wie in PROJ-102. Abgeraeumt wird er trotzdem, sonst stuende
  -- er fuer immer und faende bei der naechsten Abbuchung eine Lage vor, die
  -- niemand mehr versteht.
  update subscriptions s
  set intro_price = null,
      intro_regular_price = null
  where s.intro_price is not null
    and exists (
      select 1
      from invoices inv
      join sepa_collection_items i on i.id = inv.collection_item_id
      where i.run_id = p_run_id
        and i.subscription_id = s.id
    );

  -- Die Vorabankuendigung nennt den Betrag nach Guthabenverrechnung und nach
  -- allen Korrekturen -- eine Ankuendigung, die mehr nennt als abgebucht wird,
  -- ist keine. Der Schluessel haelt den Lauf fest, damit ein Korrekturlauf zum
  -- selben Faelligkeitsdatum seine eigene Ankuendigung bekommt.
  --
  -- PROJ-68: `art` entscheidet beim Versand, welche der beiden Fassungen
  -- gilt -- die fuer ein Abo oder die fuer ein Ticket.
  --
  -- Der Betrag kommt aus der Position und nicht aus dem Abo-Preis: Dass PROJ-111
  -- den Preis eine Zeile vorher umgestellt hat, darf die Ankuendigung nicht
  -- veraendern. Angekuendigt wird, was abgebucht wird.
  insert into notification_queue (customer_id, event_type, payload, dedupe_key, status)
  select
    i.customer_id,
    'sepa_ankuendigung',
    jsonb_build_object(
      'amount', i.amount,
      'due_date', v_lauf.due_date,
      'art', case when i.subscription_id is not null then 'abo' else 'ticket' end
    ),
    'sepa_item:' || coalesce(i.subscription_id, i.event_ticket_id)::text || ':' || p_run_id::text,
    'pending'
  from sepa_collection_items i
  where i.run_id = p_run_id
  on conflict (dedupe_key) do nothing;

  return v_lauf;
end;
$function$;

comment on function public.release_collection_run(uuid) is
  'PROJ-47/PROJ-68/PROJ-111: Gibt einen Lastschriftlauf frei -- Stempel, Rechnungen, Abraeumen des Gutschein-Merkers und Vorabankuendigungen in einem Zug.';

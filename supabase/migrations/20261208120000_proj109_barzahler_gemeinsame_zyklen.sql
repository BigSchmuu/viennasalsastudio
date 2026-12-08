-- PROJ-109: Die Barzahler laufen im gemeinsamen Zyklus.
--
-- Bis hierher hatte das Studio zwei Zyklusbegriffe. Die Barzahler liefen auf
-- `cash_cycles` (PROJ-98): der laufende Zyklus war "alles nach dem letzten
-- Abschluss", das Enddatum waehlte die Verwaltung beim Abschliessen, und wer
-- bis dahin voll bezahlt hatte, verliess die Liste. Alle anderen liefen seit
-- PROJ-107 auf `billing_cycles` -- eingetragene Zeitraeume, lueckenlos
-- aneinander, ab dem 30.11.2026.
--
-- Entscheidung des Betreibers vom 2026-12-08: gleichsetzen. "Auch sie zahlen
-- fuer denselben Zeitraum."
--
-- DER GANZE UMSTIEG STEHT IN ZWEI FUNKTIONEN. PROJ-98 hatte die Grenze
-- zwischen "vorher" und "jetzt" absichtlich in `letztes_barzyklus_ende` und
-- `laufender_barzyklus_beginn` zusammengezogen, damit sie an genau einer
-- Stelle steht. Diese Migration loest diese Wette ein: Beide Funktionen lesen
-- ab hier `billing_cycles`, und jede Lesestelle darunter --
-- `get_course_cash_payers`, `get_course_cash_candidates`, die
-- Verwaltungsuebersicht, das Archiv -- folgt ohne eine einzige Aenderung.
--
-- DER RUECKFALL IST ABSICHT. Liegt heute in keinem eingetragenen Zyklus, gilt
-- die Rechnung aus PROJ-98 wortgleich weiter. Das deckt dreierlei: die Zeit
-- vor dem 30.11.2026, jede Luecke, die der Betreiber bewusst gelassen hat, und
-- die Testdatenbank, in der kein `billing_cycles`-Eintrag steht (so gewollt,
-- siehe 20261117140000_proj107_zahlungszyklen.sql). Derselbe Aufbau wie bei
-- `abo_kuendigungsfenster` in PROJ-107.
--
-- WAS DIESE MIGRATION NICHT TUT: Sie ruehrt keine Daten an. Der Betreiber hat
-- den alten Barzahler-Zyklus am 29.11.2026 von Hand abgeschlossen; der
-- laufende beginnt damit am 30.11. und deckt sich schon heute mit dem ersten
-- gemeinsamen Zyklus. Es ist kein Datum zu korrigieren.
--
-- Sechs Teile:
--   1. Die Zyklusgrenzen lesen `billing_cycles`.
--   2. `abo_kuendigungsfenster` bekommt einen Kern ohne Rechtepruefung.
--   3. Eine Lesestelle fuer die Anwesenheitsliste: zahlt bar, und wie steht es.
--   4. Das Archiv zieht nachlaufend nach, statt von Hand abgeschlossen zu werden.
--   5. "Hoert auf": Eintrag und Kursplatz in einem Vorgang.
--   6. Von Hand abschliessen wird abgewiesen, wo die gemeinsamen Zyklen gelten.


-- ---------------------------------------------------------------------------
-- 1. Die beiden Daten, an denen alles haengt -- jetzt aus `billing_cycles`.
--
-- `letztes_barzyklus_ende`: das Ende des juengsten **vergangenen** Zyklus.
-- GREATEST nimmt beide Quellen und ignoriert NULL. Das ist der Grund, warum
-- der Uebergang nichts verliert: Heute (2026-12-08) gibt es noch keinen
-- abgelaufenen gemeinsamen Zyklus, wohl aber den von Hand abgeschlossenen
-- Barzyklus zum 29.11. -- und genau der ist "der vorige Zyklus", mitsamt
-- seiner Abschrift im Archiv. Ab dem 11.01.2027 uebernimmt der gemeinsame.
-- ---------------------------------------------------------------------------
create or replace function public.letztes_barzyklus_ende()
returns date
language sql
stable
security definer
set search_path to 'public'
as $$
  select greatest(
    (select max(c.ends_on) from billing_cycles c where c.ends_on < public.heute_wien()),
    (select max(y.ends_on) from cash_cycles y)
  );
$$;

comment on function public.letztes_barzyklus_ende() is
  'PROJ-98/109: Der letzte Tag des vorigen Zyklus -- das groesste ends_on aus billing_cycles, das schon vorbei ist, oder aus den von Hand abgeschlossenen cash_cycles, je nachdem welches spaeter liegt. NULL, solange es keinen Vorgaenger gibt.';

-- `laufender_barzyklus_beginn`: der erste Tag des Zyklus, in dem heute liegt.
-- Mit eingetragenem Zyklus sein `starts_on`, sonst der Rueckfall aus PROJ-98.
-- NULL bleibt NULL und heisst weiter "kein Vorgaenger, alles gehoert zum
-- laufenden Zyklus" -- jede Lesestelle darunter behandelt diesen Fall schon.
create or replace function public.laufender_barzyklus_beginn()
returns date
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(
    (select c.starts_on from billing_cycles c
      where public.heute_wien() between c.starts_on and c.ends_on),
    public.letztes_barzyklus_ende() + 1
  );
$$;

comment on function public.laufender_barzyklus_beginn() is
  'PROJ-98/109: Der erste Tag des laufenden Zyklus -- der Beginn des eingetragenen Zyklus, in dem heute liegt, sonst der Tag nach dem letzten Abschluss. NULL heisst "es gibt keinen Vorgaenger, alles gehoert zum laufenden Zyklus".';

-- Neu: das Ende des laufenden Zyklus. Das gab es bisher nicht, weil es den Wert
-- nicht gab -- der laufende Barzyklus war nach oben offen.
--
-- NULL heisst "fuer heute ist kein Zyklus eingetragen". Die Kursseite darf
-- daraus **nicht** raten; sie sagt, dass der Zyklus fehlt (PROJ-109, Edge Case
-- "Zyklus ohne Zeile"). Wer rechnet, nimmt 'infinity' und bekommt damit genau
-- das Verhalten aus PROJ-98 zurueck.
create or replace function public.laufender_barzyklus_ende()
returns date
language sql
stable
security definer
set search_path to 'public'
as $$
  select c.ends_on from billing_cycles c
  where public.heute_wien() between c.starts_on and c.ends_on;
$$;

comment on function public.laufender_barzyklus_ende() is
  'PROJ-109: Der letzte Tag des laufenden gemeinsamen Zyklus. NULL heisst "fuer heute ist kein Zyklus eingetragen" -- die Anzeige sagt das, statt zu raten.';


-- ---------------------------------------------------------------------------
-- 2. `abo_kuendigungsfenster` bekommt einen Kern ohne Rechtepruefung.
--
-- Grund: Das Austragen (Teil 5) muss fuer eine **Lehrkraft** wissen, zu
-- welchem Datum eine Kuendigung wirkt. Die vorhandene Funktion prueft
-- "eigenes Abo oder Verwaltung" -- mit den Rechten einer Lehrkraft scheitert
-- sie. Genau dieselbe Lage wie bei der Nachrueckung in PROJ-50, und dieselbe
-- Loesung: die Rechnung in einen Kern, die Pruefung in die Huelle.
--
-- Der Kern ist **wortgleich** die Fassung aus
-- 20261117230000_proj107_kuendigung_am_zyklus.sql, nur ohne die Pruefung. Wer
-- beide nebeneinanderlegt, soll sehen, dass hier nichts nebenbei geaendert
-- wurde. Erreichbar ist er nur aus anderen Funktionen (kein GRANT).
-- ---------------------------------------------------------------------------
create or replace function public.abo_kuendigungsfenster_intern(p_subscription_id uuid)
returns table (
  zyklusschluss date,
  frist date,
  wirksam_zum date,
  frist_abgelaufen boolean
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_abo subscriptions;
  v_start date;
  v_heute date := public.heute_wien();
  v_schluss date;
  v_frist date;
  v_zyklus_ende date;
begin
  select * into v_abo from subscriptions where id = p_subscription_id;
  if not found then
    raise exception 'subscription not found';
  end if;

  -- PROJ-107: Der eingetragene Zyklus, in dem heute liegt.
  select c.ends_on into v_zyklus_ende
  from public.billing_cycles c
  where v_heute between c.starts_on and c.ends_on;

  if v_zyklus_ende is not null then
    return query
    select
      v_zyklus_ende,                                              -- zyklusschluss
      v_zyklus_ende,                                              -- frist
      v_zyklus_ende + 1,                                          -- wirksam_zum
      false;                                                      -- frist_abgelaufen
    return;
  end if;

  -- Rueckfall auf die Rechnung aus PROJ-96.
  select max(r.due_date) into v_start
  from sepa_collection_items i
  join sepa_collection_runs r on r.id = i.run_id
  where i.subscription_id = p_subscription_id;

  v_start := coalesce(v_start, v_abo.cycle_anchor_date);

  v_schluss := public.naechste_faelligkeit(v_start);
  while v_schluss < v_heute loop
    v_schluss := public.naechste_faelligkeit(v_schluss);
  end loop;

  v_frist := v_schluss - (extract(isodow from v_schluss)::int % 7);

  return query
  select
    v_schluss,                                                    -- zyklusschluss
    v_frist,                                                      -- frist
    case when v_heute <= v_frist
      then v_schluss
      else public.naechste_faelligkeit(v_schluss)
    end,                                                          -- wirksam_zum
    (v_heute > v_frist);                                          -- frist_abgelaufen
end;
$$;

comment on function public.abo_kuendigungsfenster_intern(uuid) is
  'PROJ-109: Die Rechnung aus abo_kuendigungsfenster ohne Rechtepruefung -- nur aus anderen Funktionen aufrufbar (Vorbild promote_waitlist_internal, PROJ-50). Wer sie direkt braeuchte, nimmt abo_kuendigungsfenster.';

-- Die Huelle: Pruefung, dann der Kern. Signatur und Verhalten unveraendert.
create or replace function public.abo_kuendigungsfenster(p_subscription_id uuid)
returns table (
  zyklusschluss date,
  frist date,
  wirksam_zum date,
  frist_abgelaufen boolean
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_abo subscriptions;
begin
  select * into v_abo from subscriptions where id = p_subscription_id;
  if not found then
    raise exception 'subscription not found';
  end if;

  -- Das eigene Abo, oder die Verwaltung. Unveraendert aus PROJ-96: Ohne diese
  -- Pruefung waere das Fenster eines fremden Abos fuer jeden Angemeldeten
  -- lesbar -- harmlos im Inhalt, aber eine Auskunft darueber, wer ueberhaupt
  -- ein Abo hat.
  if not (v_abo.customer_id = auth.uid() or "current_role"() = 'admin') then
    raise exception 'not authorized';
  end if;

  return query
  select
    f.zyklusschluss,                                              -- zyklusschluss
    f.frist,                                                      -- frist
    f.wirksam_zum,                                                -- wirksam_zum
    f.frist_abgelaufen                                            -- frist_abgelaufen
  from public.abo_kuendigungsfenster_intern(p_subscription_id) f;
end;
$$;

comment on function public.abo_kuendigungsfenster(uuid) is
  'PROJ-107/109: Zyklusende und Wirksamkeitsdatum einer Kuendigung, gelesen aus billing_cycles. Die Rechnung steht in abo_kuendigungsfenster_intern; hier steht die Rechtepruefung.';


-- ---------------------------------------------------------------------------
-- 3. Die Lesestelle fuer die Anwesenheitsliste.
--
-- Beantwortet die zwei Fragen, die der Lehrkraft fehlten: Zahlt dieser Mensch
-- bar? Und wie steht sein Zyklus?
--
-- IN EINER ANTWORT, nicht in dreien: Drei Abfragen koennten einander
-- widersprechen und halbe Wahrheiten anzeigen -- und die Lehrkraft darf
-- `sepa_mandates` ohnehin nicht lesen, dort stehen IBANs. Heraus geht nur das
-- Ja/Nein, das der Betreiber dafuer freigegeben hat (2026-12-08).
--
-- KEIN NAME, KEIN GEBURTSDATUM. Die Matrix hat die Namen schon; eine zweite
-- Quelle dafuer waere eine zweite Stelle, an der Personendaten herausgehen.
--
-- "Zahlt bar" ist abgeleitet und nicht gespeichert: wer **nie** ein Mandat
-- erteilt hat. Ein widerrufenes Mandat heisst Lastschrift, nicht Bar -- genau
-- die Trennlinie, die `beitragOffenOhneMandat` (PROJ-105) schon zieht.
--
-- Pausierte Abos kommen nicht vor: `course_members` fuehrt nur aktive, und die
-- Auswahl der kurslosen Abos fragt `status = 'active'`. Wer pausiert, schuldet
-- nichts und traegt deshalb auch keinen Vermerk (Edge Case "Abo pausiert").
--
-- 13 Spalten im Kopf, 13 in der Auswahl (siehe .claude/rules/backend.md).
-- ---------------------------------------------------------------------------
create or replace function public.get_course_payment_state(p_course_id uuid)
returns table (
  customer_id uuid,
  subscription_id uuid,
  zahlt_bar boolean,
  ist_flatrate boolean,
  hat_eintrag boolean,
  betrag numeric,
  bezahlt numeric,
  betrag_vorher numeric,
  bezahlt_vorher numeric,
  zyklus_von date,
  zyklus_bis date,
  vorher_von date,
  vorher_bis date
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_von date := laufender_barzyklus_beginn();
  v_bis date := laufender_barzyklus_ende();
  v_vorher_bis date := letztes_barzyklus_ende();
  v_vorher_von date;
begin
  if not (is_course_teacher(p_course_id) or "current_role"() = 'admin') then
    raise exception 'not authorized';
  end if;

  -- Der vorige Zyklus ist nur dann einer, wenn seine Abschrift steht: Was
  -- damals geschuldet wurde, weiss allein das Archiv. Fehlt die Zeile noch
  -- (der nachlaufende Lauf aus Teil 4 war noch nicht dran), dann gibt es
  -- keinen Zwei-Zyklen-Vermerk -- lieber eine Warnung einen Tag spaeter als
  -- eine erfundene Schuld.
  select y.starts_on into v_vorher_von from cash_cycles y where y.ends_on = v_vorher_bis;
  if v_vorher_von is null then
    v_vorher_bis := null;
  end if;

  return query
  -- Die Spalten der Zwischentabellen heissen `abo_id`: Die Spalten des
  -- Rueckgabetyps sind in PL/pgSQL gleichnamige Variablen, und eine
  -- unqualifizierte Erwaehnung waere zweideutig (PROJ-99).
  with im_kurs as (
    -- Teilnehmer dieses Kurses -- dieselbe Quelle wie get_course_cash_payers.
    select distinct cm.subscription_id as abo_id
    from course_members cm
    where cm.course_id = p_course_id
  ),
  gedeckt as (
    -- Kurslose Abos, die diesen Kurs decken (PROJ-93/99): die volle Flatrate
    -- jeden, ein Pass nur Kurse seiner Stilrichtung.
    select distinct deckt_abo_kurs(s.customer_id, p_course_id) as abo_id
    from subscriptions s
    where s.course_id is null
      and s.status = 'active'
  ),
  auswahl as (
    select im_kurs.abo_id from im_kurs
    union
    select gedeckt.abo_id from gedeckt where gedeckt.abo_id is not null
  )
  select
    s.customer_id,                                                -- customer_id
    s.id,                                                         -- subscription_id
    not exists (
      select 1 from sepa_mandates m where m.customer_id = s.customer_id
    ),                                                            -- zahlt_bar
    s.course_id is null,                                          -- ist_flatrate
    e.id is not null,                                             -- hat_eintrag
    e.amount_due,                                                 -- betrag
    case when e.id is null then null
      else barzahlung_bezahlt_bis(e.id, v_von, coalesce(v_bis, 'infinity'::date))
    end,                                                          -- bezahlt
    -- Was im vorigen Zyklus geschuldet wurde: aus der Abschrift, nicht aus dem
    -- heutigen Betrag. NULL heisst "stand dort nicht auf der Liste".
    (select a.amount_due
       from cash_cycle_entries a
       join cash_cycles y on y.id = a.cycle_id
      where a.subscription_id = s.id
        and y.ends_on = v_vorher_bis
      limit 1),                                                   -- betrag_vorher
    -- Ueber das Abo und nicht ueber den Eintrag: Der Eintrag kann neu sein,
    -- die Zahlung von damals steht trotzdem (PROJ-98).
    case when v_vorher_bis is null then null
      else barzahlung_gezahlt_im_zyklus(s.id, v_vorher_von, v_vorher_bis)
    end,                                                          -- bezahlt_vorher
    v_von,                                                        -- zyklus_von
    v_bis,                                                        -- zyklus_bis
    v_vorher_von,                                                 -- vorher_von
    v_vorher_bis                                                  -- vorher_bis
  from auswahl w
  join subscriptions s on s.id = w.abo_id
  left join cash_entries e on e.subscription_id = s.id
  where s.status = 'active'
  order by s.customer_id;
end;
$$;

comment on function public.get_course_payment_state(uuid) is
  'PROJ-109: Je Abo dieses Kurses -- zahlt bar (nie ein Mandat erteilt), und der Zahlungsstand im laufenden und im vorigen gemeinsamen Zyklus. Ohne Namen: die Anwesenheitsliste hat sie schon. zyklus_bis NULL heisst "fuer heute ist kein Zyklus eingetragen"; die Anzeige sagt das, statt zu raten.';


-- ---------------------------------------------------------------------------
-- 4. Das Archiv zieht nach, statt abgeschlossen zu werden.
--
-- DER GRUNDSATZ: Die Anzeige rechnet, das Archiv schreibt. Was die Lehrkraft
-- am Kursabend sieht, entsteht beim Laden aus Zahltagen und Zeitraeumen (Teil
-- 3). Dieser Lauf ist Buchhaltung, die nachlaeuft. Bleibt er einmal aus, fehlt
-- eine Archivzeile -- der Vermerk auf der Kursseite bleibt richtig. Waere es
-- umgekehrt, zeigte ein ausgefallener Lauf der Lehrkraft Unwahrheiten an, und
-- das an der Stelle, wo es um Geld geht.
--
-- IDEMPOTENT ueber `ends_on`: Die Spalte ist eindeutig, und ein Zyklus, der
-- schon eine Zeile hat, wird uebersprungen. Der Lauf darf also beliebig oft
-- laufen und holt beliebig viele versaeumte Tage nach (Akzeptanzkriterium
-- "seit Tagen vorbei und niemand hat die Seite geoeffnet").
--
-- WAS ER NICHT TUT: Er entfernt keinen Eintrag. Das ist der Bruch mit PROJ-98
-- und der Kern der Entscheidung -- wenn alle fuer denselben Zeitraum zahlen,
-- verlaesst niemand die Liste mehr von selbst. Sie wird ein stehender
-- Stammsatz, und das Austragen (Teil 5) ist der einzige Weg hinaus.
--
-- `closed_by` bleibt leer. Damit sagt eine Archivzeile von selbst, wie sie
-- entstanden ist: mit Namen von Hand, ohne Namen nachlaufend.
-- ---------------------------------------------------------------------------
create or replace function public.barzyklen_nachziehen()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_zyklus record;
  v_neu uuid;
  v_anzahl integer := 0;
begin
  for v_zyklus in
    select c.starts_on, c.ends_on
    from billing_cycles c
    where c.ends_on < heute_wien()
      -- Schon abgeschrieben.
      and not exists (select 1 from cash_cycles y where y.ends_on = c.ends_on)
      -- Oder von Hand abgeschlossen, mit einem Zeitraum, der sich mit diesem
      -- ueberschneidet. Zwei Abschriften ueber denselben Tagen waeren zwei
      -- Antworten auf "was wurde in diesem Zeitraum gezahlt".
      and not exists (
        select 1 from cash_cycles y
        where y.starts_on <= c.ends_on and y.ends_on >= c.starts_on
      )
    order by c.ends_on
  loop
    insert into cash_cycles (starts_on, ends_on)
    values (v_zyklus.starts_on, v_zyklus.ends_on)
    returning id into v_neu;

    -- Die ganze Liste, auch wer bezahlt hat: Das Archiv soll sagen, wer in
    -- diesem Zyklus auf der Liste stand -- nicht nur, wer offen blieb. Das
    -- Gezahlte steht absichtlich nicht hier, es wird aus den Zahltagen
    -- gerechnet (PROJ-98).
    insert into cash_cycle_entries (cycle_id, customer_id, subscription_id, amount_due, note)
    select v_neu, e.customer_id, e.subscription_id, e.amount_due, e.note
    from cash_entries e;

    v_anzahl := v_anzahl + 1;
  end loop;

  return v_anzahl;
end;
$$;

comment on function public.barzyklen_nachziehen() is
  'PROJ-109: Schreibt die Barzahler-Liste fuer jeden vergangenen gemeinsamen Zyklus ins Archiv, der noch keine Abschrift hat. Idempotent, holt beliebig viele versaeumte Tage nach, entfernt keinen Eintrag. Laeuft im Morgenlauf des Crons.';


-- ---------------------------------------------------------------------------
-- 5. "Hoert auf": Eintrag und Kursplatz in einem Vorgang.
--
-- Die urspruengliche Beschwerde war, dass Barzahler in der *Teilnehmerliste*
-- stehen bleiben. Ein Griff, der nur den Betrag wegnimmt, loest das nicht --
-- und ein halb vollzogener Austritt (Betrag weg, Platz noch da) waere der
-- schlechteste Ausgang. Deshalb beides hier, in einer Transaktion.
--
-- RECHTE: Auch Lehrkraefte duerfen austragen (Entscheidung des Betreibers) --
-- sie sind die, die "ich mache nicht weiter" hoeren, und anlegen duerfen sie
-- seit PROJ-82. Die Pruefung ist dieselbe wie an jeder Lesestelle der
-- Kursseite: `is_course_teacher(...) or admin`.
--
-- Bewusst **nicht** mit dem Dienstschluessel aufgerufen, anders als
-- `legeBarzahlerAn`: Dort braucht es `auth.admin.createUser`, hier nicht. Mit
-- dem Dienstschluessel waere `auth.uid()` leer und die Pruefung oben
-- wirkungslos -- die Datenbank wuerde den Zaun nur noch vortaeuschen. So
-- schreibt die Funktion mit ihren erweiterten Rechten, und geprueft wird
-- wirklich.
--
-- NUR BARZAHLER. Wer je ein Mandat erteilt hat, wird nicht am Kursabend
-- beendet -- das ist ein Vorgang fuer die Verwaltung, mit Lastschriftlauf und
-- offenen Posten daran. Die Grenze steht hier und nicht nur im Menue.
--
-- ZWEI FAELLE, und der Unterschied ist nicht zu umgehen:
--
-- * **Kursgebundenes Abo** (der haeufige Barzahler): Der Kursplatz **ist** das
--   Abo -- `course_members` fuehrt es, solange es aktiv ist. Den Platz zu
--   beenden und das Abo stehen zu lassen, ist technisch kein Zustand. Also
--   endet das Abo, und zwar heute. Das kostet nichts: Wer kein Mandat hat, hat
--   keinen Einzug, der noch laufen koennte.
-- * **Flatrate oder Pass**: Der Platz steht daneben (PROJ-50/85/95). Dann endet
--   genau dieser Platz, und die Flatrate und die anderen Plaetze bleiben.
--   "Hoert ganz auf" kuendigt zusaetzlich -- ueber den gewohnten Weg, zum Ende
--   des laufenden Zyklus, damit Kuendigungsueberblick und -grund stimmen
--   (PROJ-79/80/107).
--
-- Der Eintrag geht nur mit, wenn der Mensch nicht mehr zahlt: beim
-- kursgebundenen Abo immer, bei Flatrate und Pass nur bei "hoert ganz auf".
-- Die Zahlungen daran bleiben stehen (`cash_payments.entry_id` wird NULL) und
-- das Archiv bleibt unveraendert -- dieselbe Zusage wie bei
-- `remove_cash_entry` (PROJ-84).
--
-- DAS NACHRUECKEN laeuft im selben Vorgang, wie bei
-- `admin_remove_course_membership` (PROJ-50). Der Entwurf hatte es getrennt
-- vorgesehen; das Hausmuster koppelt es, und zwei Antworten auf "was passiert,
-- wenn ein Platz frei wird" waeren schlimmer als die gewonnene Trennung.
-- Der Preis ist bekannt und vom Betreiber angenommen: Die Zusage an den
-- Naechsten geht sofort heraus und laesst sich nicht zuruecknehmen -- deshalb
-- nennt die Rueckfrage in der Oberflaeche diese Folge ausdruecklich.
--
-- Zweimal ausgetragen ist kein Fehler: Dann aendert sich nichts, und die
-- Antwort sagt es (Edge Case "zwei Lehrkraefte gleichzeitig").
--
-- 5 Spalten im Kopf, 5 in der Auswahl.
-- ---------------------------------------------------------------------------
create or replace function public.barzahler_austragen(
  p_course_id uuid,
  p_subscription_id uuid,
  p_ganz boolean default false
)
returns table (
  platz_beendet boolean,
  eintrag_entfernt boolean,
  abo_beendet boolean,
  abo_endet_am date,
  nachgeruckt integer
)
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_abo subscriptions;
  v_betroffen integer;
  v_platz boolean := false;
  v_eintrag boolean := false;
  v_abo_beendet boolean := false;
  v_endet_am date;
  v_nachgeruckt integer := 0;
begin
  if not (is_course_teacher(p_course_id) or "current_role"() = 'admin') then
    raise exception 'not authorized';
  end if;

  select * into v_abo from subscriptions where id = p_subscription_id;
  if not found then
    raise exception 'subscription not found';
  end if;

  if exists (select 1 from sepa_mandates m where m.customer_id = v_abo.customer_id) then
    raise exception 'not a cash payer';
  end if;

  if v_abo.course_id is not null then
    if v_abo.course_id <> p_course_id then
      raise exception 'subscription not for this course';
    end if;

    update subscriptions
    set status = 'cancelled',
        -- Ein bereits gesetztes Datum bleibt stehen -- dieselbe Regel wie in
        -- der Verwaltung (PROJ-80).
        cancelled_at = coalesce(cancelled_at, heute_wien()),
        -- Eine vorgemerkte Aenderung hat sich erledigt. Bliebe sie stehen,
        -- holte der naechste Vollzug sie wieder hervor.
        pending_status = null,
        pending_effective_date = null
    where id = v_abo.id
      and status = 'active';
    get diagnostics v_betroffen = row_count;

    -- Der Trigger `abo_ende_beendet_kursplaetze` (PROJ-50) hat etwaige
    -- Kursplaetze dieses Abos gerade mitbeendet.
    v_platz := v_betroffen > 0;
    v_abo_beendet := v_platz;
    if v_platz then
      v_endet_am := heute_wien();
    end if;
  else
    update course_memberships
    set ended_on = heute_wien()
    where subscription_id = v_abo.id
      and course_id = p_course_id
      and ended_on is null;
    get diagnostics v_betroffen = row_count;
    v_platz := v_betroffen > 0;

    if p_ganz then
      select f.wirksam_zum into v_endet_am
      from abo_kuendigungsfenster_intern(v_abo.id) f;

      update subscriptions
      set pending_status = 'cancelled',
          pending_effective_date = v_endet_am
      where id = v_abo.id
        and status = 'active'
        and pending_status is null;
      get diagnostics v_betroffen = row_count;
      v_abo_beendet := v_betroffen > 0;
      if not v_abo_beendet then
        v_endet_am := null;
      end if;
    end if;
  end if;

  if v_abo.course_id is not null or p_ganz then
    -- Das WHERE ist Pflicht: Supabase weist unqualifizierte DELETEs ab
    -- (SQLSTATE 21000), auch in einer `security definer`-Funktion. Siehe
    -- 20261014180000_proj84_zyklus_abschliessen_fix.sql.
    delete from cash_entries e where e.subscription_id = v_abo.id;
    get diagnostics v_betroffen = row_count;
    v_eintrag := v_betroffen > 0;
  end if;

  if v_platz then
    v_nachgeruckt := promote_waitlist_internal(p_course_id);
  end if;

  return query select
    v_platz,                                                      -- platz_beendet
    v_eintrag,                                                    -- eintrag_entfernt
    v_abo_beendet,                                                -- abo_beendet
    v_endet_am,                                                   -- abo_endet_am
    v_nachgeruckt;                                                -- nachgeruckt
end;
$$;

comment on function public.barzahler_austragen(uuid, uuid, boolean) is
  'PROJ-109: Traegt einen Barzahler aus -- Kursplatz beenden und Eintrag entfernen in einem Vorgang, Warteliste rueckt nach. Kursgebundenes Abo endet heute (der Platz ist das Abo); Flatrate und Pass verlieren nur diesen Platz, mit p_ganz zusaetzlich das Abo zum Ende des laufenden Zyklus. Lehrkraft dieses Kurses oder Verwaltung. Nur fuer Barzahler: wer je ein Mandat erteilt hat, wird abgewiesen.';


-- ---------------------------------------------------------------------------
-- 6. Von Hand abschliessen, wo die gemeinsamen Zyklen gelten: abgewiesen.
--
-- `close_cash_cycle` und `undo_cash_cycle` bleiben stehen und behalten ihr
-- Verhalten, solange kein gemeinsamer Zyklus den gewaehlten Tag enthaelt --
-- dasselbe Rueckfallmuster wie oben, und derselbe Umgang wie mit
-- `next_cycle_end` in PROJ-96: Eine Funktion, die in Migrationen und in
-- types.ts steht, wird nicht ohne Not geloescht.
--
-- Wo sie gelten, waere ein Abschluss von Hand aber schaedlich und nicht nur
-- nutzlos: `close_cash_cycle` **entfernt** die voll bezahlten Eintraege, und
-- genau das soll ab hier nicht mehr geschehen. Die Oberflaeche bietet es nicht
-- mehr an; diese Pruefung sorgt dafuer, dass auch ein Direktaufruf es nicht
-- tut.
--
-- Der Rest des Koerpers ist wortgleich die Fassung aus PROJ-98.
-- ---------------------------------------------------------------------------
create or replace function public.close_cash_cycle(p_ends_on date)
returns table (
  zyklus_id uuid,
  abgeschrieben integer,
  entfernt integer,
  geblieben integer
)
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_beginn date := laufender_barzyklus_beginn();
  v_zyklus uuid;
  v_abgeschrieben integer;
  v_entfernt integer;
  v_gesamt integer;
begin
  if "current_role"() <> 'admin' then
    raise exception 'not authorized';
  end if;

  if p_ends_on is null then
    raise exception 'end date required';
  end if;

  -- PROJ-109: Wo ein gemeinsamer Zyklus gilt, entsteht das Archiv nachlaufend
  -- (barzyklen_nachziehen) und niemand verlaesst die Liste von selbst.
  if exists (
    select 1 from billing_cycles c where p_ends_on between c.starts_on and c.ends_on
  ) then
    raise exception 'cash cycles follow billing cycles';
  end if;

  -- Ein Zyklus, der noch laeuft, laesst sich nicht abschliessen.
  if p_ends_on > heute_wien() then
    raise exception 'end date in future';
  end if;

  if v_beginn is null then
    -- Der erste Abschluss hat keinen Vorgaenger und damit keinen Anfang.
    select min(z.paid_on) into v_beginn
    from cash_payments z
    join cash_entries e on e.id = z.entry_id;

    if v_beginn is null or v_beginn > p_ends_on then
      v_beginn := p_ends_on;
    end if;
  elsif p_ends_on < v_beginn then
    raise exception 'end date before cycle start';
  end if;

  insert into cash_cycles (starts_on, ends_on, closed_by)
  values (v_beginn, p_ends_on, auth.uid())
  returning id into v_zyklus;

  insert into cash_cycle_entries (cycle_id, customer_id, subscription_id, amount_due, note)
  select v_zyklus, e.customer_id, e.subscription_id, e.amount_due, e.note
  from cash_entries e;

  v_abgeschrieben := (select count(*) from cash_cycle_entries where cycle_id = v_zyklus);
  v_gesamt := v_abgeschrieben;

  delete from cash_entries e
  where round(e.amount_due - barzahlung_bezahlt_bis(e.id, v_beginn, p_ends_on), 2) <= 0.005;

  get diagnostics v_entfernt = row_count;

  return query select
    v_zyklus,                                                     -- zyklus_id
    v_abgeschrieben,                                              -- abgeschrieben
    v_entfernt,                                                   -- entfernt
    (v_gesamt - v_entfernt);                                      -- geblieben
end;
$$;

comment on function public.close_cash_cycle(date) is
  'PROJ-98/109: Schliesst den laufenden Barzahlungszyklus von Hand ab -- nur noch dort, wo fuer das gewaehlte Enddatum kein gemeinsamer Zyklus eingetragen ist. Wo einer gilt, entsteht das Archiv nachlaufend (barzyklen_nachziehen) und der Aufruf wird abgewiesen. Nur Verwaltung.';

-- Zuruecknehmen: dieselbe Grenze. Eine nachlaufend entstandene Abschrift wird
-- nicht zurueckgenommen -- Korrekturen laufen ueber die Eintraege, nicht ueber
-- den Zyklus (Entscheidung vom 2026-12-08).
create or replace function public.undo_cash_cycle()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_zyklus cash_cycles;
  v_anzahl integer;
begin
  if "current_role"() <> 'admin' then
    raise exception 'not authorized';
  end if;

  select y.* into v_zyklus from cash_cycles y order by y.ends_on desc limit 1;
  if not found then
    raise exception 'no cycle';
  end if;

  -- PROJ-109: Gilt fuer diesen Zeitraum ein gemeinsamer Zyklus, ist die
  -- Abschrift nachlaufende Buchhaltung und kein Handgriff, der sich
  -- zuruecknehmen liesse.
  if exists (
    select 1 from billing_cycles c
    where c.starts_on <= v_zyklus.ends_on and c.ends_on >= v_zyklus.starts_on
  ) then
    raise exception 'cash cycles follow billing cycles';
  end if;

  if exists (select 1 from cash_payments z where z.created_at > v_zyklus.closed_at) then
    raise exception 'payment since close';
  end if;

  if exists (select 1 from cash_entries e where e.created_at > v_zyklus.closed_at) then
    raise exception 'entry since close';
  end if;

  insert into cash_entries (customer_id, subscription_id, amount_due, note, created_by)
  select a.customer_id, a.subscription_id, a.amount_due, a.note, v_zyklus.closed_by
  from cash_cycle_entries a
  where a.cycle_id = v_zyklus.id
    and not exists (select 1 from cash_entries e where e.subscription_id = a.subscription_id);

  update cash_entries e
  set amount_due = a.amount_due, note = a.note
  from cash_cycle_entries a
  where a.cycle_id = v_zyklus.id
    and e.subscription_id = a.subscription_id
    and (e.amount_due <> a.amount_due or coalesce(e.note, '') <> coalesce(a.note, ''));

  v_anzahl := (select count(*) from cash_cycle_entries where cycle_id = v_zyklus.id);

  delete from cash_cycles where id = v_zyklus.id;

  return v_anzahl;
end;
$$;

comment on function public.undo_cash_cycle() is
  'PROJ-98/109: Nimmt den juengsten von Hand gesetzten Abschluss zurueck. Abgewiesen, sobald seither eine Zahlung erfasst oder ein Eintrag angelegt wurde -- und abgewiesen, wenn fuer den Zeitraum ein gemeinsamer Zyklus gilt. Nur Verwaltung.';


-- ---------------------------------------------------------------------------
-- 7. Das Archiv sagt selbst, dass es nicht zurueckgenommen werden kann.
--
-- `kann_zurueck` entscheidet, ob die Verwaltungsuebersicht die Schaltflaeche
-- anbietet. Ohne diese Zeile stuende sie an einer nachlaufend entstandenen
-- Abschrift -- und `undo_cash_cycle` wiese sie ab. Eine Schaltflaeche, die
-- immer scheitert, ist schlimmer als keine: Sie laesst den Betreiber glauben,
-- etwas sei kaputt.
--
-- Der Rest des Koerpers ist wortgleich die Fassung aus PROJ-98.
-- ---------------------------------------------------------------------------
create or replace function public.get_cash_cycles()
returns table (
  cycle_id uuid,
  starts_on date,
  ends_on date,
  closed_at timestamptz,
  closed_by_name text,
  eintraege integer,
  geschuldet numeric,
  eingesammelt numeric,
  offen numeric,
  kann_zurueck boolean
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_juengster uuid;
begin
  if "current_role"() <> 'admin' then
    raise exception 'not authorized';
  end if;

  -- Mit Alias und Qualifizierung: `ends_on` ist auch der Name einer
  -- Rueckgabespalte dieser Funktion und damit einer PL/pgSQL-Variablen.
  select y.id into v_juengster from cash_cycles y order by y.ends_on desc limit 1;

  return query
  select
    y.id,                                                         -- cycle_id
    y.starts_on,                                                  -- starts_on
    y.ends_on,                                                    -- ends_on
    y.closed_at,                                                  -- closed_at
    p.full_name,                                                  -- closed_by_name
    coalesce(a.anzahl, 0)::integer,                               -- eintraege
    coalesce(a.geschuldet, 0),                                    -- geschuldet
    coalesce(a.gezahlt, 0),                                       -- eingesammelt
    coalesce(a.offen, 0),                                         -- offen
    (
      y.id = v_juengster
      and not exists (select 1 from cash_payments z where z.created_at > y.closed_at)
      and not exists (select 1 from cash_entries e where e.created_at > y.closed_at)
      -- PROJ-109: Nachlaufende Buchhaltung nimmt niemand zurueck.
      and not exists (
        select 1 from billing_cycles c
        where c.starts_on <= y.ends_on and c.ends_on >= y.starts_on
      )
    )                                                             -- kann_zurueck
  from cash_cycles y
  left join profiles p on p.id = y.closed_by
  left join lateral (
    select
      count(*) as anzahl,
      sum(ce.amount_due) as geschuldet,
      sum(barzahlung_gezahlt_im_zyklus(ce.subscription_id, y.starts_on, y.ends_on)) as gezahlt,
      sum(greatest(0, round(
        ce.amount_due
          - barzahlung_gezahlt_im_zyklus(ce.subscription_id, y.starts_on, y.ends_on),
        2))) as offen
    from cash_cycle_entries ce
    where ce.cycle_id = y.id
  ) a on true
  order by y.ends_on desc;
end;
$$;

comment on function public.get_cash_cycles() is
  'PROJ-98/109: Die abgeschlossenen Barzahlungszyklen mit Zeitraum, Zahl der Eintraege, geschuldeter und eingesammelter Summe. kann_zurueck ist falsch, sobald fuer den Zeitraum ein gemeinsamer Zyklus gilt -- dann ist die Abschrift nachlaufende Buchhaltung. Nur Verwaltung.';


-- ---------------------------------------------------------------------------
-- 8. Rechte.
--
-- `create or replace function` setzt die Rechte zurueck, und Supabase vergibt
-- EXECUTE per Default-Privileg neu an `anon`. Siehe .claude/rules/backend.md.
--
-- `abo_kuendigungsfenster_intern` bekommt **kein** GRANT: Der Kern ist nur aus
-- anderen Funktionen erreichbar, so wie `promote_waitlist_internal`.
--
-- `barzyklen_nachziehen` bekommt eines auf `service_role` und nur darauf: Es
-- ruft niemand von Hand auf, sondern der Morgenlauf des Crons mit dem
-- Dienstschluessel. Ausdruecklich und nicht auf das Standardprivileg von
-- PUBLIC vertrauend -- das wird in der Zeile darueber gerade entzogen.
-- ---------------------------------------------------------------------------
revoke all on function public.letztes_barzyklus_ende() from public, anon;
revoke all on function public.laufender_barzyklus_beginn() from public, anon;
revoke all on function public.laufender_barzyklus_ende() from public, anon;
revoke all on function public.abo_kuendigungsfenster_intern(uuid) from public, anon, authenticated;
revoke all on function public.abo_kuendigungsfenster(uuid) from public, anon;
revoke all on function public.get_course_payment_state(uuid) from public, anon;
revoke all on function public.barzyklen_nachziehen() from public, anon, authenticated;
revoke all on function public.barzahler_austragen(uuid, uuid, boolean) from public, anon;
revoke all on function public.close_cash_cycle(date) from public, anon;
revoke all on function public.undo_cash_cycle() from public, anon;
revoke all on function public.get_cash_cycles() from public, anon;

grant execute on function public.barzyklen_nachziehen() to service_role;
grant execute on function public.letztes_barzyklus_ende() to authenticated;
grant execute on function public.laufender_barzyklus_beginn() to authenticated;
grant execute on function public.laufender_barzyklus_ende() to authenticated;
grant execute on function public.abo_kuendigungsfenster(uuid) to authenticated;
grant execute on function public.get_course_payment_state(uuid) to authenticated;
grant execute on function public.barzahler_austragen(uuid, uuid, boolean) to authenticated;
grant execute on function public.close_cash_cycle(date) to authenticated;
grant execute on function public.undo_cash_cycle() to authenticated;
grant execute on function public.get_cash_cycles() to authenticated;

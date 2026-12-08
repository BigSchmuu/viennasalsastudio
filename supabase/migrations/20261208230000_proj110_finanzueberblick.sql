-- PROJ-110: Finanzueberblick — die vier neuen Tabellen und die Einnahmenrechnung.
--
-- Die Linie ist dieselbe wie bei den Barzahlern (PROJ-109): die Anzeige rechnet,
-- gespeichert wird nur, was jemand eingetragen hat. Es gibt deshalb keine
-- Monatssummen in der Datenbank — eine gespeicherte Summe veraltet in dem
-- Moment, in dem eine Ruecklastschrift nachkommt.
--
-- Zwei Doppelzaehlfallen stecken in dieser Rechnung, und beide wuerden die
-- Einnahmen zu niedrig zeigen:
--
--   1. Verrechnetes Guthaben. `redeem_customer_credit` senkt die
--      Einzugsposition, und die Rechnung entsteht aus der gesenkten Position.
--      Die Minderung steckt also schon in der kleineren Lastschrift. Das
--      Guthaben laeuft hier nur als Hinweis mit (`zaehlt = false`).
--   2. Ein Storno, der nicht ausgezahlt wurde. Daraus wird Guthaben
--      (`origin = 'storno'`), und das mindert spaeter von sich aus die
--      Lastschrift. Gezaehlt wird ein Storno darum nur mit
--      `refunded_externally = true` — dann ist das Geld wirklich gegangen.
--
-- Was die Datenbank hier *nicht* macht: Termine rechnen. Welche Termine ein
-- Kurs in einem Zeitraum wirklich hatte, weiss nur der App-Teil
-- (`occurrencesBetween` kennt Kurszeitraum, Pausen und Ferien). Diese Regel
-- zweimal zu pflegen waere die Art Doppelung, die spaeter auseinanderlaeuft.

-- ---------------------------------------------------------------------------
-- Teil 1: Ausgabenkategorien
-- ---------------------------------------------------------------------------

create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- 'miete' und 'honorar' sind die beiden gerechneten Kategorien: Sie werden
  -- nicht eingetragen, sondern aus den Kursterminen multipliziert. Die Rolle
  -- steht hier, damit der Betreiber die Kategorie umbenennen kann ("Saalmiete")
  -- ohne dass der Code sie verliert.
  role text,
  active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  constraint expense_categories_name_nicht_leer check (btrim(name) <> ''),
  constraint expense_categories_name_laenge check (char_length(name) <= 60),
  constraint expense_categories_role_erlaubt
    check (role is null or role in ('miete', 'honorar'))
);

create unique index if not exists idx_expense_categories_name
  on public.expense_categories (lower(btrim(name)));
create unique index if not exists idx_expense_categories_role
  on public.expense_categories (role) where role is not null;

alter table public.expense_categories enable row level security;

-- Kein DELETE: Eine benutzte Kategorie zu loeschen wuerde alten Ausgaben ihre
-- Zuordnung nehmen. Stillgelegt wird ueber `active`.
create policy "ExpenseCategories: admin liest" on public.expense_categories
  for select using (public.current_role() = 'admin');
create policy "ExpenseCategories: admin legt an" on public.expense_categories
  for insert with check (public.current_role() = 'admin');
create policy "ExpenseCategories: admin aendert" on public.expense_categories
  for update using (public.current_role() = 'admin');

insert into public.expense_categories (name, role, sort_order)
values ('Miete', 'miete', 10),
       ('Honorar', 'honorar', 20),
       ('Werbung', null, 30),
       ('Material', null, 40),
       ('Versicherung', null, 50),
       ('Gebuehren', null, 60),
       ('Sonstiges', null, 90)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Teil 2: Kurskosten — Miete und Honorar je Termin, mit Gueltigkeit
-- ---------------------------------------------------------------------------

create table if not exists public.course_costs (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  -- Beide Betraege gelten je Termin, nicht je Woche und nicht je Monat: Der
  -- Saal ist stundenweise gemietet.
  rent numeric not null default 0 check (rent >= 0),
  fee numeric not null default 0 check (fee >= 0),
  valid_from date not null,
  valid_to date,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  constraint course_costs_zeitraum_reihenfolge
    check (valid_to is null or valid_to >= valid_from)
);

create index if not exists idx_course_costs_course
  on public.course_costs (course_id, valid_from);

-- Ein Datum muss genau einen Satz ergeben. Ueberlappungen werden abgewiesen —
-- wie bei den Zahlungszyklen (PROJ-107) ueber einen Trigger, nicht ueber einen
-- Ausschluss, damit die Fehlermeldung etwas sagt.
create or replace function public.kurskosten_ohne_ueberlappung()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if exists (
    select 1 from course_costs c
     where c.course_id = new.course_id
       and c.id <> new.id
       and daterange(c.valid_from, c.valid_to, '[]')
         && daterange(new.valid_from, new.valid_to, '[]')
  ) then
    raise exception 'course cost period overlaps an existing one';
  end if;
  return new;
end;
$$;

drop trigger if exists course_costs_ohne_ueberlappung on public.course_costs;
create trigger course_costs_ohne_ueberlappung
  before insert or update on public.course_costs
  for each row execute function public.kurskosten_ohne_ueberlappung();

alter table public.course_costs enable row level security;

create policy "CourseCosts: admin liest" on public.course_costs
  for select using (public.current_role() = 'admin');
create policy "CourseCosts: admin legt an" on public.course_costs
  for insert with check (public.current_role() = 'admin');
create policy "CourseCosts: admin aendert" on public.course_costs
  for update using (public.current_role() = 'admin');
create policy "CourseCosts: admin entfernt" on public.course_costs
  for delete using (public.current_role() = 'admin');

-- ---------------------------------------------------------------------------
-- Teil 3: Ausgabenposten — einmalig oder monatlich
-- ---------------------------------------------------------------------------

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  -- Kein ON DELETE: Eine Kategorie laesst sich ohnehin nicht loeschen.
  category_id uuid not null references public.expense_categories(id),
  amount numeric not null check (amount > 0),
  note text,
  kind text not null check (kind in ('einmalig', 'monatlich')),
  -- einmalig
  due_on date,
  -- monatlich
  valid_from date,
  valid_to date,
  -- Der Faelligkeitstag ist auf 1 bis 28 begrenzt: Den 29., 30. und 31. gibt
  -- es nicht in jedem Monat, und ein stilles Verschieben wuerde darueber
  -- entscheiden, ob ein Posten in einen Teil-Zeitraum faellt oder nicht.
  due_day integer,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  constraint expenses_einmalig_form check (
    kind <> 'einmalig' or (
      due_on is not null and valid_from is null and valid_to is null and due_day is null
    )
  ),
  constraint expenses_monatlich_form check (
    kind <> 'monatlich' or (
      due_on is null and valid_from is not null and due_day between 1 and 28
    )
  ),
  constraint expenses_zeitraum_reihenfolge
    check (valid_to is null or valid_from is null or valid_to >= valid_from),
  constraint expenses_note_laenge check (note is null or char_length(note) <= 500)
);

create index if not exists idx_expenses_due_on on public.expenses (due_on)
  where due_on is not null;
create index if not exists idx_expenses_monatlich on public.expenses (valid_from, valid_to)
  where kind = 'monatlich';
create index if not exists idx_expenses_category on public.expenses (category_id);

alter table public.expenses enable row level security;

create policy "Expenses: admin liest" on public.expenses
  for select using (public.current_role() = 'admin');
create policy "Expenses: admin legt an" on public.expenses
  for insert with check (public.current_role() = 'admin');
create policy "Expenses: admin aendert" on public.expenses
  for update using (public.current_role() = 'admin');
create policy "Expenses: admin entfernt" on public.expenses
  for delete using (public.current_role() = 'admin');

-- ---------------------------------------------------------------------------
-- Teil 4: Der Showgruppen-Beitrag
-- ---------------------------------------------------------------------------

-- Eine Zeile, erzwungen: Zwei Beitraege waeren ein stiller Fehler, weil
-- niemand sagen koennte, welcher gilt.
create table if not exists public.show_group_settings (
  only_row boolean primary key default true check (only_row),
  fee numeric check (fee is null or fee > 0),
  updated_at timestamptz not null default now()
);

insert into public.show_group_settings (only_row, fee) values (true, null)
on conflict do nothing;

alter table public.show_group_settings enable row level security;

create policy "ShowGroupSettings: admin liest" on public.show_group_settings
  for select using (public.current_role() = 'admin');
create policy "ShowGroupSettings: admin aendert" on public.show_group_settings
  for update using (public.current_role() = 'admin');

-- Der Betrag wird am Haken festgehalten, nicht nachgeschlagen: Eine
-- Beitragserhoehung darf keinen alten Zyklus rueckwirkend aendern.
alter table public.show_group_payments
  add column if not exists amount numeric;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'show_group_payments_amount_positiv'
  ) then
    alter table public.show_group_payments
      add constraint show_group_payments_amount_positiv
      check (amount is null or amount > 0);
  end if;
end;
$$;

comment on column public.show_group_payments.amount is
  'PROJ-110: Beitrag, der beim Abhaken galt. NULL bei Haken aus der Zeit vor '
  'PROJ-110 — die zaehlen erst, wenn sie nachgetragen wurden.';

-- Haken ohne Betrag bekommen den eingestellten Beitrag. Wird beim Speichern
-- des Beitrags aufgerufen; der Betreiber entscheidet also, wann es passiert.
create or replace function public.showgruppen_betraege_nachtragen()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_fee numeric;
  v_anzahl integer;
begin
  if public.current_role() <> 'admin' then
    raise exception 'not authorized';
  end if;

  select fee into v_fee from show_group_settings limit 1;
  if v_fee is null then
    raise exception 'no show group fee configured';
  end if;

  update show_group_payments set amount = v_fee where amount is null;
  get diagnostics v_anzahl = row_count;
  return v_anzahl;
end;
$$;

-- ---------------------------------------------------------------------------
-- Teil 5: Erledigt heisst bezahlt oder abgeschrieben
-- ---------------------------------------------------------------------------

-- `settled_at` sagt nur "erledigt". Beim Betreiber kommt beides vor: bezahlt
-- und abgeschrieben. Ohne die Unterscheidung muesste die Einnahmenrechnung
-- raten, und beide Antworten waeren falsch.
alter table public.invoices
  add column if not exists settled_kind text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'invoices_settled_kind_erlaubt'
  ) then
    alter table public.invoices add constraint invoices_settled_kind_erlaubt
      check (settled_kind is null or settled_kind in ('bezahlt', 'abgeschrieben'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'invoices_settled_kind_nur_mit_erledigt'
  ) then
    alter table public.invoices add constraint invoices_settled_kind_nur_mit_erledigt
      check (settled_kind is null or settled_at is not null);
  end if;
end;
$$;

comment on column public.invoices.settled_kind is
  'PROJ-110: bezahlt oder abgeschrieben. NULL bei Haken aus der Zeit vor '
  'PROJ-110 — die loesen keine Einnahme aus, bis jemand sie einordnet.';

-- ---------------------------------------------------------------------------
-- Teil 6: Der Zahlungsstrom (intern)
-- ---------------------------------------------------------------------------

-- Eine Zeile je Geldbewegung im Zeitraum, vorzeichenbehaftet. Darauf setzen
-- beide Aggregationen auf — damit die Summe nach Art und die Summe je Kurs
-- nicht aus zwei verschiedenen Rechnungen stammen koennen.
create or replace function public.finanz_zahlungsstrom_intern(p_von date, p_bis date)
returns table (
  datum date,
  art text,
  betrag numeric,
  zaehlt boolean,
  abo_id uuid
)
language sql
stable
security definer
set search_path to 'public'
as $$
  -- Lastschrift und Tickets: Die Rechnung entsteht am Tag des Einzugs
  -- (PROJ-61), sie ist damit der Zahlungseingang. Ein Ticket haengt an keinem
  -- Kurs, deshalb faellt die Abo-Kennung dort weg.
  select i.invoice_date,                                                 -- datum
         case when ci.event_ticket_id is not null
              then 'tickets' else 'abo_lastschrift' end,                 -- art
         i.gross_amount,                                                 -- betrag
         true,                                                           -- zaehlt
         case when ci.event_ticket_id is not null
              then null else ci.subscription_id end                      -- abo_id
    from invoices i
    join sepa_collection_items ci on ci.id = i.collection_item_id
   where i.document_type = 'invoice'
     and i.invoice_date between p_von and p_bis

  union all

  -- Rechnungen ohne Einzugsposition: von Hand angelegt.
  select i.invoice_date, 'sonstige_rechnungen', i.gross_amount, true, null::uuid
    from invoices i
   where i.document_type = 'invoice'
     and i.collection_item_id is null
     and i.invoice_date between p_von and p_bis

  union all

  -- Ruecklastschrift: Das Geld geht zurueck, am Tag der Rueckbuchung. Der
  -- Einzugsmonat bleibt unberuehrt — das ist die Folge der Kassensicht.
  select (i.bounced_at at time zone 'Europe/Vienna')::date, 'rueckbuchungen',
         -i.gross_amount, true, ci.subscription_id
    from invoices i
    left join sepa_collection_items ci on ci.id = i.collection_item_id
   where i.document_type = 'invoice'
     and i.bounced_at is not null
     and (i.bounced_at at time zone 'Europe/Vienna')::date between p_von and p_bis

  union all

  -- Nachtraeglich bezahlt: Betrag samt Mahngebuehr, am Tag des Hakens. Nur
  -- 'bezahlt' — abgeschrieben bringt kein Geld, und NULL heisst, dass es
  -- niemand eingeordnet hat.
  select (i.settled_at at time zone 'Europe/Vienna')::date, 'nachzahlungen',
         i.gross_amount + i.bounce_fee, true, ci.subscription_id
    from invoices i
    left join sepa_collection_items ci on ci.id = i.collection_item_id
   where i.document_type = 'invoice'
     and i.settled_kind = 'bezahlt'
     and (i.settled_at at time zone 'Europe/Vienna')::date between p_von and p_bis

  union all

  -- Storno und Gutschrift: `gross_amount` ist dort negativ. Gezaehlt wird nur,
  -- was wirklich zurueckgezahlt wurde; sonst wurde daraus Guthaben. Zugeordnet
  -- wird ueber die Rechnung, auf die sich der Beleg bezieht.
  select i.invoice_date, 'stornos', i.gross_amount, true, ci.subscription_id
    from invoices i
    left join invoices orig on orig.id = i.cancels_invoice_id
    left join sepa_collection_items ci on ci.id = orig.collection_item_id
   where i.document_type <> 'invoice'
     and i.refunded_externally = true
     and i.invoice_date between p_von and p_bis

  union all

  -- Barzahler.
  select p.paid_on, 'barzahler', p.amount, true, p.subscription_id
    from cash_payments p
   where p.paid_on between p_von and p_bis

  union all

  -- Showgruppe: der beim Abhaken festgehaltene Betrag, am Tag des Hakens.
  select (sp.marked_at at time zone 'Europe/Vienna')::date, 'showgruppe',
         sp.amount, true, null::uuid
    from show_group_payments sp
   where sp.amount is not null
     and (sp.marked_at at time zone 'Europe/Vienna')::date between p_von and p_bis

  union all

  -- Nur ein Hinweis (zaehlt = false): verrechnetes Guthaben. Die Lastschrift
  -- war schon um diesen Betrag kleiner. Ein Abzug hier waere die zweite
  -- Minderung derselben Sache.
  select (cc.created_at at time zone 'Europe/Vienna')::date, 'guthaben_verrechnet',
         -cc.amount, false, ci.subscription_id
    from customer_credits cc
    left join sepa_collection_items ci on ci.id = cc.collection_item_id
   where cc.origin = 'redeemed'
     and (cc.created_at at time zone 'Europe/Vienna')::date between p_von and p_bis
$$;

-- ---------------------------------------------------------------------------
-- Teil 7: Die beiden Aggregationen
-- ---------------------------------------------------------------------------

create or replace function public.finanz_einnahmen_je_art(p_von date, p_bis date)
returns table (
  art text,
  betrag numeric,
  zaehlt boolean
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
#variable_conflict use_column
begin
  if public.current_role() <> 'admin' then
    raise exception 'not authorized';
  end if;

  return query
    select s.art, sum(s.betrag), s.zaehlt
      from public.finanz_zahlungsstrom_intern(p_von, p_bis) s
     group by s.art, s.zaehlt;
end;
$$;

comment on function public.finanz_einnahmen_je_art(date, date) is
  'PROJ-110: Einnahmen im Zeitraum je Art, vorzeichenbehaftet. Zeilen mit '
  'zaehlt = false sind Hinweise und gehoeren nicht in die Summe.';

create or replace function public.finanz_einnahmen_je_kurs(p_von date, p_bis date)
returns table (
  kurs_id uuid,
  zuordnung text,
  betrag numeric
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
#variable_conflict use_column
begin
  if public.current_role() <> 'admin' then
    raise exception 'not authorized';
  end if;

  return query
  with strom as (
    -- Die Zeilennummer macht jede Geldbewegung unterscheidbar; ohne sie liesse
    -- sich ein Flatrate-Beitrag nicht auf seine Kurse aufteilen.
    select row_number() over () as zeile, s.*
      from public.finanz_zahlungsstrom_intern(p_von, p_bis) s
     where s.zaehlt
  ),
  kursabo as (
    select s.zeile, sub.course_id, s.betrag
      from strom s
      join subscriptions sub on sub.id = s.abo_id
     where sub.course_id is not null
  ),
  sammel as (
    -- Flatrate und Pass: ein Beitrag, mehrere Kurse.
    select s.zeile, s.datum, s.betrag, s.abo_id
      from strom s
      join subscriptions sub on sub.id = s.abo_id
     where sub.course_id is null
  ),
  belegt as (
    -- Die Kurse, die am Zahlungstag belegt waren — nicht die von heute. Sonst
    -- verschieben sich abgeschlossene Monate, wenn jemand einen Kurs verlaesst.
    select sa.zeile, sa.betrag, cm.course_id,
           row_number() over (partition by sa.zeile order by cm.course_id) as nr,
           count(*) over (partition by sa.zeile) as anzahl
      from sammel sa
      join course_memberships cm
        on cm.subscription_id = sa.abo_id
       and cm.started_on <= sa.datum
       and (cm.ended_on is null or cm.ended_on >= sa.datum)
  ),
  verteilt as (
    -- Cent-genau und ohne Rest: Der Anteil einer Zeile ist die Differenz
    -- zweier aufgerundeter Teilsummen. Das summiert sich exakt auf den
    -- Beitrag, auch bei drei Kursen und auch bei negativen Betraegen.
    select b.course_id,
           (round(b.betrag * 100 * b.nr / b.anzahl)
            - round(b.betrag * 100 * (b.nr - 1) / b.anzahl)) / 100 as betrag
      from belegt b
  )
  select z.course_id, 'kurs'::text, sum(z.betrag)
    from (select k.course_id, k.betrag from kursabo k
          union all
          select v.course_id, v.betrag from verteilt v) z
   group by z.course_id

  union all

  -- Flatrate oder Pass ohne eingetragenen Kurs: sichtbar machen, nicht
  -- verteilen und nicht verschweigen.
  select null::uuid, 'nicht_zugeordnet'::text, sum(sa.betrag)
    from sammel sa
   where not exists (select 1 from belegt b where b.zeile = sa.zeile)
  having sum(sa.betrag) is not null

  union all

  -- Tickets, Showgruppe und Rechnungen ohne Abo.
  select null::uuid, 'nicht_kursbezogen'::text, sum(s.betrag)
    from strom s
   where s.abo_id is null
  having sum(s.betrag) is not null;
end;
$$;

comment on function public.finanz_einnahmen_je_kurs(date, date) is
  'PROJ-110: Einnahmen im Zeitraum je Kurs. Flatrate- und Pass-Beitraege werden '
  'gleichmaessig auf die am Zahlungstag belegten Kurse verteilt, cent-genau.';

-- ---------------------------------------------------------------------------
-- Teil 8: Rechte
--
-- `create or replace function` setzt die Rechte zurueck, und Supabase vergibt
-- EXECUTE an `anon` von sich aus. Jede Funktion braucht deshalb ihren Entzug.
-- ---------------------------------------------------------------------------

revoke all on function public.finanz_zahlungsstrom_intern(date, date) from public, anon, authenticated;
revoke all on function public.finanz_einnahmen_je_art(date, date) from public, anon;
revoke all on function public.finanz_einnahmen_je_kurs(date, date) from public, anon;
revoke all on function public.showgruppen_betraege_nachtragen() from public, anon;

grant execute on function public.finanz_einnahmen_je_art(date, date) to authenticated;
grant execute on function public.finanz_einnahmen_je_kurs(date, date) to authenticated;
grant execute on function public.showgruppen_betraege_nachtragen() to authenticated;

-- PROJ-108: Die Showgruppe -- eine Liste mit Haken, nichts weiter.
--
-- Die Showgruppe zahlt ihren Beitrag nicht ueber die Lastschrift. Bis hierher
-- fuehrte der Betreiber die Liste daneben, auf Papier oder im Kopf. Gefragt war
-- genau das, was es vorher war: Namen eintragen, pro Rechnungszyklus abhaken.
--
-- Drei Entscheidungen stehen deshalb schon in der Datenbank:
--
--   1. Die Taenzer sind **freie Namen**, keine Kundenkonten. Zur Showgruppe
--      gehoeren auch Leute ohne Konto in dieser App, und der Beitrag hat mit
--      dem Kursbetrieb nichts zu tun. Eine Fremdschluessel-Beziehung auf
--      `customers` haette genau die Leute ausgeschlossen, um die es geht.
--
--   2. Der Zyklus ist der **Zahlungszyklus des Studios** (PROJ-107), nicht ein
--      frei getippter Monat. Damit heisst "bezahlt fuer diesen Zyklus"
--      dasselbe wie ueberall sonst im System, und die Spalten der Liste
--      entstehen von selbst, sobald ein Zyklus angelegt wird.
--
--   3. Ein Haken ist eine **Zeile**, kein Wahrheitswert. Kein Eintrag heisst
--      "nicht bezahlt". Das macht das Abhaken zu einem Einfuegen und das
--      Zuruecknehmen zu einem Loeschen -- es gibt keinen dritten Zustand, der
--      "weiss nicht" bedeuten koennte, und keine Zeile, die aus Versehen mit
--      `false` stehen bleibt.
--
-- WAS DIESE MIGRATION NICHT TUT: Sie rechnet nichts aus. Kein Betrag, keine
-- Mahnung, keine Verbindung zur Lastschrift. Wer bezahlt hat, weiss der
-- Betreiber -- die Liste erinnert sich daran, sie behauptet es nicht.


-- ---------------------------------------------------------------------------
-- 1. Die Taenzer
--
-- `left_on` statt Loeschen: Wer die Gruppe verlaesst, verschwindet aus der
-- Liste, aber seine Haken bleiben. Ein Beitragsnachweis ist ein Geldnachweis;
-- den wirft man nicht weg, weil jemand aufhoert. Dieselbe Haltung wie bei den
-- Belegen in PROJ-46.
-- ---------------------------------------------------------------------------
create table if not exists public.show_group_dancers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  note text,
  joined_on date,
  left_on date,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  constraint show_group_dancers_name_nicht_leer check (btrim(name) <> ''),
  constraint show_group_dancers_name_laenge check (char_length(name) <= 80),
  constraint show_group_dancers_austritt_nach_eintritt
    check (left_on is null or joined_on is null or left_on >= joined_on)
);

alter table public.show_group_dancers enable row level security;

-- Nur die Verwaltung, in allen vier Richtungen. Freigegeben am 2026-12-03.
-- Lehrer sehen die Liste nicht: Sie wuerde zeigen, wer seinen Beitrag
-- schuldet, und das ist eine Auskunft ueber Geld, nicht ueber den Unterricht.
create policy "ShowGroupDancers: nur Admin lesen"
  on public.show_group_dancers for select
  using (public."current_role"() = 'admin');

create policy "ShowGroupDancers: nur Admin anlegen"
  on public.show_group_dancers for insert
  with check (public."current_role"() = 'admin');

create policy "ShowGroupDancers: nur Admin aendern"
  on public.show_group_dancers for update
  using (public."current_role"() = 'admin');

create policy "ShowGroupDancers: nur Admin loeschen"
  on public.show_group_dancers for delete
  using (public."current_role"() = 'admin');

-- Derselbe Name zweimal waere die eine Panne, die diese Liste wertlos macht:
-- Zwei Zeilen "Maria", eine abgehakt, eine nicht -- und niemand weiss mehr,
-- welche gilt. Gross- und Kleinschreibung zaehlen dabei nicht, "maria" ist
-- derselbe Eintrag. Wer wirklich zwei Marias in der Gruppe hat, schreibt den
-- Anfangsbuchstaben des Nachnamens dazu, so wie auf einer Liste aus Papier.
create unique index if not exists show_group_dancers_name_eindeutig
  on public.show_group_dancers (lower(btrim(name)));

comment on table public.show_group_dancers is
  'PROJ-108: Je Zeile ein Mitglied der Showgruppe -- freier Name, kein Kundenkonto. left_on gesetzt heisst ausgetreten; die Zeile bleibt, damit die Haken vergangener Zyklen nicht verloren gehen.';


-- ---------------------------------------------------------------------------
-- 2. Der Haken
--
-- Ein Eintrag = bezahlt. Das Paar (Taenzer, Zyklus) ist eindeutig, sonst
-- koennte derselbe Zyklus zweimal abgehakt sein und die Spaltensumme zaehlte
-- einen Beitrag doppelt.
--
-- `on delete cascade` in beide Richtungen ist hier richtig, nicht bequem: Wird
-- ein Zyklus geloescht, gibt es die Spalte nicht mehr -- ein Haken ohne Spalte
-- waere ein Datensatz, den niemand je wieder sieht. Und ein Taenzer wird nur
-- geloescht, wenn er noch keinen Haken hat; diese Regel steht in der
-- Serveraktion, weil sie eine Auskunft braucht ("markiere ihn als
-- ausgetreten") und keinen Abbruch.
-- ---------------------------------------------------------------------------
create table if not exists public.show_group_payments (
  id uuid primary key default gen_random_uuid(),
  dancer_id uuid not null references public.show_group_dancers(id) on delete cascade,
  cycle_id uuid not null references public.billing_cycles(id) on delete cascade,
  marked_at timestamptz not null default now(),
  marked_by uuid references public.profiles(id) on delete set null,
  constraint show_group_payments_einmal_je_zyklus unique (dancer_id, cycle_id)
);

alter table public.show_group_payments enable row level security;

create policy "ShowGroupPayments: nur Admin lesen"
  on public.show_group_payments for select
  using (public."current_role"() = 'admin');

create policy "ShowGroupPayments: nur Admin anlegen"
  on public.show_group_payments for insert
  with check (public."current_role"() = 'admin');

create policy "ShowGroupPayments: nur Admin aendern"
  on public.show_group_payments for update
  using (public."current_role"() = 'admin');

create policy "ShowGroupPayments: nur Admin loeschen"
  on public.show_group_payments for delete
  using (public."current_role"() = 'admin');

-- Die Liste fragt immer "alle Haken dieses Zyklus" -- das ist die Spalte.
create index if not exists show_group_payments_zyklus_idx
  on public.show_group_payments (cycle_id);

comment on table public.show_group_payments is
  'PROJ-108: Je Zeile ein bezahlter Beitrag -- ein Taenzer, ein Zahlungszyklus. Kein Eintrag heisst nicht bezahlt; es gibt keinen dritten Zustand.';

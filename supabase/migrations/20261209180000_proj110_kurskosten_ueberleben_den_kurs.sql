-- ---------------------------------------------------------------------------
-- PROJ-110, QA-Befund BUG-3: Kurskosten ueberleben den Kurs
--
-- Vorher war course_costs.course_id `on delete cascade`. Mit dem Kurs
-- verschwanden seine Saetze -- lautlos. Die Spezifikation verlangt das
-- Gegenteil: „wird der Kurs entfernt, darf die Vergangenheit nicht
-- verschwinden".
--
-- Entscheidung des Betreibers (2026-12-09): Die Kostenzeile bleibt und haelt
-- den Kursnamen fest. Nicht `on delete restrict` -- ein Kurs, den nie jemand
-- gebucht hat, soll loeschbar bleiben.
--
-- Was diese Migration kann und was nicht:
--   Sie bewahrt die *Aufzeichnung* -- was war vereinbart, ab wann, bis wann.
--   Sie bewahrt nicht die *Summe* eines vergangenen Monats. Gerechnet wird je
--   Termin, und die Termine haengen am Stundenplan des Kurses
--   (course_schedule, on delete cascade). Kein Kurs, keine Termine; keine
--   Termine, keine Kosten. Soll der Betrag weiter in der Summe stehen, traegt
--   ihn der Betreiber als Ausgabenposten ein. Bei Geld entscheidet er, nicht
--   eine Automatik. Die Kurskostenseite sagt das an der Zeile.
-- ---------------------------------------------------------------------------

alter table public.course_costs
  drop constraint if exists course_costs_course_id_fkey;

alter table public.course_costs
  alter column course_id drop not null;

alter table public.course_costs
  add constraint course_costs_course_id_fkey
  foreign key (course_id) references public.courses(id) on delete set null;

alter table public.course_costs
  add column if not exists course_name text;

-- Eine Kostenzeile weiss immer, zu welchem Kurs sie gehoert: ueber die
-- Verknuepfung, und wenn der Kurs weg ist, ueber den festgehaltenen Namen.
-- Eine Zeile ohne beides waere ein Betrag ohne Herkunft.
alter table public.course_costs
  drop constraint if exists course_costs_kurs_bekannt;

alter table public.course_costs
  add constraint course_costs_kurs_bekannt
  check (course_id is not null or course_name is not null);

-- Den Namen festhalten, solange es ihn noch gibt: Der Trigger laeuft *vor* dem
-- Loeschen des Kurses, das `set null` der Fremdschluesselregel danach.
create or replace function public.kurskosten_kursname_festhalten()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  update course_costs
     set course_name = old.name
   where course_id = old.id;
  return old;
end;
$$;

drop trigger if exists courses_kurskosten_namen_festhalten on public.courses;
create trigger courses_kurskosten_namen_festhalten
  before delete on public.courses
  for each row execute function public.kurskosten_kursname_festhalten();

-- course_id darf nur durch das Loeschen des Kurses leer werden, nie durch eine
-- Eingabe. Deshalb nur `before insert`: Das `set null` der Fremdschluesselregel
-- ist ein Update und muss durchkommen.
create or replace function public.kurskosten_nur_mit_kurs()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.course_id is null then
    raise exception 'course cost needs a course';
  end if;
  return new;
end;
$$;

drop trigger if exists course_costs_nur_mit_kurs on public.course_costs;
create trigger course_costs_nur_mit_kurs
  before insert on public.course_costs
  for each row execute function public.kurskosten_nur_mit_kurs();

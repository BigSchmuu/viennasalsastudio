-- PROJ-110: Die Einnahmen eines Zeitraums je Kalendertag.
--
-- Warum eine dritte Aggregation und nicht einfach ein Aufruf je Balken:
-- Der Verlaufsgraph auf dem Dashboard und im Finanzueberblick hat bis zu
-- zwoelf Monatsbalken — bei einem selbst gewaehlten Zeitraum unter 60 Tagen
-- sogar bis zu 59 Tagesbalken. Ein Aufruf je Balken waere derselbe Scan 59
-- Mal. Diese Funktion liest einmal und gibt die Tagessummen zurueck; die
-- Balken bildet die App daraus (buildBuckets).
--
-- Gerechnet wird ueber `finanz_zahlungsstrom_intern` — dieselbe Quelle wie
-- `finanz_einnahmen_je_art` und `finanz_einnahmen_je_kurs`. Damit kann der
-- Graph der Kachel nicht widersprechen; genau diesen Zustand beendet PROJ-110.
--
-- Zeilen mit `zaehlt = false` (verrechnetes Guthaben) bleiben draussen: Sie
-- sind ein Hinweis, keine Geldbewegung, und ein Balken ist kein Ort fuer eine
-- Fussnote.

create or replace function public.finanz_einnahmen_je_tag(p_von date, p_bis date)
returns table (
  datum date,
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
    select s.datum, sum(s.betrag)
      from public.finanz_zahlungsstrom_intern(p_von, p_bis) s
     where s.zaehlt
     group by s.datum;
end;
$$;

comment on function public.finanz_einnahmen_je_tag(date, date) is
  'PROJ-110: Einnahmen im Zeitraum je Kalendertag, nur gezaehlte Bewegungen. '
  'Quelle fuer den Verlaufsgraphen — dieselbe wie fuer Kachel und Ueberblick.';

-- Rechte: `create or replace function` setzt sie zurueck, und Supabase vergibt
-- EXECUTE an `anon` von sich aus.
revoke all on function public.finanz_einnahmen_je_tag(date, date) from public, anon;
grant execute on function public.finanz_einnahmen_je_tag(date, date) to authenticated;

-- PROJ-110 Nachtrag: Ein monatlicher Posten kam ohne Faelligkeitstag durch.
--
-- Die Beschraenkung lautete:
--
--   kind <> 'monatlich' or (due_on is null and valid_from is not null
--                           and due_day between 1 and 28)
--
-- Bei `due_day = NULL` ergibt `between` nicht FALSE, sondern NULL. Die ganze
-- Klammer wird damit NULL, und `false or NULL` ist NULL — eine CHECK-
-- Beschraenkung weist aber nur FALSE ab. Der Posten kam also durch.
--
-- Schaden waere ein stilles Fehlen gewesen: `faelligkeitenImZeitraum` gibt
-- ohne Faelligkeitstag nichts zurueck. Der Posten haette in der Liste
-- gestanden und in keiner Summe mitgezaehlt — genau die Art Fehler, die
-- niemandem auffaellt, weil nichts danebensteht.
--
-- Gefunden von der Pruefung "weist einen monatlichen Posten ohne
-- Faelligkeitstag ab" in tests/PROJ-110-finanzueberblick-db.test.ts.
--
-- Die Tabelle ist neu; in der Produktion steht noch kein Posten darin. In der
-- Testdatenbank wurde die eine Zeile, die durch die Luecke kam, vorher
-- entfernt.

alter table public.expenses drop constraint if exists expenses_monatlich_form;

alter table public.expenses add constraint expenses_monatlich_form check (
  kind <> 'monatlich' or (
    due_on is null
    and valid_from is not null
    and due_day is not null
    and due_day between 1 and 28
  )
);

-- PROJ-107 Stufe 3: Die Kuendigung haengt IMMER am gemeinsamen Zyklus.
--
-- Entschieden vom Betreiber am 2026-12-11: "Es soll immer ueber den
-- eingetragenen Zyklus beantwortet werden."
--
-- WAS HIER WEGFAELLT. Bis heute hatte `abo_kuendigungsfenster_intern` zwei
-- Wege, und der zweite war die alte Rechnung aus PROJ-96: letzter Einzug
-- dieses einen Abos -- oder, wenn es keinen gab, sein Beitrittstag -- plus
-- vier Unterrichtswochen, Frist am Sonntag davor. Dieser Weg ist genau das,
-- was PROJ-107 abschaffen sollte: Er gibt zwei Kunden zwei verschiedene
-- Daten, je nachdem, wann sie eingestiegen sind. Er griff, sobald fuer
-- **heute** kein Zyklus eingetragen war, und er griff still.
--
-- WAS AN SEINE STELLE TRITT. In einer Luecke wird der gemeinsame Rhythmus
-- fortgerechnet: vom letzten eingetragenen Zyklus in Schritten von 28 Tagen,
-- bis heute abgedeckt ist. Fuer alle Kunden dasselbe Datum, und es steht in
-- derselben Reihe wie die eingetragenen Zyklen. Kein Kunde wird abgewiesen,
-- und niemandem wird ein Zyklus geschenkt.
--
-- WARUM 28 TAGE UND NICHT VIER UNTERRICHTSWOCHEN. Die Ferienarithmetik ist
-- der Grund, aus dem dieses Vorhaben entstand: Sie stand zweimal im Projekt
-- und niemand sah ihr Ergebnis. Ein fortgerechneter Zyklus soll sie nicht
-- wieder einfuehren. 28 Tage sind ausserdem die eigene Definition des
-- Projekts -- "vier Kurswochen sind 28 Tage und damit der kuerzeste
-- wirkliche Zyklus" (Laengengrenze aus 20261118190000).
--
-- DIE OBERGRENZE IST KEINE ZIERDE. Der fortgerechnete Schluss wird auf den
-- Tag vor dem naechsten eingetragenen Zyklus begrenzt. Ohne diese Grenze
-- entstuende der haeufigste Verzugsfall falsch: Der letzte Zyklus endete am
-- 10.01., der Betreiber traegt den naechsten erst am 11.01. ein, er beginnt
-- am 18.01., und ein Kunde kuendigt am 11.01. Fortgerechnet waere der
-- Schluss der 07.02. -- ein Datum **mitten** im eingetragenen Zyklus. Der
-- Lauf fuer diesen Zyklus (Faelligkeit am 18.01.) wuerde den Kunden noch
-- einziehen, weil `pending_effective_date <= faelligkeitsdatum` nicht gilt,
-- und danach waere er mitten im bezahlten Zeitraum beendet. Mit der Grenze
-- ist der Schluss der 17.01., wirksam der 18.01. -- der erste Tag des neuen
-- Zyklus, und genau dieser Lauf laesst ihn aus.
--
-- DER KALTSTART BLEIBT, und nur er. Ist ueberhaupt kein Zyklus eingetragen,
-- der vor heute endet, gibt es nichts, was fortgerechnet werden koennte. Dann
-- gilt die Rechnung aus PROJ-96 weiter, Wort fuer Wort. In der Produktion ist
-- dieser Zweig ab dem 11.01.2027 unerreichbar: Der erste echte Zyklus
-- (30.11.2026-10.01.2027) liegt dann fuer immer in der Vergangenheit, und
-- heute liegt entweder in einem eingetragenen Zyklus oder danach. Erreichbar
-- bleibt er fuer eine frische Datenbank und fuer die Testdatenbank -- dort
-- steht keine Zyklusreihe, und die Pruefungen aus PROJ-96 rechnen weiter
-- gegen ihn.
--
-- WAS NICHT MITGEAENDERT WIRD. Der Lastschriftlauf (`src/lib/sepa/faelligkeit.ts`)
-- und die Preisumstellung (`next_cycle_end`, PROJ-102) haben denselben
-- Rueckfallweg je fuer sich. Beide bleiben vorerst, wie sie sind; das waere
-- eine eigene Entscheidung und eine eigene Auslieferung.
--
-- Die Spaltennamen stehen als Kommentar an jeder Zeile der Auswahlliste --
-- `returns table` ordnet nach Position, nicht nach Namen (.claude/rules/backend.md).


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
  v_heute date := public.heute_wien();
  v_zyklus_ende date;
  v_letztes_ende date;
  v_naechster_start date;
  v_start date;
  v_schluss date;
  v_frist date;
begin
  select * into v_abo from subscriptions where id = p_subscription_id;
  if not found then
    raise exception 'subscription not found';
  end if;

  -- 1. Der eingetragene Zyklus, in dem heute liegt. Der Normalfall.
  select c.ends_on into v_zyklus_ende
  from public.billing_cycles c
  where v_heute between c.starts_on and c.ends_on;

  -- 2. Keine Zeile fuer heute: den gemeinsamen Rhythmus fortrechnen.
  if v_zyklus_ende is null then
    select max(c.ends_on) into v_letztes_ende
    from public.billing_cycles c
    where c.ends_on < v_heute;

    if v_letztes_ende is not null then
      v_zyklus_ende := v_letztes_ende;
      while v_zyklus_ende < v_heute loop
        v_zyklus_ende := v_zyklus_ende + 28;
      end loop;

      -- Nie ueber den naechsten eingetragenen Zyklus hinaus (siehe Kopf).
      select min(c.starts_on) into v_naechster_start
      from public.billing_cycles c
      where c.starts_on > v_heute;

      if v_naechster_start is not null then
        v_zyklus_ende := least(v_zyklus_ende, v_naechster_start - 1);
      end if;
    end if;
  end if;

  -- Beide Zyklus-Wege antworten gleich: keine eigene Frist, wirksam am Tag
  -- nach dem Schluss. Das Profil nennt deshalb in beiden Faellen denselben
  -- Satz -- und das ist richtig, denn fachlich ist es derselbe Fall.
  if v_zyklus_ende is not null then
    return query
    select
      v_zyklus_ende,                                              -- zyklusschluss
      v_zyklus_ende,                                              -- frist
      v_zyklus_ende + 1,                                          -- wirksam_zum
      false;                                                      -- frist_abgelaufen
    return;
  end if;

  -- 3. Kaltstart: kein Zyklus eingetragen, der vor heute endet. Die Rechnung
  --    aus PROJ-96, unveraendert -- wer sie liest, soll sehen, dass hier
  --    nichts nebenbei geaendert wurde.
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
  'PROJ-107 Stufe 3: Zyklusende und Wirksamkeitsdatum einer Kuendigung, immer am gemeinsamen Zyklus. Liegt heute in keinem eingetragenen Zyklus, wird vom letzten in 28-Tage-Schritten fortgerechnet, begrenzt auf den Tag vor dem naechsten eingetragenen Zyklus. Die Rechnung aus PROJ-96 gilt nur noch im Kaltstart, wenn kein Zyklus eingetragen ist. Ohne Rechtepruefung -- nur aus anderen Funktionen aufrufbar.';

-- `create or replace function` setzt die Rechte zurueck, und Supabase vergibt
-- EXECUTE per Default-Privileg neu an `anon`. Siehe .claude/rules/backend.md.
-- Der Kern bekommt **kein** GRANT: Er ist nur aus anderen Funktionen erreichbar
-- (Vorbild promote_waitlist_internal, PROJ-50).
revoke all on function public.abo_kuendigungsfenster_intern(uuid) from public, anon, authenticated;

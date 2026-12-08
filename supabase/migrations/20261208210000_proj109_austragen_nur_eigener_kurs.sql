-- PROJ-109 Nachtrag: Austragen gilt nur fuer Menschen dieses Kurses.
--
-- Gefunden beim Rotteam-Blick der Abnahme am 2026-12-08, in der eigenen
-- Funktion aus 20261208120000_proj109_barzahler_gemeinsame_zyklen.sql.
--
-- DIE LUECKE: `barzahler_austragen` prueft `is_course_teacher(p_course_id)` --
-- also "unterrichtet der Aufrufer diesen Kurs" -- und danach, ob das Abo ein
-- Mandat hat. Beim **kursgebundenen** Abo folgt noch `course_id <> p_course_id
-- -> abgewiesen`. Beim **kurslosen** Abo (Flatrate, Pass) fehlte dieser
-- dritte Schritt: Es wurde nie geprueft, ob dieses Abo ueberhaupt etwas mit
-- diesem Kurs zu tun hat.
--
-- Was damit moeglich war: Eine Lehrkraft eines beliebigen Kurses ruft
-- `barzahler_austragen(<eigener Kurs>, <fremdes Flatrate-Abo>, true)` auf. Der
-- Kursplatz-Teil trifft nichts (es gibt keinen in diesem Kurs), aber
-- `p_ganz` kuendigt das fremde Abo zum Zyklusende und loescht seinen
-- Barzahler-Eintrag. Betroffen war jeder Barzahler des Studios, auch einer,
-- der bei dieser Lehrkraft nie im Kurs war.
--
-- Erreichbar war das nicht ueber die Oberflaeche -- die Anwesenheitsliste zeigt
-- nur Teilnehmer dieses Kurses, und nur dort steht die Schaltflaeche. Aber die
-- Serveraktion nimmt eine Abo-Kennung an, und die Datenbank ist die Stelle, an
-- der ein Zaun stehen muss: Genau deshalb steht die Rechtepruefung in diesem
-- Projekt zweimal da (PROJ-82).
--
-- DER ZAUN: Ein kursloses Abo muss einen Kursplatz in diesem Kurs haben oder
-- gehabt haben. Nicht `deckt_abo_kurs` -- eine Flatrate deckt **jeden** Kurs,
-- die Pruefung waere also keine. Ein schon beendeter Platz zaehlt mit, damit
-- ein zweiter Aufruf "es war nichts mehr zu tun" meldet und nicht wie ein
-- Defekt aussieht (Edge Case "zwei Lehrkraefte gleichzeitig").
--
-- Der Rest des Koerpers ist wortgleich die Fassung von heute Vormittag.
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
    -- Der neue Zaun. Oben steht das Warum.
    if not exists (
      select 1 from course_memberships m
      where m.subscription_id = v_abo.id
        and m.course_id = p_course_id
    ) then
      raise exception 'subscription not in this course';
    end if;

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
  'PROJ-109: Traegt einen Barzahler aus -- Kursplatz beenden und Eintrag entfernen in einem Vorgang, Warteliste rueckt nach. Kursgebundenes Abo endet heute (der Platz ist das Abo); Flatrate und Pass verlieren nur diesen Platz, mit p_ganz zusaetzlich das Abo zum Ende des laufenden Zyklus. Lehrkraft dieses Kurses oder Verwaltung, und nur fuer Menschen **dieses** Kurses: ein kursloses Abo braucht einen Kursplatz darin. Nur fuer Barzahler: wer je ein Mandat erteilt hat, wird abgewiesen.';

-- `create or replace function` setzt die Rechte zurueck, und Supabase vergibt
-- EXECUTE per Default-Privileg neu an `anon`. Siehe .claude/rules/backend.md.
revoke all on function public.barzahler_austragen(uuid, uuid, boolean) from public, anon;
grant execute on function public.barzahler_austragen(uuid, uuid, boolean) to authenticated;

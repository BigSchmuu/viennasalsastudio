import { createClient } from "@/lib/supabase/server";
import {
  CourseManager,
  type CourseRow,
  type RoomOption,
  type SimpleOption,
  type VideoSetOption,
} from "@/components/admin/courses/course-manager";
import type { TeacherOption } from "@/components/admin/courses/teacher-multi-select";
import { levelValues } from "@/lib/constants/levels";
import { readStudioPricing } from "@/lib/pricing";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{
    level?: string;
    dance_style?: string;
    sort?: string;
    dir?: string;
    /** PROJ-112: Der Kurs, den ein Link von anderswo zeigen soll. */
    kurs?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  let coursesQuery = supabase
    .from("courses")
    .select(
      "id, name, level, dance_style_id, dance_styles(name), room_id, rooms(name, location_id, locations(name)), course_teachers(teacher_id, profiles(full_name)), video_set_id, video_sets(name), course_schedule(id, weekday, start_time, end_time, course_schedule_pauses(id, pause_date, notified_at)), course_entry_dates(id, entry_date), max_participants, price, prerequisite_note, description, role_query_enabled, max_role_difference, runs_from, runs_until, pending_name, pending_level, pending_effective_date, pending_runs_until"
    )
    .order("created_at", { ascending: true });

  // PROJ-112, BUG-1: Der genannte Kurs bleibt sichtbar, auch wenn ein Filter
  // ihn ausschliessen wuerde. Ohne diese Ausnahme war er gar nicht geladen —
  // und die Seite behauptete dann, es gebe ihn nicht mehr, obwohl er laeuft.
  //
  // Die Kennung geht als Text in einen PostgREST-Filter. Sie muss deshalb
  // vorher geprueft werden: Ein Wert wie `x,name.like.*` wuerde sonst eigene
  // Filterbedingungen einschmuggeln. Level und Tanzstil stehen schon auf einer
  // Liste erlaubter Werte, die Kennung bekommt ihre Form geprueft.
  const kursKennung = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    params.kurs ?? ""
  )
    ? params.kurs!
    : null;

  const isValidLevel = (levelValues as readonly string[]).includes(params.level ?? "");
  if (isValidLevel) {
    coursesQuery = kursKennung
      ? coursesQuery.or(`level.eq.${params.level},id.eq.${kursKennung}`)
      : coursesQuery.eq("level", params.level!);
  }

  const [
    danceStylesRes,
    locationsRes,
    roomsRes,
    teachersRes,
    videoSetsRes,
    openBookingsRes,
    waitlistRes,
    pricingRes,
    occupancyRes,
  ] = await Promise.all([
    supabase.from("dance_styles").select("id, name").order("name", { ascending: true }),
    supabase.from("locations").select("id, name").order("name", { ascending: true }),
    supabase.from("rooms").select("id, name, location_id").order("name", { ascending: true }),
    // PROJ-40: Admins stehen hier mit zur Auswahl — ein Betreiber, der selbst
    // unterrichtet, soll dafür kein zweites Konto brauchen. Kunden bleiben
    // ausgeschlossen; für sie gibt es weiterhin den Rollenwechsel aus PROJ-22.
    supabase.from("profiles").select("id, full_name").in("role", ["teacher", "admin"]),
    supabase.from("video_sets").select("id, name, level").order("name", { ascending: true }),
    supabase
      .from("course_bookings")
      .select("course_id, dance_role")
      .eq("type", "regular")
      .eq("status", "open"),
    supabase
      .from("waitlist_entries")
      .select("id, course_id, customer_id, desired_plan, chosen_date, created_at, profiles(full_name)")
      .order("created_at", { ascending: true }),
    // PROJ-41 BUG-3: Der Standardpreis erklärt im Kursformular, was ein leeres
    // Preisfeld bedeutet.
    supabase.from("dropin_pricing").select("*").limit(1).single(),
    // PROJ-50: dieselbe Rechnung wie überall sonst — Kursplätze und offene
    // Anfragen zusammen.
    supabase.rpc("get_course_occupancy"),
  ]);

  const danceStyles: SimpleOption[] = danceStylesRes.data ?? [];

  // Validate against the loaded list (not just truthiness) so an invalid/stale
  // dance_style value is ignored instead of causing a silent PostgREST query
  // error that would otherwise look like a legitimate 0-result filter.
  const isValidDanceStyle = danceStyles.some((s) => s.id === params.dance_style);
  if (isValidDanceStyle) {
    // Zwei Ausnahmen nebeneinander bleiben eine Ausnahme: Der genannte Kurs
    // erfuellt beide Bedingungen und ist damit in jedem Fall dabei.
    coursesQuery = kursKennung
      ? coursesQuery.or(`dance_style_id.eq.${params.dance_style},id.eq.${kursKennung}`)
      : coursesQuery.eq("dance_style_id", params.dance_style!);
  }

  const coursesRes = await coursesQuery;
  const locations: SimpleOption[] = locationsRes.data ?? [];
  const rooms: RoomOption[] = (roomsRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    locationId: r.location_id,
  }));
  const teachers: TeacherOption[] = (teachersRes.data ?? []).map((t) => ({
    id: t.id,
    label: t.full_name || "Unbenannter Lehrer",
  }));
  const videoSets: VideoSetOption[] = videoSetsRes.data ?? [];

  // PROJ-50: Die Belegung kommt aus der gemeinsamen Rechnung, nicht aus einer
  // eigenen. Vorher zählte diese Seite `subscriptions.course_id` und ließ jeden
  // Flatrate-Kunden aus — der Kurs sah hier leerer aus, als er ist, und zwar
  // ausgerechnet auf der Seite, auf der der Betreiber über die Kursgröße
  // entscheidet.
  const occupiedByCourse = new Map<string, number>(
    (occupancyRes.data ?? []).map((o) => [o.course_id, o.occupied_count])
  );

  const roleCountsByCourse = new Map<string, { leader: number; follower: number; both: number }>();
  function bumpRole(courseId: string | null | undefined, role: string | null | undefined) {
    if (!courseId) return;
    const counts = roleCountsByCourse.get(courseId) ?? { leader: 0, follower: 0, both: 0 };
    if (role === "leader") counts.leader += 1;
    else if (role === "follower") counts.follower += 1;
    else if (role === "both") counts.both += 1;
    roleCountsByCourse.set(courseId, counts);
  }
  // PROJ-50: Die Rolle der Eingeschriebenen kommt vom Kursplatz — dort steht
  // sie für beide Wege, das kursgebundene Abo und die Flatrate. Vorher las
  // diese Seite die Buchung am Abo und ließ jeden Flatrate-Kunden aus.
  const { data: rollenRows, error: rollenFehler } = await supabase.rpc("get_course_dance_roles", {
    p_course_ids: (coursesRes.data ?? []).map((c) => c.id),
  });
  if (rollenFehler) console.error("Kursliste: Tanzrollen nicht lesbar", rollenFehler);
  for (const r of rollenRows ?? []) {
    bumpRole(r.course_id, r.dance_role);
  }
  for (const b of openBookingsRes.data ?? []) {
    bumpRole(b.course_id, b.dance_role);
  }

  const waitlistByCourse = new Map<string, CourseRow["waitlistEntries"]>();
  for (const w of waitlistRes.data ?? []) {
    const entries = waitlistByCourse.get(w.course_id) ?? [];
    entries.push({
      id: w.id,
      customerId: w.customer_id,
      customerName: w.profiles?.full_name || "Unbenannter Kunde",
      desiredPlan: w.desired_plan,
      chosenDate: w.chosen_date,
      createdAt: w.created_at,
    });
    waitlistByCourse.set(w.course_id, entries);
  }

  let courses: CourseRow[] = (coursesRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    level: c.level,
    danceStyleId: c.dance_style_id,
    danceStyleName: c.dance_styles?.name ?? "—",
    roomId: c.room_id,
    roomName: c.rooms?.name ?? "—",
    locationId: c.rooms?.location_id ?? "",
    locationName: c.rooms?.locations?.name ?? "—",
    teacherIds: c.course_teachers.map((ct) => ct.teacher_id),
    teacherNames: c.course_teachers.map((ct) => ct.profiles?.full_name || "Unbenannter Lehrer"),
    videoSetId: c.video_set_id,
    videoSetName: c.video_sets?.name ?? null,
    schedule: c.course_schedule
      ? {
          id: c.course_schedule.id,
          weekday: c.course_schedule.weekday,
          startTime: c.course_schedule.start_time,
          endTime: c.course_schedule.end_time,
        }
      : null,
    pauses: (c.course_schedule?.course_schedule_pauses ?? []).map((p) => ({
      id: p.id,
      pauseDate: p.pause_date,
      notifiedAt: p.notified_at,
    })),
    entryDates: (c.course_entry_dates ?? [])
      .map((d) => ({ id: d.id, entryDate: d.entry_date }))
      .sort((a, b) => a.entryDate.localeCompare(b.entryDate)),
    maxParticipants: c.max_participants,
    price: c.price,
    prerequisiteNote: c.prerequisite_note,
    description: c.description,
    runsFrom: c.runs_from,
    runsUntil: c.runs_until,
    pendingName: c.pending_name,
    pendingLevel: c.pending_level,
    pendingEffectiveDate: c.pending_effective_date,
    pendingRunsUntil: c.pending_runs_until,
    occupiedCount: occupiedByCourse.get(c.id) ?? 0,
    waitlistEntries: waitlistByCourse.get(c.id) ?? [],
    roleQueryEnabled: c.role_query_enabled,
    maxRoleDifference: c.max_role_difference,
    roleCounts: roleCountsByCourse.get(c.id) ?? { leader: 0, follower: 0, both: 0 },
  }));

  if (params.sort === "name" || params.sort === "level") {
    const sortDir = params.dir === "desc" ? -1 : 1;
    courses = [...courses].sort((a, b) => {
      if (params.sort === "level") {
        // Pedagogical order (beginner → open_level), not alphabetical.
        const ai = a.level ? levelValues.indexOf(a.level as (typeof levelValues)[number]) : -1;
        const bi = b.level ? levelValues.indexOf(b.level as (typeof levelValues)[number]) : -1;
        return (ai - bi) * sortDir;
      }
      return a.name.localeCompare(b.name, "de") * sortDir;
    });
  }

  return (
    <CourseManager
      courses={courses}
      danceStyles={danceStyles}
      locations={locations}
      rooms={rooms}
      teachers={teachers}
      videoSets={videoSets}
      standardCoursePrice={readStudioPricing(pricingRes.data).course.normal}
      initialLevel={isValidLevel ? params.level! : ""}
      initialDanceStyle={isValidDanceStyle ? params.dance_style! : ""}
      hervorgehoben={params.kurs ?? null}
    />
  );
}

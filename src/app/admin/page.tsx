import { createClient } from "@/lib/supabase/server";
import { resolvePeriod, trailing12MonthsPeriod, trendGranularity, buildBuckets } from "@/lib/analytics/period";
import { zaehleJeZeitraum } from "@/lib/analytics/verlauf";
import { ladeEinnahmen, ladeEinnahmenJeTag, summeImZeitraum } from "@/lib/finanzen/einnahmen";
import { daysUntilNextBirthday, formatNextBirthdayMonthDay } from "@/lib/birthdays";
import { PeriodFilter } from "@/components/admin/analytics/period-filter";
import { MetricTile } from "@/components/admin/analytics/metric-tile";
import { TrendChart, type TrendPoint } from "@/components/admin/analytics/trend-chart";
import { OccupancyList, type OccupancyRow } from "@/components/admin/analytics/occupancy-list";
import { BirthdayList, type BirthdayRow } from "@/components/admin/analytics/birthday-list";
import { HeutigeKurseListe } from "@/components/admin/analytics/heutige-kurse-liste";
import { ladeHeutigeKurse, type HeutigerKursEintrag } from "@/lib/dashboard/heutige-kurse-laden";
import { UpgradeAnfragen, type UpgradeAnfrage } from "@/components/admin/analytics/upgrade-anfragen";
import {
  StudentenpreisListe,
  type OffeneZeile,
  type UmstellungsZeile,
} from "@/components/admin/analytics/studentenpreis-liste";
import { readStudioPricing } from "@/lib/pricing";
import { vorlauf, type Vorlauf } from "@/lib/zyklen/vorlauf";
import { VorlaufHinweis } from "@/components/admin/zyklen/vorlauf-hinweis";
import { heuteInWien, heuteAlsDatumInWien } from "@/lib/constants/zeitzone";

const BIRTHDAY_WINDOW_DAYS = 7;

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const { period, isCustom } = resolvePeriod(params);
  const trendWindow = isCustom ? period : trailing12MonthsPeriod();
  const granularity = trendGranularity(trendWindow);
  const buckets = buildBuckets(trendWindow, granularity);

  const supabase = await createClient();

  const [subscriptionsRes, occupancyRes, coursesRes, activeSubsRes, birthdatesRes, anmeldungenRes] =
    await Promise.all([
    supabase
      .from("subscriptions")
      .select("cancelled_at, status")
      .not("cancelled_at", "is", null)
      .gte("cancelled_at", trendWindow.from)
      .lte("cancelled_at", trendWindow.to),
    supabase.rpc("get_course_occupancy"),
    supabase.from("courses").select("id, name, max_participants").not("max_participants", "is", null),
    // PROJ-32: fetched live (no cache) so a subscription that just turned
    // active/paused today via the cron job is always reflected immediately.
    supabase.from("subscriptions").select("customer_id").eq("status", "active"),
    supabase.from("profiles").select("id, full_name, birthdate").eq("role", "customer").not("birthdate", "is", null),
    // PROJ-76: der Gegenspieler zur Kündigung — jedes Abo am Tag seines
    // Abschlusses. `created_at` ist ein Zeitstempel, nicht ein Datum; die
    // Zuordnung zum Monat macht deshalb zaehleJeZeitraum().
    supabase
      .from("subscriptions")
      .select("created_at")
      .gte("created_at", `${trendWindow.from}T00:00:00Z`)
      .lte("created_at", `${trendWindow.to}T23:59:59Z`),
  ]);

  // PROJ-75: Die Arbeit des Tages. Scheitert das Laden, bleibt das Dashboard
  // trotzdem benutzbar — aber der Abschnitt behauptet dann nicht „kein Kurs
  // heute", sondern bleibt weg und der Fehler steht im Log.
  let heutigeEintraege: HeutigerKursEintrag[] | null = null;
  try {
    heutigeEintraege = await ladeHeutigeKurse(supabase);
  } catch (fehler) {
    console.error("Dashboard: heutige Kurse", fehler);
  }

  // PROJ-87: Offene Upgrade-Anfragen. Ein Lesefehler darf nicht als „keine
  // Anfragen" durchgehen — eine Anfrage, die niemand sieht, wartet ewig.
  const [anfrageRes, preisRes] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id, customer_id, price, upgrade_requested_at, courses(name), profiles(full_name, birthdate)")
      .not("upgrade_requested_at", "is", null)
      .eq("status", "active")
      .order("upgrade_requested_at", { ascending: true }),
    supabase.from("dropin_pricing").select("*").limit(1).single(),
  ]);
  if (anfrageRes.error) {
    console.error("Dashboard: Upgrade-Anfragen", anfrageRes.error);
  }
  // PROJ-88: Zu jeder Anfrage die Aufstellung — was angerechnet wird, wann es
  // einging, und welche Abos mit der Bestätigung enden. Aus derselben
  // Funktion, die auch die Bestätigung rechnet.
  const upgradeAnfragen: UpgradeAnfrage[] = [];
  for (const a of anfrageRes.data ?? []) {
    const [anrechnungRes, lageRes, weitereRes] = await Promise.all([
      supabase.rpc("flatrate_upgrade_anrechnung", { p_customer_id: a.customer_id }),
      // PROJ-91: Bucht der nächste Lauf diesen Zyklus noch voll ab? Dann ist
      // die Differenz null — sonst zahlte der Kunde denselben Zyklus zweimal.
      supabase.rpc("flatrate_upgrade_zyklus_wird_abgebucht", { p_subscription_id: a.id }),
      supabase
        .from("subscriptions")
        .select("id, price, courses(name), name")
        .eq("customer_id", a.customer_id)
        .eq("status", "active")
        .not("course_id", "is", null)
        .neq("id", a.id),
    ]);
    if (anrechnungRes.error) {
      console.error("Dashboard: Anrechnung", a.id, anrechnungRes.error);
    }
    if (weitereRes.error) {
      console.error("Dashboard: weitere Abos", a.id, weitereRes.error);
    }
    // Ohne Antwort bleibt es bei der alten Rechnung — die ist in der Mehrzahl
    // der Fälle richtig, und der Betreiber sieht die Aufstellung daneben.
    if (lageRes.error) {
      console.error("Dashboard: Zyklus-Lage", a.id, lageRes.error);
    }
    upgradeAnfragen.push({
      aboId: a.id,
      kundeId: a.customer_id,
      kundeName: a.profiles?.full_name || "Unbenannter Kunde",
      // PROJ-101: Der Studierendentarif hat eine Altersgrenze. Ohne diese
      // Angabe wäre der Knopf ein Versprechen, das die Datenbank still
      // einkassiert.
      kundeGeburtsdatum: a.profiles?.birthdate ?? null,
      kursName: a.courses?.name ?? null,
      bisher: a.price,
      angefragtAm: a.upgrade_requested_at as string,
      anrechnung: (anrechnungRes.data ?? []).map((z) => ({
        bezeichnung: z.bezeichnung ?? "Abo",
        betrag: Number(z.betrag),
        eingang: z.eingang,
        art: z.art === "barzahlung" ? ("barzahlung" as const) : ("lastschrift" as const),
      })),
      zyklusWirdAbgebucht: lageRes.error ? false : Boolean(lageRes.data),
      endendeAbos: (weitereRes.data ?? []).map(
        (w) => w.courses?.name ?? w.name ?? "Weiteres Abo"
      ),
    });
  }
  const flatratePreise = readStudioPricing(preisRes.data).flatrate;

  const { count: pausedCount } = await supabase
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("status", "paused");

  const cancellations = subscriptionsRes.data ?? [];

  // PROJ-110: Die Einnahmen kommen aus derselben Funktion wie der
  // Finanzüberblick — Lastschriften, Tickets, Barzahlungen und die
  // Showgruppe, gezählt am Zahlungseingang. Vorher rechnete die Kachel nur
  // mit `invoices` und zeigte damit weniger, als eingenommen wurde; die
  // Sonderbehandlung für zurückgebuchte Stornos steckt jetzt in der
  // Datenbankfunktion und nicht mehr an zwei Stellen.
  //
  // Scheitert die Abfrage, bleibt das Dashboard benutzbar, aber die Kachel
  // nennt keine Zahl: Eine zu niedrige Summe, die nicht sagt, dass sie
  // unvollständig ist, wäre schlimmer als ein Strich.
  let einnahmen: Awaited<ReturnType<typeof ladeEinnahmen>> | null = null;
  let einnahmenJeTag: Map<string, number> | null = null;
  try {
    [einnahmen, einnahmenJeTag] = await Promise.all([
      ladeEinnahmen(supabase, period.from, period.to),
      ladeEinnahmenJeTag(supabase, trendWindow.from, trendWindow.to),
    ]);
  } catch (fehler) {
    console.error("Dashboard: Einnahmen", fehler);
  }

  const cancelledCount = cancellations.filter(
    (s) => s.cancelled_at! >= period.from && s.cancelled_at! <= period.to
  ).length;

  const revenueBuckets: TrendPoint[] = buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: einnahmenJeTag ? summeImZeitraum(einnahmenJeTag, bucket.from, bucket.to) : 0,
  }));

  // PROJ-76: Anmeldungen und Kündigungen in einem Graphen — die erste Reihe ist
  // der Zugang, die zweite der Abgang. Gezählt wird über denselben Weg, damit
  // nicht zwei Zeilen zwei Wahrheiten über eine Monatsgrenze ergeben.
  const anmeldungenJeZeitraum = zaehleJeZeitraum(
    buckets,
    (anmeldungenRes.data ?? []).map((s) => s.created_at)
  );
  const kuendigungenJeZeitraum = zaehleJeZeitraum(
    buckets,
    cancellations.map((s) => s.cancelled_at)
  );
  const verlaufBuckets: TrendPoint[] = buckets.map((bucket, i) => ({
    key: bucket.key,
    label: bucket.label,
    value: anmeldungenJeZeitraum[i],
    secondValue: kuendigungenJeZeitraum[i],
  }));

  const occupancyByCourseId = new Map((occupancyRes.data ?? []).map((o) => [o.course_id, o.occupied_count]));
  const occupancyRows: OccupancyRow[] = (coursesRes.data ?? [])
    .map((course) => ({
      courseId: course.id,
      courseName: course.name,
      occupied: occupancyByCourseId.get(course.id) ?? 0,
      capacity: course.max_participants!,
    }))
    .sort((a, b) => b.occupied / b.capacity - a.occupied / a.capacity);

  const totalOccupied = occupancyRows.reduce((sum, r) => sum + r.occupied, 0);
  const totalCapacity = occupancyRows.reduce((sum, r) => sum + r.capacity, 0);
  const totalOccupancyPercent = totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

  // A customer with multiple active subscriptions still counts once.
  const activeCustomerCount = new Set((activeSubsRes.data ?? []).map((s) => s.customer_id)).size;

  // Der Wiener Kalendertag, nicht der des Servers (UTC bei Vercel).
  const today = heuteAlsDatumInWien();

  // PROJ-107 Stufe 3: Reicht der Vorlauf der eingetragenen Zyklen? Zyklen
  // traegt der Betreiber von Hand ein; fehlt der naechste, faellt das sonst
  // erst auf, wenn ihn etwas braucht — und dann greift ein Rueckfallweg, nicht
  // eine Fehlermeldung.
  //
  // Ein Lesefehler darf **nicht** als „kein Zyklus eingetragen" durchgehen:
  // Das waere die alarmierendste der drei Meldungen, und sie waere falsch.
  // Dann steht hier nichts und der Fehler im Log. Dieselbe Lehre wie auf der
  // Zyklen-Seite selbst (PROJ-107) und bei den Kuendigungen (PROJ-79).
  let zyklusVorlauf: Vorlauf | null = null;
  const letzterZyklusRes = await supabase
    .from("billing_cycles")
    .select("ends_on")
    .order("ends_on", { ascending: false })
    .limit(1);
  if (letzterZyklusRes.error) {
    console.error("Dashboard: letzter Zahlungszyklus", letzterZyklusRes.error);
  } else {
    zyklusVorlauf = vorlauf(letzterZyklusRes.data?.[0]?.ends_on ?? null, heuteInWien());
  }

  // PROJ-102: Angekündigte Preisumstellungen und die Fälle, die sich nicht
  // beurteilen lassen. Zwei schmale Abfragen — ohne sie stünde beides nirgends.
  const [umstellungenRes, ohneDatumRes] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id, customer_id, name, pending_price, pending_price_old, pending_price_date, profiles(full_name)")
      .not("pending_price_date", "is", null)
      .order("pending_price_date", { ascending: true }),
    supabase
      .from("subscriptions")
      .select("id, customer_id, name, price, profiles(full_name, birthdate)")
      .eq("status", "active")
      .eq("student_price", true),
  ]);
  if (umstellungenRes.error) {
    console.error("Dashboard: angekündigte Umstellungen", umstellungenRes.error);
  }
  if (ohneDatumRes.error) {
    console.error("Dashboard: Studierendenabos", ohneDatumRes.error);
  }

  const umstellungen: UmstellungsZeile[] = (umstellungenRes.data ?? []).map((s) => ({
    aboId: s.id,
    kundeId: s.customer_id,
    kundeName: s.profiles?.full_name || "Unbenannter Kunde",
    aboName: s.name ?? "Abo",
    alt: s.pending_price_old === null ? null : Number(s.pending_price_old),
    neu: s.pending_price === null ? null : Number(s.pending_price),
    datum: s.pending_price_date!,
  }));

  // Gefiltert wird hier und nicht in der Abfrage: PostgREST kann über eine
  // eingebettete Tabelle nicht auf „ist leer" filtern, ohne die Zeile ganz
  // wegzulassen — und genau die Zeilen sind gesucht.
  const ohneGeburtsdatum: OffeneZeile[] = (ohneDatumRes.data ?? [])
    .filter((s) => !s.profiles?.birthdate)
    .map((s) => ({
      aboId: s.id,
      kundeId: s.customer_id,
      kundeName: s.profiles?.full_name || "Unbenannter Kunde",
      aboName: s.name ?? "Abo",
      preis: s.price === null ? null : Number(s.price),
    }));
  const birthdayRows: BirthdayRow[] = (birthdatesRes.data ?? [])
    .map((p) => ({
      customerId: p.id,
      name: p.full_name || "Unbenannter Kunde",
      daysUntil: daysUntilNextBirthday(p.birthdate!, today),
      monthDay: formatNextBirthdayMonthDay(p.birthdate!, today),
    }))
    .filter((r) => r.daysUntil <= BIRTHDAY_WINDOW_DAYS)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-xl font-bold">Dashboard</h2>
        <p className="text-sm text-muted-foreground">Geschäftsüberblick über Umsatz, Auslastung und Kündigungen</p>
      </div>

      {/* PROJ-107 Stufe 3: Ganz oben, weil es die Abrechnung aller Abos
          betrifft und nur der Betreiber es beheben kann. Mit Link, denn die
          Abhilfe liegt auf einer anderen Seite. Reicht der Vorlauf, erscheint
          nichts. */}
      <VorlaufHinweis vorlauf={zyklusVorlauf} mitLink />

      {/* PROJ-75: Vor den Kennzahlen. Umsatz und Trends schaut der Betreiber
          seltener an als die Kurse, die heute laufen. */}
      {heutigeEintraege !== null && <HeutigeKurseListe eintraege={heutigeEintraege} />}

      {/* PROJ-87: Vor den Kennzahlen, weil hier etwas zu entscheiden ist —
          und weil der Kunde wartet. Ohne offene Anfrage erscheint nichts. */}
      {/* PROJ-102: Vor den Kennzahlen, aus demselben Grund wie die
          Upgrade-Anfragen — hier ist etwas zu wissen, nicht nur zu lesen. */}
      <StudentenpreisListe angekuendigt={umstellungen} ohneGeburtsdatum={ohneGeburtsdatum} />

      <UpgradeAnfragen
        anfragen={upgradeAnfragen}
        flatrateNormal={flatratePreise.normal}
        flatrateStudent={flatratePreise.student}
        heute={heuteInWien()}
      />

      <PeriodFilter from={period.from} to={period.to} isCustom={isCustom} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* PROJ-110: Die vollständige Einnahme, darunter die zwei Wege, auf
            denen das Geld kommt. Die Showgruppe steckt in der Barzahlung —
            ihre Beiträge werden von Hand vereinnahmt wie die Barzahlungen. */}
        <MetricTile
          label="Einnahmen im Zeitraum"
          value={einnahmen ? EUR.format(einnahmen.summe) : "—"}
          secondaryLabel={
            einnahmen
              ? `Lastschrift ${EUR.format(einnahmen.gruppen.lastschrift)} · Barzahlung ${EUR.format(einnahmen.gruppen.barzahlung)}`
              : "Konnte nicht geladen werden — bitte Seite neu laden"
          }
        />
        <MetricTile
          label="Auslastung (aktuell)"
          value={`${totalOccupancyPercent}%`}
          secondaryLabel={`${totalOccupied} / ${totalCapacity} Plätze belegt`}
        />
        <MetricTile
          label="Kündigungen im Zeitraum"
          value={String(cancelledCount)}
          secondaryLabel={`${pausedCount ?? 0} aktuell pausiert`}
        />
        <MetricTile label="Aktive Kunden" value={String(activeCustomerCount)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {einnahmenJeTag ? (
          <TrendChart
            title="Einnahmen-Verlauf"
            data={revenueBuckets}
            color="hsl(4 100% 59%)"
            valueLabel="Einnahmen"
            valueFormat="currency"
          />
        ) : (
          /* Kein leerer Graph: „Noch keine Daten" wäre hier eine Lüge. */
          <div className="rounded-card border border-destructive/40 bg-destructive/5 px-4 py-6 text-sm">
            <p className="font-medium">Der Einnahmen-Verlauf konnte nicht geladen werden.</p>
            <p className="mt-1 text-muted-foreground">Bitte lade die Seite neu.</p>
          </div>
        )}
        <TrendChart
          title="Anmeldungen & Kündigungen"
          data={verlaufBuckets}
          /* Die Farben sind geprüft, nicht gewählt: Das Teal der Kursstufen und
             ein dunkleres Mango bestehen die Prüfung auf Farbfehlsichtigkeit
             (ΔE 13 bei Protanopie) und auf Kontrast zur Kartenfläche. Das
             bisherige #ffb000 lag bei 1,78:1 — zu blass, um einen Balken
             verlässlich zu erkennen. */
          color="#2a9d8f"
          valueLabel="Anmeldungen"
          secondSeries={{ label: "Kündigungen", color: "#c47f00" }}
        />
      </div>

      <OccupancyList rows={occupancyRows} />

      <BirthdayList rows={birthdayRows} />
    </div>
  );
}

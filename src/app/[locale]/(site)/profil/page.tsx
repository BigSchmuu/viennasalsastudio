import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfilGruppe, ProfilAbschnitt } from "@/components/profile/profil-gruppe";
import { ProfileForm } from "@/components/auth/profile-form";
import { LogoutButton } from "@/components/auth/logout-button";
import type { MandateData } from "@/components/payments/payment-method-section";
import { MyBookingsSection, type MyBookingRow } from "@/components/booking/my-bookings-section";
import { MySubscriptionsSection, type MySubscriptionRow } from "@/components/subscription/my-subscriptions-section";
import { FlatrateCourses, type FlatrateKurs } from "@/components/subscription/flatrate-courses";
import { ladeFerien, kurszeitraum } from "@/lib/scheduling/ferien";
import { MyInvoicesSection, type MyInvoiceRow } from "@/components/invoices/my-invoices-section";
import { MyCreditSection, type MyCreditEntry } from "@/components/credits/my-credit-section";
import { readStudioPricing } from "@/lib/pricing";
import { istVollstaendigAufgehoben, summiereAufhebungen } from "@/lib/invoices";
import { MyWaitlistSection, type MyWaitlistRow } from "@/components/waitlist/my-waitlist-section";
import type { NotificationPreferenceRow } from "@/components/notifications/notification-settings-section";
import type { MyTicketRow } from "@/components/tickets/my-tickets-section";
import { createClient } from "@/lib/supabase/server";
import { upcomingOccurrences, daysUntil } from "@/lib/scheduling/dates";
import { heuteInWien } from "@/lib/constants/zeitzone";
import { amGemeinsamenZyklus } from "@/lib/subscriptions/kuendigungsfenster";
import { BOOKING_CANCELLATION_LEAD_DAYS } from "@/lib/constants/booking";
import { TICKET_CANCELLATION_LEAD_DAYS } from "@/lib/constants/events";
import type { ProfileInput } from "@/lib/validations/auth";
import { getTranslations } from "next-intl/server";
import { getViewerContext } from "@/lib/auth/viewer";
import { Anmeldesicherheit } from "@/components/profile/anmeldesicherheit";
import { EmailAendern } from "@/components/profile/email-aendern";
import { PasswortAendern } from "@/components/profile/passwort-aendern";
import { GasttaenzerAbschnitt } from "@/components/profile/gasttaenzer-abschnitt";
import { ladeGasttaenzerAnsicht } from "@/lib/gasttaenzer/laden";

// Code-split out of the main /profil bundle: each pulls in real extra weight
// (react-hook-form+zod, the QR-code generator, the push-notification hook)
// that most visits to this page don't need to download up front.
const PaymentMethodSection = dynamic(() =>
  import("@/components/payments/payment-method-section").then((mod) => mod.PaymentMethodSection)
);
const MyTicketsSection = dynamic(() =>
  import("@/components/tickets/my-tickets-section").then((mod) => mod.MyTicketsSection)
);
const NotificationSettingsSection = dynamic(() =>
  import("@/components/notifications/notification-settings-section").then(
    (mod) => mod.NotificationSettingsSection
  )
);

export default async function ProfilePage() {
  const supabase = await createClient();
  // Der Rahmen hat das schon ermittelt — getViewerContext() gibt innerhalb
  // einer Anfrage dieselbe Antwort zurück, ohne erneut zu fragen.
  const { user, isAdmin } = await getViewerContext();

  if (!user) {
    redirect("/login?redirect=/profil");
  }

  const [
    { data: profile },
    { data: mandateRow },
    { data: bookingRows },
    { data: subscriptionRows },
    { data: courseRows },
    { data: kursplatzRows },
    { data: invoiceRows },
    { data: waitlistRows },
    { data: notificationPreferenceRows },
    { data: ticketRows },
    { data: pricingRow },
    { data: creditRows },
  ] = await Promise.all([
    supabase.from("profiles").select("full_name, first_name, last_name, phone, birthdate, gender, referral_code").eq("id", user.id).single(),
    supabase
      .from("sepa_mandates")
      .select("id, iban, account_holder_name, consented_at")
      .eq("customer_id", user.id)
      .is("revoked_at", null)
      .maybeSingle(),
    supabase
      .from("course_bookings")
      .select(
        "id, type, status, chosen_date, desired_plan, price, dance_role, subscription_id, subscriptions(status), courses(name, runs_from, runs_until, course_schedule(weekday, course_schedule_pauses(pause_date)))"
      )
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("subscriptions")
      .select(
        // PROJ-111: Der Rabattmerker — der Kunde soll den Preis nach der ersten
        // Abbuchung nachlesen koennen, ohne zu fragen.
        "id, name, price, status, pending_status, pending_effective_date, pending_price, pending_price_old, pending_price_date, intro_price, intro_regular_price, upgrade_requested_at, course_id, dance_style_id, dance_styles(name), courses(name, runs_until)"
      )
      .eq("customer_id", user.id)
      .order("created_at", { ascending: true }),
    supabase.from("courses").select("id, name, runs_until").order("name", { ascending: true }),
    // PROJ-50: Die Kurse der Flatrate. Offene und beendete zusammen — die
    // beendeten sind der Vorschlag nach einer Pause.
    supabase
      .from("course_memberships")
      .select(
        "course_id, dance_role, ended_on, courses(name, course_schedule(weekday, start_time))"
      )
      .eq("customer_id", user.id)
      .order("started_on", { ascending: false }),
    supabase
      .from("invoices")
      .select(
        "id, invoice_number, invoice_date, description, gross_amount, bounced_at, document_type, cancels_invoice_id"
      )
      .eq("customer_id", user.id)
      .order("invoice_date", { ascending: false }),
    supabase.rpc("list_my_waitlist"),
    supabase
      .from("notification_preferences")
      .select("event_group, channel, enabled")
      .eq("customer_id", user.id),
    supabase
      .from("tickets")
      .select(
        "id, payment_method, status, price, cancellation_lead_days, events(name, starts_at, moved_at), event_ticket_types(name), event_units(title)"
      )
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false }),
    // PROJ-44: Die beiden Belohnungsbeträge — stehen beide auf 0, ist das
    // Empfehlungsprogramm aus und der Code wird nicht angeboten.
    supabase.from("dropin_pricing").select("*").limit(1).single(),
    // PROJ-44: Guthaben-Verlauf. Der Kontostand ist die Summe daraus.
    supabase
      .from("customer_credits")
      .select("id, amount, origin, reason, created_at")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const mandate: MandateData | null = mandateRow
    ? {
        id: mandateRow.id,
        iban: mandateRow.iban,
        accountHolderName: mandateRow.account_holder_name,
        consentedAt: mandateRow.consented_at,
      }
    : null;

  // PROJ-51: einmal für alle Buchungen geladen.
  const ferien = await ladeFerien(supabase);

  const bookings: MyBookingRow[] = (bookingRows ?? []).map((b) => {
    const withinLeadTime = daysUntil(b.chosen_date) >= BOOKING_CANCELLATION_LEAD_DAYS;
    const isActive = b.status === "open" || b.status === "confirmed";
    const schedule = b.courses?.course_schedule;
    const availableDates =
      b.type !== "regular" && schedule
        ? upcomingOccurrences(schedule.weekday, {
            count: 4,
            pauseDates: schedule.course_schedule_pauses.map((p) => p.pause_date),
            zeitraum: kurszeitraum(b.courses ?? {}),
            ferien,
          })
        : [];

    return {
      id: b.id,
      courseName: b.courses?.name ?? "—",
      type: b.type,
      status: b.status,
      chosenDate: b.chosen_date,
      desiredPlan: b.desired_plan,
      price: b.price,
      // Eine noch offene Anfrage lässt sich immer zurückziehen: Die Frist
      // schützt einen zugesagten Platz, und zugesagt ist hier nichts. Vorher
      // konnte ein Kunde eine Anfrage, deren Starttermin näher als einen Tag
      // war, nicht mehr loswerden — obwohl sie niemand angenommen hatte.
      canCancel: isActive && (b.status === "open" || withinLeadTime),
      canRebook: isActive && withinLeadTime && b.type !== "regular",
      // PROJ-8: Entscheidet, ob eine bestätigte Anfrage noch aktuell ist oder
      // in die früheren Buchungen rutscht.
      aboStatus: b.subscriptions?.status ?? null,
      availableDates,
    };
  });

  // Die Tanzrolle steht an der Buchung, die das Abo erzeugt hat. Für
  // Flatrate-Kunden steht sie am Kursplatz — die zeigt `FlatrateCourses`
  // ohnehin schon an.
  const rolleJeAbo = new Map(
    (bookingRows ?? [])
      .filter((b) => b.subscription_id && b.dance_role)
      .map((b) => [b.subscription_id as string, b.dance_role as string])
  );

  const heute = heuteInWien();
  // Früh gelesen, weil der Abo-Abschnitt den Flatrate-Preis braucht; weiter
  // unten steht dieselbe Zeile noch einmal für die übrigen Abschnitte.
  const studioPricingVorab = readStudioPricing(pricingRow);

  // PROJ-87: Ob ein Upgrade möglich ist, entscheidet die Datenbank — dieselbe
  // Funktion, die auch die Anfrage und die Bestätigung prüft. Eine zweite
  // Rechnung hier würde früher oder später anders antworten.
  //
  // Nur für aktive, kursgebundene Abos gefragt: Bei allen anderen ist die
  // Antwort ohnehin „nein", und das sind ein bis zwei Aufrufe, nicht zwanzig.
  const upgradeMoeglichkeiten = new Map<string, boolean>();
  const zyklusLage = new Map<string, boolean>();
  for (const s of subscriptionRows ?? []) {
    if (s.status !== "active" || !s.course_id) continue;
    const { data: moeglich, error: moeglichFehler } = await supabase.rpc(
      "flatrate_upgrade_moeglich",
      { p_subscription_id: s.id }
    );
    if (moeglichFehler) {
      // Kein Wurf: Ohne Antwort fehlt nur der Knopf, und die Seite bleibt
      // benutzbar. Protokolliert wird es trotzdem.
      console.error("Upgrade-Prüfung fehlgeschlagen", s.id, moeglichFehler);
      continue;
    }
    upgradeMoeglichkeiten.set(s.id, Boolean(moeglich));

    // PROJ-91: Bucht der nächste Lauf diesen Zyklus noch voll ab? Dann kommt
    // zur Flatrate nichts dazu. Ohne Antwort bleibt es bei der alten Rechnung.
    const { data: lage, error: lageFehler } = await supabase.rpc(
      "flatrate_upgrade_zyklus_wird_abgebucht",
      { p_subscription_id: s.id }
    );
    if (lageFehler) {
      console.error("Zyklus-Lage nicht lesbar", s.id, lageFehler);
    } else {
      zyklusLage.set(s.id, Boolean(lage));
    }
  }

  // PROJ-96: Bis wann kann dieses Abo gekündigt oder pausiert werden, und zu
  // welchem Datum wirkt es? Beides kommt aus derselben Funktion, die das Datum
  // beim Kündigen auch setzt — eine zweite Rechnung hier wäre eine zweite
  // Wahrheit, und das Profil soll nicht erklären, was es selbst gerechnet hat.
  //
  // Nur für aktive Abos ohne geplante Änderung gefragt: Steht schon eine
  // Kündigung an, zeigt die Karte deren Datum, und ein Stichtag daneben wäre
  // ein zweiter Termin für dieselbe Sache. Das sind ein bis drei Aufrufe.
  // PROJ-107: Gibt es fuer heute einen eingetragenen Zyklus, dann gibt es
  // **keine Frist** mehr — eine Kuendigung bis zum letzten Tag wirkt zum Ende
  // dieses Zyklus. Der Text sagt dann das Zyklusende und nicht einen Stichtag.
  //
  // BERICHTIGT am 2026-12-11: Hier stand `ladeZyklusFuer(supabase, heute)` mit
  // der Begruendung, eine Ableitung aus dem Fenster waere eine Behauptung ueber
  // SQL. Die Begruendung stimmt, die Abfrage war aber von Anfang an wirkungslos:
  // `billing_cycles` liest nur die Verwaltung, und das ist Absicht. Fuer einen
  // Kunden kam immer eine leere Antwort ohne Fehler zurueck — die Seite fiel
  // also fuer **jeden** Kunden still auf den Fristsatz zurueck, auch mit
  // eingetragenem Zyklus. Ein Hinweis, der nie erschien.
  //
  // Jetzt entscheidet `amGemeinsamenZyklus` aus der Antwort, die der Kunde
  // ohnehin bekommt. Die Ableitung steht an einer Stelle, ist geprueft und
  // deckungsgleich mit den SQL-Zweigen; die Begruendung dort fuehrt sie auf.
  //
  // ERWEITERT am 2026-12-11 (Migration 20261211170000): Das Fenster kommt jetzt
  // immer vom gemeinsamen Zyklus -- eingetragen oder, in einer Luecke, von dort
  // fortgerechnet. Beide Wege sehen in der Antwort gleich aus, und beide sollen
  // denselben Satz ergeben. Die alte Rechnung aus PROJ-96 bleibt nur noch fuer
  // den Kaltstart, wenn ueberhaupt kein Zyklus eingetragen ist.
  const kuendigungsfenster = new Map<
    string,
    { frist: string; wirksamZum: string; fristAbgelaufen: boolean; zyklusschluss: string | null }
  >();
  for (const s of subscriptionRows ?? []) {
    if (s.status !== "active" || s.pending_status) continue;
    const { data: fenster, error: fensterFehler } = await supabase.rpc("abo_kuendigungsfenster", {
      p_subscription_id: s.id,
    });
    if (fensterFehler || !fenster?.[0]) {
      // Kein Wurf: Ohne Antwort fehlt nur der Hinweis, die Seite bleibt
      // benutzbar und das Kündigen funktioniert weiter — das Datum setzt die
      // Datenbank ohnehin selbst. Protokolliert wird es trotzdem.
      console.error("Kündigungsfenster nicht lesbar", s.id, fensterFehler);
      continue;
    }
    kuendigungsfenster.set(s.id, {
      frist: fenster[0].frist,
      wirksamZum: fenster[0].wirksam_zum,
      fristAbgelaufen: fenster[0].frist_abgelaufen,
      // PROJ-107: Gesetzt, wenn die Antwort vom gemeinsamen Zyklus kommt.
      // `null` heisst Kaltstart — nur dort gilt die Frist aus PROJ-96 weiter.
      zyklusschluss: amGemeinsamenZyklus(fenster[0]) ? fenster[0].zyklusschluss : null,
    });
  }

  // PROJ-88: Angerechnet wird, was im laufenden Zyklus tatsächlich bezahlt
  // wurde — Einzüge ohne Rückbuchung und Barzahlungen. Aus derselben Funktion,
  // die auch die Bestätigung rechnet; zwei Rechnungen würden driften.
  let angerechnet = 0;
  if ((subscriptionRows ?? []).some((s) => s.status === "active" && s.course_id)) {
    const { data: summe, error: summeFehler } = await supabase.rpc(
      "flatrate_upgrade_angerechnet",
      { p_customer_id: user.id }
    );
    if (summeFehler) {
      console.error("Anrechnung nicht lesbar", summeFehler);
    } else {
      angerechnet = Number(summe ?? 0);
    }
  }

  // Warum der Kasten fehlt. Ohne diesen Satz sieht ein Kunde die Möglichkeit
  // nirgends und erfährt auch nicht, warum — das Kriterium stand in PROJ-87
  // und blieb unerfüllt.
  const hatFlatrateAbo = (subscriptionRows ?? []).some(
    (s) => s.status === "active" && !s.course_id
  );
  // PROJ-93: Ein Pass sperrt das Upgrade genauso wie die Flatrate — aber aus
  // einem anderen Grund, und „damit stehen dir alle Kurse offen" wäre bei ihm
  // schlicht falsch.
  const passStil = (subscriptionRows ?? []).find(
    (s) => s.status === "active" && !s.course_id && s.dance_style_id !== null
  )?.dance_styles?.name ?? null;
  const flatratePreisFehlt = studioPricingVorab.flatrate.normal === null;

  const subscriptions: MySubscriptionRow[] = (subscriptionRows ?? []).map((s) => ({
    id: s.id,
    name: s.name ?? "",
    courseId: s.course_id,
    courseName: s.courses?.name ?? null,
    // PROJ-51: Der Kurs ist ausgelaufen, das Abo läuft weiter. Ohne Hinweis
    // merkt der Kunde erst an der nächsten Abbuchung, dass er für einen Ort
    // zahlt, an dem nichts mehr stattfindet.
    //
    // Nicht bei einem gekündigten Abo: Dort wird nichts mehr abgebucht, es
    // gibt nichts umzubuchen, und der Knopf dazu fehlt ohnehin. Der Hinweis
    // wäre ein Handlungsaufruf ins Leere (QA 2026-09-11, BUG-3).
    kursBeendet:
      s.status !== "cancelled" &&
      Boolean(s.courses?.runs_until && s.courses.runs_until < heute),
    danceRole: rolleJeAbo.get(s.id) ?? null,
    price: s.price,
    // PROJ-102: Alle drei Angaben oder keine — eine halbe Ankündigung wäre
    // schlimmer als keine.
    preisUmstellung:
      s.pending_price !== null && s.pending_price_old !== null && s.pending_price_date !== null
        ? {
            alt: Number(s.pending_price_old),
            neu: Number(s.pending_price),
            datum: s.pending_price_date,
          }
        : null,
    // PROJ-111: Ein Gutschein, der nur die erste Abbuchung senkt. Ohne Datum —
    // wann die zweite Abbuchung kommt, haengt am Zyklus und am Lauf.
    introRabatt:
      s.intro_price !== null && s.intro_regular_price !== null
        ? { preis: Number(s.intro_price), regulaer: Number(s.intro_regular_price) }
        : null,
    status: s.status,
    pendingStatus: s.pending_status,
    pendingEffectiveDate: s.pending_effective_date,
    upgradeMoeglich: upgradeMoeglichkeiten.get(s.id) ?? false,
    upgradeAngefragt: s.upgrade_requested_at !== null,
    zyklusWirdAbgebucht: zyklusLage.get(s.id) ?? false,
    kuendigungsfenster: kuendigungsfenster.get(s.id) ?? null,
    // Nur für aktive Kursabos: Bei allen anderen ist die Frage gar nicht
    // gestellt, und ein Grund wäre eine Antwort auf nichts.
    upgradeGrund:
      s.status !== "active" || !s.course_id || (upgradeMoeglichkeiten.get(s.id) ?? false)
        ? null
        : hatFlatrateAbo
          ? passStil !== null
            ? "pass"
            : "flatrate"
          : s.pending_status
            ? "pending"
            : flatratePreisFehlt
              ? "preis"
              : null,
  }));

  const alleKurse = courseRows ?? [];
  const courseNameById = new Map(alleKurse.map((c) => [c.id, c.name]));
  // Umbuchen soll aus einer Sackgasse herausführen, nicht in die nächste:
  // Ein Kurs, dessen Zeitraum vorbei ist, steht nicht zur Wahl.
  const courses = alleKurse.filter((c) => !c.runs_until || c.runs_until >= heute);

  // PROJ-50: Die Kurse der Flatrate, getrennt in laufende und beendete.
  //
  // Ein beendeter Kurs erscheint nur dann als Vorschlag, wenn der Kunde nicht
  // ohnehin schon wieder drin ist — sonst stünde derselbe Kurs zweimal da.
  const hatFlatrate = (subscriptionRows ?? []).some(
    (s) => s.course_id === null && s.status === "active"
  );
  const tw = await getTranslations("weekdays");
  type KursplatzZeile = {
    course_id: string;
    dance_role: string | null;
    ended_on: string | null;
    courses: {
      name: string;
      course_schedule: { weekday: number; start_time: string | null }[] | { weekday: number; start_time: string | null } | null;
    } | null;
  };
  const kursplatzZeile = (r: KursplatzZeile): FlatrateKurs => {
    // course_schedule kommt je nach Beziehung als Objekt oder als Liste.
    const plan = Array.isArray(r.courses?.course_schedule)
      ? r.courses?.course_schedule[0]
      : r.courses?.course_schedule;
    const zeit = plan?.start_time;
    return {
      kursId: r.course_id,
      name: r.courses?.name ?? "—",
      termin: plan ? `${tw(String(plan.weekday))}${zeit ? ` · ${zeit.slice(0, 5)}` : ""}` : null,
      tanzrolle: r.dance_role,
    };
  };
  const alleKursplaetze = (kursplatzRows ?? []) as unknown as KursplatzZeile[];
  const flatrateKurse = alleKursplaetze.filter((r) => r.ended_on === null).map(kursplatzZeile);
  const laufendeIds = new Set(flatrateKurse.map((k) => k.kursId));
  const frueherFlatrateKurse = alleKursplaetze
    .filter((r) => r.ended_on !== null && !laufendeIds.has(r.course_id))
    .map(kursplatzZeile)
    // Derselbe Kurs kann mehrfach beendet worden sein; er gehört einmal in die Liste.
    .filter((k, i, alle) => alle.findIndex((x) => x.kursId === k.kursId) === i);

  const waitlistEntries: MyWaitlistRow[] = (waitlistRows ?? []).map((w) => ({
    id: w.id,
    courseId: w.course_id,
    courseName: courseNameById.get(w.course_id) ?? "—",
    desiredPlan: w.desired_plan,
    chosenDate: w.chosen_date,
    position: w.position,
  }));

  // PROJ-46: Was der Kunde sieht, steht vollständig in seinen eigenen Zeilen —
  // Stornos gehören demselben Kunden wie die Rechnung, die sie aufheben.
  const rechnungsnummerJeId = new Map(
    (invoiceRows ?? []).map((i) => [i.id, i.invoice_number] as const)
  );
  const aufgehobenJeRechnung = summiereAufhebungen(invoiceRows ?? []);

  const invoices: MyInvoiceRow[] = (invoiceRows ?? []).map((i) => ({
    id: i.id,
    invoiceNumber: i.invoice_number,
    invoiceDate: i.invoice_date,
    description: i.description,
    grossAmount: i.gross_amount,
    bounced: !!i.bounced_at,
    art:
      i.document_type === "cancellation"
        ? ("storno" as const)
        : i.document_type === "credit_note"
          ? ("gutschrift" as const)
          : ("rechnung" as const),
    bezugsnummer: i.cancels_invoice_id
      ? (rechnungsnummerJeId.get(i.cancels_invoice_id) ?? null)
      : null,
    aufgehoben:
      i.document_type === "invoice" &&
      istVollstaendigAufgehoben(Number(i.gross_amount), aufgehobenJeRechnung.get(i.id) ?? 0),
  }));

  const notificationPreferences: NotificationPreferenceRow[] = (notificationPreferenceRows ?? []).map((p) => ({
    eventGroup: p.event_group as NotificationPreferenceRow["eventGroup"],
    channel: p.channel as NotificationPreferenceRow["channel"],
    enabled: p.enabled,
  }));

  const jetzt = new Date();
  const tickets: MyTicketRow[] = (ticketRows ?? [])
    .filter((t) => t.events !== null)
    .map((t) => {
      const isActive = t.status === "reserved" || t.status === "confirmed";
      // PROJ-56: Die Frist steht am Ticket — eingefroren beim Kauf.
      const frist = t.cancellation_lead_days ?? TICKET_CANCELLATION_LEAD_DAYS;
      const withinLeadTime = daysUntil(t.events!.starts_at.slice(0, 10)) >= frist;
      // PROJ-54: Wurde der Termin verlegt, entfällt die Frist — wer für Freitag
      // gekauft hat und am Mittwoch vom Samstag erfährt, soll nicht daran
      // hängen bleiben. Grenze ist dann der Abend selbst, genau wie in
      // cancel_event_ticket.
      const verlegt = t.events!.moved_at !== null && new Date(t.events!.starts_at) > jetzt;
      return {
        id: t.id,
        eventName: t.events!.name,
        eventStartsAt: t.events!.starts_at,
        paymentMethod: t.payment_method,
        status: t.status,
        price: t.price,
        canCancel: isActive && (withinLeadTime || verlegt),
        ticketart: t.event_ticket_types?.name ?? null,
        einheit: t.event_units?.title ?? null,
        stornofristTage: t.cancellation_lead_days ?? TICKET_CANCELLATION_LEAD_DAYS,
      };
    });

  const t = await getTranslations("profile");

  const creditEntries: MyCreditEntry[] = (creditRows ?? []).map((c) => ({
    id: c.id,
    amount: Number(c.amount),
    origin: c.origin as MyCreditEntry["origin"],
    reason: c.reason,
    createdAt: c.created_at,
  }));
  const creditBalance = creditEntries.reduce((summe, e) => summe + e.amount, 0);
  const studioPricing = readStudioPricing(pricingRow);
  const tc = await getTranslations("credit");
  const tg = await getTranslations("guestDancers");

  // PROJ-60: Die Einladungen kommen bereits gefiltert an — wer eine sieht,
  // kann sie auch annehmen.
  const gasttaenzer = await ladeGasttaenzerAnsicht(user.id);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      {/* max-w-sm (384 px) stammte aus der Zeit, als hier eine einzelne
          Karte stand. Mit Tabellen fuer Rechnungen und Benachrichtigungen
          ist das zu eng; jede andere Kundenseite ist breiter. */}
      <div className="w-full max-w-2xl space-y-6">
        <Card className="rounded-card shadow-soft">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="font-heading">{t("heading")}</CardTitle>
              <CardDescription>{user.email}</CardDescription>
            </div>
            <LogoutButton />
          </CardHeader>
          <CardContent>
            {/* Die Karte ist seit der Verbreiterung 672 px breit. Eingabefelder
                fuer Name und Telefon ueber die volle Breite zu ziehen, macht
                sie nicht besser lesbar, sondern nur lang. */}
            <div className="max-w-md">
              <ProfileForm
                defaultValues={{
                  first_name: profile?.first_name ?? "",
                  last_name: profile?.last_name ?? "",
                  phone: profile?.phone ?? "",
                  birthdate: profile?.birthdate ?? "",
                  gender: (profile?.gender ?? "") as ProfileInput["gender"],
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Drei Gruppen statt einer Liste aus acht: Kurse, Zahlungen,
            Einstellungen. Die Abschnitte selbst und ihre Beschriftungen
            bleiben unveraendert — nur ihre Anordnung aendert sich. */}
        <ProfilGruppe titel={t("groupCourses")} hinweis={t("groupCoursesHint")}>
          <ProfilAbschnitt wert="abo" titel={t("sectionSubscription")} hinweis={t("sectionSubscriptionHint")}>
            <MySubscriptionsSection
              subscriptions={subscriptions}
              courses={courses}
              flatratePreis={studioPricing.flatrate.normal}
              angerechnet={angerechnet}
              passStil={passStil}
            />
            {/* PROJ-50: Die Kurse gehören zum Abo — deshalb hier und nicht in
                einem eigenen Abschnitt. */}
            {hatFlatrate && (
              <div className="mt-6 border-t pt-6">
                <FlatrateCourses kurse={flatrateKurse} frueher={frueherFlatrateKurse} />
              </div>
            )}
          </ProfilAbschnitt>
          <ProfilAbschnitt wert="buchungen" titel={t("sectionBookings")} hinweis={t("sectionBookingsHint")}>
            <MyBookingsSection bookings={bookings} />
          </ProfilAbschnitt>
          <ProfilAbschnitt wert="warteliste" titel={t("sectionWaitlist")} hinweis={t("sectionWaitlistHint")}>
            <MyWaitlistSection entries={waitlistEntries} />
          </ProfilAbschnitt>
          <ProfilAbschnitt wert="tickets" titel={t("sectionTickets")} hinweis={t("sectionTicketsHint")} letzter>
            <MyTicketsSection tickets={tickets} />
          </ProfilAbschnitt>
        </ProfilGruppe>

        <ProfilGruppe titel={t("groupPayments")} hinweis={t("groupPaymentsHint")}>
          <ProfilAbschnitt wert="zahlungsmethode" titel={t("sectionPayment")} hinweis={t("sectionPaymentHint")}>
            <PaymentMethodSection mandate={mandate} profilName={profile?.full_name ?? null} />
          </ProfilAbschnitt>
          <ProfilAbschnitt wert="guthaben" titel={tc("section")} hinweis={tc("sectionHint")}>
            <MyCreditSection
              balance={creditBalance}
              entries={creditEntries}
              referralCode={profile?.referral_code ?? null}
              rewardReferrer={studioPricing.referral.referrer}
              rewardReferee={studioPricing.referral.referee}
            />
          </ProfilAbschnitt>
          <ProfilAbschnitt wert="rechnungen" titel={t("sectionInvoices")} hinweis={t("sectionInvoicesHint")} letzter>
            <MyInvoicesSection invoices={invoices} />
          </ProfilAbschnitt>
        </ProfilGruppe>

        <ProfilGruppe titel={t("groupSettings")} hinweis={t("groupSettingsHint")}>
          <ProfilAbschnitt
            wert="benachrichtigungen"
            titel={t("sectionNotifications")}
            hinweis={t("sectionNotificationsHint")}
          >
            <NotificationSettingsSection preferences={notificationPreferences} />
          </ProfilAbschnitt>
          {/* PROJ-60: Offen für jedes Konto — ein laufendes Abo ist nicht nötig. */}
          <ProfilAbschnitt
            wert="gasttaenzer"
            titel={tg("title")}
            hinweis={tg("hint")}
          >
            <GasttaenzerAbschnitt ansicht={gasttaenzer} />
          </ProfilAbschnitt>
          {/* PROJ-113: Vor dem Passwort, weil die Adresse der Anmeldename ist —
              und weil an ihr Rechnungen und Benachrichtigungen hängen. Für jedes
              Konto, aus demselben Grund wie das Passwortformular darunter. */}
          <ProfilAbschnitt
            wert="email"
            titel={t("sectionEmail")}
            hinweis={t("sectionEmailHint")}
          >
            <EmailAendern
              adresse={user.email ?? ""}
              // `new_email` steht nur da, solange eine Bestätigung aussteht.
              angefordert={user.new_email ?? null}
            />
          </ProfilAbschnitt>
          {/* PROJ-73: Für jedes Konto. Kunden kommen so ohne den Umweg über die
              Mail aus, Verwaltungskonten überhaupt erst zu einem neuen Passwort. */}
          <ProfilAbschnitt
            wert="passwort"
            titel={t("sectionPassword")}
            hinweis={t("sectionPasswordHint")}
            letzter={!isAdmin}
          >
            <PasswortAendern />
          </ProfilAbschnitt>
          {/* PROJ-58: Nur für Verwaltungskonten — und bewusst deutsch, wie die
              ganze Verwaltung. */}
          {isAdmin ? (
            <ProfilAbschnitt
              wert="anmeldesicherheit"
              titel="Anmeldesicherheit"
              hinweis="Zweite Stufe und vertraute Geräte"
              letzter
            >
              <Anmeldesicherheit />
            </ProfilAbschnitt>
          ) : null}
        </ProfilGruppe>
      </div>
    </div>
  );
}

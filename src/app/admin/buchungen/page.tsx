import { createClient } from "@/lib/supabase/server";
import { BookingManager, type AdminBookingRow } from "@/components/admin/bookings/booking-manager";
import { heuteInWien } from "@/lib/constants/zeitzone";
import { PricingForm } from "@/components/admin/bookings/pricing-form";
import { readStudioPricing } from "@/lib/pricing";
import { bookingTypeValues, bookingStatusValues } from "@/lib/constants/booking";
import { gutscheinNochGueltig, zuRabattart } from "@/lib/gutscheine/rabattart";
import { ladeZyklen } from "@/lib/sepa/zyklus";

const SORTABLE_COLUMNS = ["customer_name", "course_name", "chosen_date"] as const;

export default async function BuchungenPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string; sort?: string; dir?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  const sortKey = SORTABLE_COLUMNS.includes(params.sort as (typeof SORTABLE_COLUMNS)[number])
    ? (params.sort as (typeof SORTABLE_COLUMNS)[number])
    : "chosen_date";
  const ascending = params.sort ? params.dir !== "desc" : false; // default: newest request first

  let query = supabase
    .from("course_bookings")
    .select(
      // PROJ-112: Wochentag, Beginn und Raum des Kurses mit derselben Abfrage —
      // zwei gleichnamige Kurse muessen hier zu unterscheiden sein, denn auf
      // dieser Zeile wird ein Abo angelegt.
      "id, customer_id, course_id, type, status, chosen_date, desired_plan, note, price, wants_student_price, terms_accepted_at, terms_version, courses(name, price, course_schedule(weekday, start_time), rooms(name)), profiles(full_name, birthdate), coupons(code, discount_type, discount_amount, discount_scope, max_redemptions, redemption_count, expires_at, active)"
    );

  // PostgREST sortiert über eine eingebettete Tabelle nur mit der Schreibweise
  // `order("tabelle(spalte)")`. Die ältere Form `{ foreignTable }` wird
  // stillschweigend ignoriert — die Liste kam unsortiert zurück, in beide
  // Richtungen gleich. Gefunden am 2026-10-05, als der erste Test tatsächlich
  // die Reihenfolge prüfte statt nur die Adresse.
  if (sortKey === "customer_name") {
    query = query.order("profiles(full_name)", { ascending });
  } else if (sortKey === "course_name") {
    query = query.order("courses(name)", { ascending });
  } else {
    query = query.order("chosen_date", { ascending });
  }

  const isValidType = (bookingTypeValues as readonly string[]).includes(params.type ?? "");
  if (isValidType) query = query.eq("type", params.type!);

  // PROJ-48: Fehlt der Statusfilter, gilt „Offen" — der schlichte Aufruf der
  // Seite zeigt damit die Arbeit, die wartet. „Alle" ist ein ausdrücklicher
  // Wert, kein Weglassen. Bei der Art ist es umgekehrt: Dort bedeutet keine
  // Auswahl „alle", weil keine Art für sich Arbeit bedeutet.
  const statusFilter =
    params.status === "alle"
      ? ""
      : (bookingStatusValues as readonly string[]).includes(params.status ?? "")
        ? params.status!
        : "open";
  if (statusFilter) query = query.eq("status", statusFilter);

  const [bookingsRes, pricingRes, gesamtRes] = await Promise.all([
    query,
    supabase.from("dropin_pricing").select("*").limit(1).single(),
    // Ohne jeden Filter — damit der Hinweis unter der Liste sagen kann, wie
    // viel gerade ausgeblendet ist.
    supabase.from("course_bookings").select("id", { count: "exact", head: true }),
  ]);

  // PROJ-15: recomputed on every page load rather than trusted from the
  // attach-time decision, so a coupon that has since expired, been exhausted
  // or deactivated stops showing as a discount hint immediately.
  // Der Wiener Kalendertag. toISOString() liefert den UTC-Tag und lag
  // nachts einen Tag daneben.
  const today = heuteInWien();

  const bookings: AdminBookingRow[] = (bookingsRes.data ?? []).map((b) => {
    const coupon = b.coupons;
    // PROJ-111 BUG-1: Dieselbe Regel wie in der Serveraktion, und zwar aus
    // derselben Funktion. Zuvor stand sie hier als Ausdruck und dort gar
    // nicht — der Dialog sagte deshalb einen Rabattmerker zu, den das
    // Bestaetigen nicht anlegte.
    const couponStillValid = coupon !== null && gutscheinNochGueltig(coupon, today);

    return {
      id: b.id,
      customerId: b.customer_id,
      customerName: b.profiles?.full_name || "Unbenannt",
      courseName: b.courses?.name ?? "—",
      // PROJ-112: Woran der Kurs zu erkennen ist.
      courseId: b.course_id,
      kursWochentag: b.courses?.course_schedule?.weekday ?? null,
      kursBeginn: b.courses?.course_schedule?.start_time ?? null,
      kursRaum: b.courses?.rooms?.name ?? null,
      type: b.type,
      status: b.status,
      chosenDate: b.chosen_date,
      desiredPlan: b.desired_plan,
      note: b.note,
      price: b.price,
      coursePrice: b.courses?.price ?? null,
      wantsStudentPrice: b.wants_student_price ?? false,
      // PROJ-101: Nur zum Anzeigen. Ob der Preis ermäßigt sein darf, hat die
      // Datenbank beim Einfügen entschieden; hier soll der Betreiber einen
      // Grenzfall sehen, bevor er bestätigt.
      kundeGeburtsdatum: b.profiles?.birthdate ?? null,
      termsAcceptedAt: b.terms_accepted_at,
      termsVersion: b.terms_version,
      coupon: couponStillValid
        ? {
            code: coupon.code,
            discountType: coupon.discount_type as "percent" | "fixed",
            discountAmount: Number(coupon.discount_amount),
            // PROJ-111: Senkt der Code dauerhaft oder nur die erste
            // Abbuchung? Davon haengt ab, was beim Bestaetigen entsteht.
            scope: zuRabattart(coupon.discount_scope),
          }
        : null,
    };
  });

  // PROJ-107: Die Zyklen einmal fuer die ganze Seite. Der Bestätigen-Dialog
  // ordnet damit den Einstiegstag ein und bietet die Wahl „laufender oder
  // nächster Zyklus“ an. Die Tabelle ist klein — eine Handvoll Zeilen je Jahr.
  const zyklen = await ladeZyklen(supabase);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-xl font-bold">Buchungen</h2>
        <p className="text-sm text-muted-foreground">Buchungsanfragen, Probestunden und Drop-ins verwalten</p>
      </div>
      <PricingForm pricing={readStudioPricing(pricingRes.data)} />
      <BookingManager
        bookings={bookings}
        zyklen={zyklen}
        initialType={isValidType ? params.type! : ""}
        initialStatus={statusFilter}
        gesamtzahl={gesamtRes.count ?? bookings.length}
        heute={heuteInWien()}
      />
    </div>
  );
}

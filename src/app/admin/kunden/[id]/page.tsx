import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CustomerProfileForm } from "@/components/admin/customers/customer-profile-form";
import { SubscriptionManager, type SubscriptionRow } from "@/components/admin/customers/subscription-manager";
import {
  FlatrateCourseManager,
  type FlatrateKursplatz,
} from "@/components/admin/customers/flatrate-course-manager";
import { CreditManager, type CreditEntry } from "@/components/admin/customers/credit-manager";
import { BarzahlungsArchiv } from "@/components/admin/customers/barzahlungs-archiv";
import { ladeArchiv, type ArchivZeile } from "@/lib/barzahlungen/laden";
import type { AdminProfileInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { heuteInWien } from "@/lib/constants/zeitzone";
import { nameWeichtAb } from "@/lib/sepa/kontoinhaber";
import { ZweiteStufeVerwaltung } from "@/components/admin/customers/zweite-stufe-verwaltung";
import { zweiteStufeEingerichtet } from "@/lib/auth/zweite-stufe-admin";
import { getViewer } from "@/lib/auth/viewer";
import {
  KUNDENLISTE,
  STANDARD_TEXT,
  kursIdAusHerkunft,
  loeseHerkunftAuf,
} from "@/lib/navigation/herkunft";

export default async function CustomerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  // PROJ-100: `von` sagt, aus welcher Seite der Klick kam. Mehrfach angegeben
  // (`?von=a&von=b`) liefert Next ein Feld — dann zaehlt das erste.
  searchParams: Promise<{ von?: string | string[] }>;
}) {
  const { id } = await params;
  const { von: vonRoh } = await searchParams;
  const von = Array.isArray(vonRoh) ? vonRoh[0] : vonRoh;
  const supabase = await createClient();

  // Ohne Rollenfilter: Eine Lehrkraft mit Abo war hier nicht erreichbar, auch
  // nicht über die Adresszeile — ihr Abo liess sich also weder ändern noch
  // kündigen, obwohl es monatlich abgebucht wird. Die Seite ist ohnehin nur
  // für Administrator:innen erreichbar; der Rollenfilter hat hier nichts
  // geschützt, sondern nur etwas versteckt.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, first_name, last_name, phone, birthdate, gender, role, referral_code, referred_by, referral_rewarded_at")
    .eq("id", id)
    .single();

  if (!profile) {
    notFound();
  }

  // PROJ-58: Nur für Verwaltungskonten nachschlagen — für alle anderen gäbe es
  // nichts zu zeigen, und der Aufruf ginge an den privilegierten Zugang.
  const [hatZweiteStufe, betrachter] = await Promise.all([
    profile.role === "admin" ? zweiteStufeEingerichtet(id) : Promise.resolve(false),
    getViewer(),
  ]);

  const [emailsRes, subscriptionsRes, mandateRes, mandateHistoryRes, coursesRes, kursplaetzeRes, creditsRes] =
    await Promise.all([
    supabase.rpc("admin_list_customer_emails"),
    supabase
      .from("subscriptions")
      .select(
        // PROJ-111: Der Rabattmerker gehoert in die Kundenakte — wer abrechnet,
        // muss sehen, dass dieser Preis nur bis zur ersten Abbuchung gilt.
        "id, name, price, status, course_id, cycle_anchor_date, pending_status, pending_effective_date, cancellation_reason, cancellation_note, intro_price, intro_regular_price, courses(runs_until)"
      )
      .eq("customer_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("sepa_mandates")
      .select(
        "id, consented_at, account_holder_name, profile_name_at_consent, consent_ip, consent_user_agent"
      )
      .eq("customer_id", id)
      .is("revoked_at", null)
      .maybeSingle(),
    supabase
      .from("sepa_mandates")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", id),
    supabase.from("courses").select("id, name").order("name", { ascending: true }),
    // PROJ-50: Die laufenden Kursplätze der Flatrate.
    supabase
      .from("course_memberships")
      .select("course_id, dance_role, courses(name)")
      .eq("customer_id", id)
      .is("ended_on", null),
    // PROJ-44: Kontostand und Verlauf. Der Stand ist die Summe des Verlaufs,
    // deshalb reicht eine Abfrage.
    supabase
      .from("customer_credits")
      .select("id, amount, origin, reason, created_at")
      .eq("customer_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const email = (emailsRes.data ?? []).find((e) => e.id === id)?.email ?? "—";

  // PROJ-7: Nutzen andere Kunden dieselbe IBAN? Bei einer Familie ist das der
  // Normalfall, bei einem Angreifer das Muster — deshalb eine Zahl, keine
  // Warnung. Über eine abgesicherte Funktion, weil die Antwort fremde Mandate
  // betrifft.
  const mitnutzer = mandateRes.data
    ? await supabase.rpc("admin_count_mandate_iban_sharers", { p_mandate_id: mandateRes.data.id })
    : null;
  if (mitnutzer?.error) {
    console.error("IBAN-Mitnutzer nicht lesbar", mitnutzer.error);
  }
  const hasActiveSubscription = (subscriptionsRes.data ?? []).some((s) => s.status === "active");
  const mandate = mandateRes.data;
  const hadMandateBefore = (mandateHistoryRes.count ?? 0) > 0;

  const defaultValues: AdminProfileInput = {
    first_name: profile.first_name ?? "",
    last_name: profile.last_name ?? "",
    phone: profile.phone ?? "",
    birthdate: profile.birthdate ?? "",
    gender: (profile.gender as AdminProfileInput["gender"]) ?? "",
  };

  const heute = heuteInWien();

  const subscriptions: SubscriptionRow[] = (subscriptionsRes.data ?? []).map((s) => ({
    id: s.id,
    name: s.name ?? "",
    price: s.price ?? 0,
    status: s.status,
    courseId: s.course_id,
    // Nicht bei einem gekündigten Abo — dort ist nichts mehr umzubuchen
    // (QA 2026-09-11, BUG-3). Dieselbe Bedingung wie in der Kundenliste.
    kursBeendet:
      s.status !== "cancelled" &&
      Boolean(s.courses?.runs_until && s.courses.runs_until < heute),
    cycleAnchorDate: s.cycle_anchor_date,
    pendingStatus: s.pending_status,
    pendingEffectiveDate: s.pending_effective_date,
    cancellationReason: s.cancellation_reason,
    cancellationNote: s.cancellation_note,
    // Beide Betraege oder keiner — die Bedingung in der Datenbank sorgt dafuer,
    // hier wird sie nur nicht unterlaufen.
    intro:
      s.intro_price !== null && s.intro_regular_price !== null
        ? { preis: Number(s.intro_price), regulaer: Number(s.intro_regular_price) }
        : null,
  }));

  const courses = coursesRes.data ?? [];

  // PROJ-50: Die Kursliste erscheint nur, wo es eine Flatrate gibt. Ein
  // kursgebundenes Abo trägt seinen Kurs selbst — dort gäbe es nichts zu tun.
  const hatFlatrate = (subscriptionsRes.data ?? []).some(
    (s) => s.course_id === null && s.status === "active"
  );
  const kursplaetze: FlatrateKursplatz[] = (
    (kursplaetzeRes.data ?? []) as unknown as {
      course_id: string;
      dance_role: string | null;
      courses: { name: string } | null;
    }[]
  ).map((k) => ({
    kursId: k.course_id,
    kursName: k.courses?.name ?? "—",
    tanzrolle: k.dance_role,
  }));

  // PROJ-44: Wer diesen Kunden geworben hat. Wurde der Werbende geloescht,
  // steht referred_by auf null und die Zuordnung ist damit weg — das Guthaben
  // des Geworbenen bleibt davon unberuehrt.
  let werber: { id: string; full_name: string | null } | null = null;
  if (profile.referred_by) {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("id", profile.referred_by)
      .maybeSingle();
    werber = data;
  }

  // PROJ-98: In welchen Zyklen stand dieser Mensch auf der Barzahler-Liste?
  // Ein Lesefehler nimmt nicht die ganze Akte mit — Profil, Abos und Mandat
  // sind davon unberührt —, bleibt aber sichtbar: `null` heißt „nicht
  // lesbar" und wird im Abschnitt gesagt, nicht verschwiegen.
  let barzahlungen: ArchivZeile[] | null = null;
  try {
    barzahlungen = await ladeArchiv(supabase, id);
  } catch (fehler) {
    console.error("Kundenakte: Barzahlungs-Archiv", id, fehler);
  }

  const creditEntries: CreditEntry[] = (creditsRes.data ?? []).map((c) => ({
    id: c.id,
    amount: Number(c.amount),
    origin: c.origin as CreditEntry["origin"],
    reason: c.reason,
    createdAt: c.created_at,
  }));
  const creditBalance = creditEntries.reduce((summe, e) => summe + e.amount, 0);

  // PROJ-100: Der Rückweg nennt die Seite, aus der der Klick kam. Kommt er aus
  // einer Anwesenheitsliste, wird der Kursname hier nachgesehen — er reist
  // absichtlich nicht in der Adresse mit, damit er nicht lügen kann. Ist der
  // Kurs nicht lesbar, bleibt der Rückweg bei der Art der Seite.
  const kursId = kursIdAusHerkunft(von);
  let kursName: string | null = null;
  if (kursId) {
    const { data: herkunftsKurs } = await supabase
      .from("courses")
      .select("name")
      .eq("id", kursId)
      .maybeSingle();
    kursName = herkunftsKurs?.name ?? null;
  }
  const herkunft = loeseHerkunftAuf(von, kursName);

  return (
    <div className="space-y-8">
      <div>
        <div className="flex flex-wrap items-baseline gap-x-4">
          <Button variant="link" className="px-0" asChild>
            <Link href={herkunft?.pfad ?? KUNDENLISTE} className="max-w-full truncate">
              {`← Zurück ${herkunft?.text ?? STANDARD_TEXT}`}
            </Link>
          </Button>
          {/* Der gewohnte Weg bleibt daneben stehen — aber nur, wenn er nicht
              dasselbe Ziel wie der Rückweg ist. Zwei Links mit gleichem Ziel
              sind für Tastatur und Screenreader nicht unterscheidbar. */}
          {herkunft && !herkunft.istKundenliste && (
            <Button variant="link" className="px-0 text-muted-foreground" asChild>
              <Link href={KUNDENLISTE}>Alle Kunden</Link>
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-heading text-xl font-bold">{profile.full_name || "Unbenannt"}</h2>
          {/* Wer hier keine Kundenrolle hat, steht trotzdem in dieser Akte —
              weil er abgerechnet wird. Das soll man sehen. */}
          {profile.role !== "customer" && (
            <Badge variant="secondary" className="font-normal">
              {profile.role === "teacher" ? "Lehrkraft" : profile.role === "admin" ? "Verwaltung" : profile.role}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{email}</p>
        <div className="mt-2">
          {mandate ? (
            <Badge variant="secondary">
              SEPA-Mandat hinterlegt seit {new Date(mandate.consented_at).toLocaleDateString("de-AT")}
            </Badge>
          ) : hadMandateBefore && hasActiveSubscription ? (
            <Badge style={{ backgroundColor: "#e63946", color: "white" }}>Mandat entfernt — Abo prüfen</Badge>
          ) : (
            <Badge variant="outline">Kein Mandat hinterlegt</Badge>
          )}
        </div>

        {/* PROJ-7: Wem eine IBAN gehört, lässt sich beim Lastschriftverfahren
            nicht prüfen. Was bleibt, sind Anhaltspunkte — nüchtern notiert,
            nicht als Verdacht: Ein abweichender Kontoname und eine geteilte
            IBAN sind bei Familien der Normalfall. */}
        {mandate && (
          <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
            {mandate.account_holder_name && (
              <div>
                <dt className="inline font-medium">Kontoinhaber: </dt>
                <dd className="inline">
                  {mandate.account_holder_name}
                  {mandate.profile_name_at_consent &&
                    nameWeichtAb(mandate.profile_name_at_consent, mandate.account_holder_name) &&
                    ` (abweichend von „${mandate.profile_name_at_consent}“, vom Kunden bestätigt)`}
                </dd>
              </div>
            )}
            {(mitnutzer?.data ?? 0) > 0 && (
              <div>
                <dt className="inline font-medium">Dieselbe IBAN: </dt>
                <dd className="inline">
                  wird von {mitnutzer!.data} weiteren {mitnutzer!.data === 1 ? "Kunden" : "Kunden"} genutzt
                </dd>
              </div>
            )}
            {mandate.consent_ip && (
              <div>
                <dt className="inline font-medium">Erteilt von: </dt>
                <dd className="inline tabular-nums">{mandate.consent_ip}</dd>
              </div>
            )}
          </dl>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="font-heading text-lg font-semibold">Profil</h3>
        <CustomerProfileForm customerId={id} defaultValues={defaultValues} />
      </div>

      {/* PROJ-58: Nur Verwaltungskonten haben eine zweite Stufe. */}
      {profile.role === "admin" && (
        <div className="space-y-3">
          <h3 className="font-heading text-lg font-semibold">Anmeldesicherheit</h3>
          <ZweiteStufeVerwaltung
            kontoId={id}
            eingerichtet={hatZweiteStufe}
            eigenesKonto={id === betrachter?.id}
          />
        </div>
      )}

      <div className="space-y-3">
        <h3 className="font-heading text-lg font-semibold">Abos</h3>
        <SubscriptionManager customerId={id} subscriptions={subscriptions} courses={courses} />
        {hatFlatrate && (
          <div className="border-t pt-4">
            <FlatrateCourseManager customerId={id} kursplaetze={kursplaetze} kurse={courses} />
          </div>
        )}
      </div>

      {/* PROJ-98: Nur, wenn er je auf einer Barzahler-Liste stand — sonst
          erscheint der Abschnitt überhaupt nicht. */}
      <BarzahlungsArchiv zeilen={barzahlungen} />

      <div className="space-y-3">
        <h3 className="font-heading text-lg font-semibold">Guthaben und Empfehlung</h3>
        <div className="rounded-md border p-4 text-sm space-y-1">
          <p>
            <span className="text-muted-foreground">Eigener Empfehlungscode: </span>
            <span className="font-mono">{profile.referral_code ?? "—"}</span>
          </p>
          <p>
            <span className="text-muted-foreground">Geworben von: </span>
            {werber ? (
              <Link href={`/admin/kunden/${werber.id}`} className="underline">
                {werber.full_name ?? "Unbenannt"}
              </Link>
            ) : (
              "—"
            )}
            {profile.referred_by && !profile.referral_rewarded_at && (
              <span className="text-muted-foreground"> — Guthaben noch offen, es entsteht nach der ersten erfolgreichen Abbuchung</span>
            )}
          </p>
        </div>
        <CreditManager customerId={id} balance={creditBalance} entries={creditEntries} />
      </div>
    </div>
  );
}

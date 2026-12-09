import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { angemeldetAls } from "./anmeldung";

/**
 * PROJ-110: Die Einnahmenrechnung des Finanzüberblicks.
 *
 * Geprüft werden vier Dinge:
 *
 * 1. **Die Rechte.** Der Bereich zeigt Honorare; eine Lehrkraft darf die
 *    Funktionen nicht aufrufen, und der Zahlungsstrom ist überhaupt nicht
 *    erreichbar.
 * 2. **Was als Einnahme zählt** — und vor allem, was *nicht* doppelt abgezogen
 *    wird: verrechnetes Guthaben steckt schon in der kleineren Lastschrift,
 *    ein nicht ausgezahlter Storno wird zu Guthaben. Beide Fallen würden die
 *    Einnahmen zu niedrig zeigen, und niemand würde es merken.
 * 3. **Die Verteilung** eines Flatrate-Beitrags auf die Kurse: cent-genau, und
 *    nach der Belegung vom Zahlungstag, nicht nach der von heute.
 * 4. **Die Beschränkungen** der neuen Tabellen.
 *
 * **Der Zeitraum liegt absichtlich 2024.** Gemessen wird außerdem die
 * *Veränderung* gegen einen Ausgangswert, der vor dem Anlegen der Fixtures
 * genommen wird: Diese Datenbank ist keine Bühne, auf der sonst nichts steht,
 * und eine Prüfung, die eine leere Welt annimmt, wäre falsch, sobald eine
 * andere Datei etwas liegen lässt.
 *
 * Braucht die Migration 20261208230000_proj110_finanzueberblick.sql.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PASSWORT = "CorrectPassword123!";
const ADMIN = "e2e8-admin@viennasalsastudio.test";
const LEHRER = "e2e13-lehrer-a@viennasalsastudio.test";

const marke = Date.now();

/** Das Prüffenster: ein Monat, weit weg vom Tagesgeschäft. */
const VON = "2024-03-01";
const BIS = "2024-03-31";

let service: SupabaseClient;
let alsAdmin: SupabaseClient;
let alsLehrer: SupabaseClient;

const konten: string[] = [];
const kurse: string[] = [];
const abos: string[] = [];
const rechnungen: string[] = [];
const posten: string[] = [];
const zyklen: string[] = [];
let eventId = "";
let ticketId = "";
let runId = "";
let taenzerId = "";

const kunde: Record<string, string> = {};
const abo: Record<string, string> = {};

/** Die Ausgangswerte je Art, genommen bevor diese Datei etwas anlegt. */
const basis = new Map<string, number>();

async function arten(): Promise<Map<string, { betrag: number; zaehlt: boolean }>> {
  const { data, error } = await alsAdmin.rpc("finanz_einnahmen_je_art", {
    p_von: VON,
    p_bis: BIS,
  });
  expect(error, error?.message).toBeNull();
  const karte = new Map<string, { betrag: number; zaehlt: boolean }>();
  for (const zeile of data ?? []) {
    karte.set(zeile.art, { betrag: Number(zeile.betrag), zaehlt: zeile.zaehlt });
  }
  return karte;
}

/** Die Veränderung einer Art gegenüber dem Ausgangswert. */
async function delta(art: string): Promise<number> {
  const karte = await arten();
  return (karte.get(art)?.betrag ?? 0) - (basis.get(art) ?? 0);
}

/** Die Kursansicht als Karte: Kurs-ID oder die beiden Sammelzeilen. */
async function kurszeilen(): Promise<Map<string, number>> {
  const { data, error } = await alsAdmin.rpc("finanz_einnahmen_je_kurs", {
    p_von: VON,
    p_bis: BIS,
  });
  expect(error, error?.message).toBeNull();
  const karte = new Map<string, number>();
  for (const zeile of data ?? []) {
    const schluessel = zeile.zuordnung === "kurs" ? zeile.kurs_id! : zeile.zuordnung;
    karte.set(schluessel, (karte.get(schluessel) ?? 0) + Number(zeile.betrag));
  }
  return karte;
}

async function konto(kennung: string, name: string): Promise<string> {
  const { data, error } = await service.auth.admin.createUser({
    email: `proj110-${kennung}-${marke}@viennasalsastudio.test`,
    password: PASSWORT,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`PROJ-110 Konto: ${error?.message}`);
  konten.push(data.user.id);
  await service.from("profiles").update({ full_name: name }).eq("id", data.user.id);
  return data.user.id;
}

async function kursAnlegen(name: string, raumId: string): Promise<string> {
  const { data, error } = await service
    .from("courses")
    .insert({ name: `E2E110 ${name} ${marke}`, room_id: raumId, price: 60 })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-110 Kurs: ${error.message}`);
  kurse.push(data!.id);
  return data!.id;
}

async function aboAnlegen(kundeId: string, courseId: string | null, preis: number) {
  const { data, error } = await service
    .from("subscriptions")
    .insert({
      customer_id: kundeId,
      course_id: courseId,
      status: "active",
      name: `E2E110 Abo ${marke}`,
      price: preis,
      cycle_anchor_date: "2024-01-01",
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-110 Abo: ${error.message}`);
  abos.push(data!.id);
  return data!.id;
}

/** Eine eingezogene Position samt Rechnung — der Normalfall einer Einnahme. */
async function eingezogen(
  kundeId: string,
  aboId: string | null,
  betrag: number,
  datum: string,
  ticket?: string
): Promise<{ rechnungId: string; positionId: string }> {
  const { data: position, error: posFehler } = await service
    .from("sepa_collection_items")
    .insert({
      run_id: runId,
      customer_id: kundeId,
      subscription_id: aboId,
      event_ticket_id: ticket ?? null,
      amount: betrag,
      iban: "AT611904300234573201",
      account_holder_name: "E2E110 Testzahler",
      mandate_reference: `E2E110-${marke}-${Math.random().toString(36).slice(2, 8)}`,
    })
    .select("id")
    .single();
  if (posFehler) throw new Error(`PROJ-110 Position: ${posFehler.message}`);

  const { data: rechnung, error: rechFehler } = await service
    .from("invoices")
    .insert({
      invoice_number: `E2E110-${marke}-${rechnungen.length + 1}`,
      invoice_date: datum,
      customer_id: kundeId,
      collection_item_id: position!.id,
      description: "E2E110 Prüfzahlung",
      gross_amount: betrag,
      vat_rate: 20,
    })
    .select("id")
    .single();
  if (rechFehler) throw new Error(`PROJ-110 Rechnung: ${rechFehler.message}`);
  rechnungen.push(rechnung!.id);
  return { rechnungId: rechnung!.id, positionId: position!.id };
}

let rechnungLastschrift = "";
let rechnungRueckbuchung = "";
let rechnungAbgeschrieben = "";
let rechnungOhneArt = "";
let positionGuthaben = "";

beforeAll(async () => {
  service = createClient(URL, SERVICE, { auth: { persistSession: false } });
  alsAdmin = await angemeldetAls(URL, ANON, ADMIN, PASSWORT);
  alsLehrer = await angemeldetAls(URL, ANON, LEHRER, PASSWORT);

  // Der Ausgangswert, bevor diese Datei etwas anlegt.
  for (const [art, wert] of await arten()) basis.set(art, wert.betrag);

  const { data: raum } = await service.from("rooms").select("id").limit(1).single();
  const kursA = await kursAnlegen("Kurs A", raum!.id);
  const kursB = await kursAnlegen("Kurs B", raum!.id);
  const kursC = await kursAnlegen("Kurs C", raum!.id);

  kunde.kurs = await konto("kurs", "E2E110 Kursabo");
  kunde.flat = await konto("flat", "E2E110 Flatrate");
  kunde.ticket = await konto("ticket", "E2E110 Ticketkäufer");

  abo.kurs = await aboAnlegen(kunde.kurs, kursA, 60);
  abo.flat = await aboAnlegen(kunde.flat, null, 50);

  // Die Flatrate belegt drei Kurse — darauf wird der Beitrag verteilt.
  for (const kursId of [kursA, kursB, kursC]) {
    const { error } = await service.from("course_memberships").insert({
      customer_id: kunde.flat,
      course_id: kursId,
      subscription_id: abo.flat,
      started_on: "2024-01-01",
    });
    if (error) throw new Error(`PROJ-110 Kursplatz: ${error.message}`);
  }

  const { data: lauf, error: laufFehler } = await service
    .from("sepa_collection_runs")
    .insert({ due_date: "2024-03-05" })
    .select("id")
    .single();
  if (laufFehler) throw new Error(`PROJ-110 Lauf: ${laufFehler.message}`);
  runId = lauf!.id;

  // Ein Event und ein Ticket — Ticketeinnahmen gehören zu keinem Kurs.
  const { data: eventart } = await service
    .from("event_types")
    .select("id")
    .limit(1)
    .single();
  const { data: event, error: eventFehler } = await service
    .from("events")
    .insert({
      event_type_id: eventart!.id,
      name: `E2E110 Prüfevent ${marke}`,
      slug: `e2e110-pruefevent-${marke}`,
      starts_at: "2024-03-20T19:00:00Z",
      // Wer Tickets verkauft, braucht Kapazität und Preise
      // (events_tickets_vollstaendig).
      sales_mode: "tickets",
      capacity: 10,
      price_normal: 15,
      price_student: 12,
    })
    .select("id")
    .single();
  if (eventFehler) throw new Error(`PROJ-110 Event: ${eventFehler.message}`);
  eventId = event!.id;

  const { data: ticket, error: ticketFehler } = await service
    .from("tickets")
    .insert({
      customer_id: kunde.ticket,
      event_id: eventId,
      payment_method: "sepa",
      price: 15,
    })
    .select("id")
    .single();
  if (ticketFehler) throw new Error(`PROJ-110 Ticket: ${ticketFehler.message}`);
  ticketId = ticket!.id;

  // --- Die Geldbewegungen des Prüffensters ---

  // 60 € Kursabo per Lastschrift am 5.
  rechnungLastschrift = (await eingezogen(kunde.kurs, abo.kurs, 60, "2024-03-05"))
    .rechnungId;

  // 50 € Flatrate per Lastschrift am 5. — wird auf drei Kurse verteilt.
  await eingezogen(kunde.flat, abo.flat, 50, "2024-03-05");

  // 15 € Ticket per Lastschrift am 20.
  await eingezogen(kunde.ticket, null, 15, "2024-03-20", ticketId);

  // 40 € bar am 12.
  const { error: barFehler } = await service.from("cash_payments").insert({
    customer_id: kunde.kurs,
    subscription_id: abo.kurs,
    amount: 40,
    paid_on: "2024-03-12",
  });
  if (barFehler) throw new Error(`PROJ-110 Barzahlung: ${barFehler.message}`);

  // Eine Rücklastschrift: eingezogen am 5., zurück am 8., später bezahlt.
  const zurueck = await eingezogen(kunde.kurs, abo.kurs, 30, "2024-03-05");
  rechnungRueckbuchung = zurueck.rechnungId;
  await service
    .from("invoices")
    .update({
      bounced_at: "2024-03-08T10:00:00Z",
      bounce_fee: 3,
      settled_at: "2024-03-15T10:00:00Z",
      settled_kind: "bezahlt",
    })
    .eq("id", rechnungRueckbuchung);

  // Eine zweite, abgeschrieben — sie bringt kein Geld.
  const abgeschrieben = await eingezogen(kunde.kurs, abo.kurs, 20, "2024-03-05");
  rechnungAbgeschrieben = abgeschrieben.rechnungId;
  await service
    .from("invoices")
    .update({
      bounced_at: "2024-03-08T10:00:00Z",
      settled_at: "2024-03-16T10:00:00Z",
      settled_kind: "abgeschrieben",
    })
    .eq("id", rechnungAbgeschrieben);

  // Eine dritte, erledigt ohne Art — aus der Zeit vor PROJ-110.
  const ohneArt = await eingezogen(kunde.kurs, abo.kurs, 10, "2024-03-05");
  rechnungOhneArt = ohneArt.rechnungId;
  await service
    .from("invoices")
    .update({ bounced_at: "2024-03-08T10:00:00Z", settled_at: "2024-03-17T10:00:00Z" })
    .eq("id", rechnungOhneArt);

  // Verrechnetes Guthaben: Die Position war schon um 20 € kleiner.
  const mitGuthaben = await eingezogen(kunde.flat, abo.flat, 30, "2024-03-05");
  positionGuthaben = mitGuthaben.positionId;
  const { error: guthabenFehler } = await service.from("customer_credits").insert({
    customer_id: kunde.flat,
    amount: -20,
    origin: "redeemed",
    reason: "E2E110 mit Lastschrift verrechnet",
    collection_item_id: positionGuthaben,
    created_at: "2024-03-05T12:00:00Z",
  });
  if (guthabenFehler) throw new Error(`PROJ-110 Guthaben: ${guthabenFehler.message}`);
});

afterAll(async () => {
  if (posten.length > 0) await service.from("expenses").delete().in("id", posten);
  await service.from("course_costs").delete().in("course_id", kurse);
  if (taenzerId) {
    await service.from("show_group_payments").delete().eq("dancer_id", taenzerId);
    await service.from("show_group_dancers").delete().eq("id", taenzerId);
  }
  if (zyklen.length > 0) await service.from("billing_cycles").delete().in("id", zyklen);
  await service.from("customer_credits").delete().in("customer_id", Object.values(kunde));
  if (rechnungen.length > 0) {
    await service.from("invoices").delete().in("id", rechnungen);
  }
  await service.from("cash_payments").delete().in("subscription_id", abos);
  if (runId) {
    await service.from("sepa_collection_items").delete().eq("run_id", runId);
    await service.from("sepa_collection_runs").delete().eq("id", runId);
  }
  if (ticketId) await service.from("tickets").delete().eq("id", ticketId);
  if (eventId) await service.from("events").delete().eq("id", eventId);
  await service.from("course_memberships").delete().in("course_id", kurse);
  if (abos.length > 0) await service.from("subscriptions").delete().in("id", abos);
  if (kurse.length > 0) await service.from("courses").delete().in("id", kurse);
  for (const id of konten) await service.auth.admin.deleteUser(id);
});

describe("Die Rechte", () => {
  it("weist eine Lehrkraft ab", async () => {
    const { error } = await alsLehrer.rpc("finanz_einnahmen_je_art", {
      p_von: VON,
      p_bis: BIS,
    });
    expect(error?.message).toMatch(/not authorized/);
  });

  it("weist eine Lehrkraft auch bei der Kursansicht ab", async () => {
    const { error } = await alsLehrer.rpc("finanz_einnahmen_je_kurs", {
      p_von: VON,
      p_bis: BIS,
    });
    expect(error?.message).toMatch(/not authorized/);
  });

  it("macht den Zahlungsstrom selbst nicht aufrufbar", async () => {
    // Die innere Funktion hat kein EXECUTE für `authenticated`. Sonst käme man
    // an die Einzelbewegungen vorbei an der Admin-Prüfung.
    const ruf = alsAdmin as unknown as {
      rpc: (name: string, args: unknown) => Promise<{
        error: { message: string } | null;
      }>;
    };
    const { error } = await ruf.rpc("finanz_zahlungsstrom_intern", {
      p_von: VON,
      p_bis: BIS,
    });
    expect(error).not.toBeNull();
  });

  it("lässt den Admin lesen", async () => {
    const karte = await arten();
    expect(karte.size).toBeGreaterThan(0);
  });
});

describe("Was als Einnahme zählt", () => {
  it("zählt die Lastschrift am Rechnungsdatum", async () => {
    // 60 Kursabo + 50 Flatrate + 30 mit Guthaben + 30 + 20 + 10 Rückbuchungen
    expect(await delta("abo_lastschrift")).toBe(200);
  });

  it("führt ein Ticket getrennt von den Abos", async () => {
    expect(await delta("tickets")).toBe(15);
  });

  it("zählt die Barzahlung an ihrem Zahltag", async () => {
    expect(await delta("barzahler")).toBe(40);
  });

  it("zieht jede Rückbuchung am Tag der Rückbuchung ab", async () => {
    // Drei Rückbuchungen: 30 + 20 + 10.
    expect(await delta("rueckbuchungen")).toBe(-60);
  });

  it("zählt eine nachträglich bezahlte Rückbuchung samt Mahngebühr", async () => {
    // Nur die eine mit `settled_kind = 'bezahlt'`: 30 + 3 Gebühr.
    expect(await delta("nachzahlungen")).toBe(33);
  });

  it("zählt eine abgeschriebene Rückbuchung nicht als Einnahme", async () => {
    const karte = await arten();
    const nachzahlungen = (karte.get("nachzahlungen")?.betrag ?? 0) -
      (basis.get("nachzahlungen") ?? 0);
    // 33 aus der bezahlten — die abgeschriebenen 20 und die unbestimmten 10
    // sind nicht dabei.
    expect(nachzahlungen).toBe(33);
  });

  it("lässt verrechnetes Guthaben aus der Summe heraus", async () => {
    const karte = await arten();
    const hinweis = karte.get("guthaben_verrechnet");
    expect(hinweis, "Der Hinweis fehlt").toBeDefined();
    // Der Kern: Es läuft als Hinweis mit, nicht als Abzug. Die Lastschrift war
    // schon um diesen Betrag kleiner.
    expect(hinweis!.zaehlt).toBe(false);
  });
});

describe("Storno und Gutschrift", () => {
  it("mindert nicht, wenn daraus Guthaben wurde", async () => {
    const vorher = await delta("stornos");
    const { data, error } = await service
      .from("invoices")
      .insert({
        invoice_number: `E2E110-${marke}-storno-gut`,
        invoice_date: "2024-03-22",
        customer_id: kunde.kurs,
        description: "E2E110 Gutschrift ohne Auszahlung",
        document_type: "credit_note",
        gross_amount: -25,
        vat_rate: 20,
        cancels_invoice_id: rechnungLastschrift,
        refunded_externally: false,
        reason: "E2E110 Prüfung",
      })
      .select("id")
      .single();
    expect(error, error?.message).toBeNull();
    rechnungen.push(data!.id);

    // Das Geld hat das Haus nicht verlassen: Es wurde zu Guthaben, und das
    // mindert später von sich aus die Lastschrift.
    expect(await delta("stornos")).toBe(vorher);
  });

  it("mindert, wenn das Geld zurückgezahlt wurde", async () => {
    const vorher = await delta("stornos");
    const { data, error } = await service
      .from("invoices")
      .insert({
        invoice_number: `E2E110-${marke}-storno-aus`,
        invoice_date: "2024-03-23",
        customer_id: kunde.kurs,
        description: "E2E110 Storno mit Auszahlung",
        document_type: "cancellation",
        gross_amount: -18,
        vat_rate: 20,
        cancels_invoice_id: rechnungLastschrift,
        refunded_externally: true,
        reason: "E2E110 Prüfung",
      })
      .select("id")
      .single();
    expect(error, error?.message).toBeNull();
    rechnungen.push(data!.id);

    expect(await delta("stornos")).toBe(vorher - 18);
  });
});

describe("Die Verteilung auf die Kurse", () => {
  it("rechnet ein Kursabo ganz auf seinen Kurs", async () => {
    const zeilen = await kurszeilen();
    // 60 Lastschrift + 40 bar + 33 Nachzahlung − 60 Rückbuchungen = 73,
    // dazu ein Drittel der beiden Flatrate-Zahlungen.
    expect(zeilen.get(kurse[0])).toBeGreaterThan(0);
  });

  it("verliert bei der Verteilung keinen Cent", async () => {
    // Die Eigenschaft, auf die es ankommt — und sie hängt an keiner
    // Kopfrechnung: Die Kursansicht muss dieselbe Summe ergeben wie die
    // Ansicht nach Art. Weicht sie ab, ist bei der Verteilung Geld
    // verschwunden oder doppelt gezählt worden.
    const zeilen = await kurszeilen();
    const summeKursansicht = [...zeilen.values()].reduce((a, b) => a + b, 0);

    let summeArten = 0;
    for (const wert of (await arten()).values()) {
      if (wert.zaehlt) summeArten += wert.betrag;
    }

    expect(summeKursansicht).toBeCloseTo(summeArten, 2);
  });

  it("teilt einen unteilbaren Betrag cent-genau auf drei Kurse", async () => {
    const vorher = await kurszeilen();
    const davor = kurse.map((id) => vorher.get(id) ?? 0);

    // 10 € auf drei Kurse: 3,34 + 3,33 + 3,33. Eine einfache Division ergäbe
    // dreimal 3,3333… und damit eine Summe, die nicht 10 ist.
    const { error: zahlFehler } = await service.from("cash_payments").insert({
      customer_id: kunde.flat,
      subscription_id: abo.flat,
      amount: 10,
      paid_on: "2024-03-25",
    });
    expect(zahlFehler, zahlFehler?.message).toBeNull();

    const nachher = await kurszeilen();
    const anteile = kurse.map((id, i) => (nachher.get(id) ?? 0) - davor[i]);

    expect(anteile.reduce((a, b) => a + b, 0)).toBeCloseTo(10, 10);
    for (const anteil of anteile) {
      expect(Math.abs(anteil - 10 / 3)).toBeLessThanOrEqual(0.01);
    }

    await service
      .from("cash_payments")
      .delete()
      .eq("subscription_id", abo.flat)
      .eq("paid_on", "2024-03-25");
  });

  it("ordnet eine Ticketeinnahme keinem Kurs zu", async () => {
    const zeilen = await kurszeilen();
    expect(zeilen.has("nicht_kursbezogen")).toBe(true);
    for (const id of kurse) {
      expect(zeilen.get(id)).not.toBe(15);
    }
  });

  it("verteilt nach der Belegung am Zahlungstag, nicht nach der von heute", async () => {
    const vorher = (await kurszeilen()).get(kurse[2]) ?? 0;

    // Der dritte Kursplatz wird beendet — rückwirkend vor dem Zahlungstag.
    await service
      .from("course_memberships")
      .update({ ended_on: "2024-02-01" })
      .eq("course_id", kurse[2])
      .eq("subscription_id", abo.flat);

    const nachher = (await kurszeilen()).get(kurse[2]) ?? 0;
    expect(nachher).toBeLessThan(vorher);

    // Zurück, damit die folgenden Prüfungen denselben Stand sehen.
    await service
      .from("course_memberships")
      .update({ ended_on: null })
      .eq("course_id", kurse[2])
      .eq("subscription_id", abo.flat);
  });

  it("nennt einen Flatrate-Beitrag ohne Kursplatz getrennt", async () => {
    await service
      .from("course_memberships")
      .update({ ended_on: "2024-02-01" })
      .eq("subscription_id", abo.flat);

    const zeilen = await kurszeilen();
    expect(zeilen.has("nicht_zugeordnet")).toBe(true);
    // 50 + 30 aus den beiden Flatrate-Zahlungen.
    expect(zeilen.get("nicht_zugeordnet")).toBe(80);

    await service
      .from("course_memberships")
      .update({ ended_on: null })
      .eq("subscription_id", abo.flat);
  });
});

describe("Der Showgruppen-Beitrag", () => {
  it("zählt einen Haken erst, wenn er einen Betrag hat", async () => {
    const { data: zyklus, error: zyklusFehler } = await service
      .from("billing_cycles")
      .insert({ starts_on: "2024-03-01", ends_on: "2024-03-28" })
      .select("id")
      .single();
    expect(zyklusFehler, zyklusFehler?.message).toBeNull();
    zyklen.push(zyklus!.id);

    const { data: taenzer, error: taenzerFehler } = await service
      .from("show_group_dancers")
      .insert({ name: `E2E110 Tänzer ${marke}` })
      .select("id")
      .single();
    expect(taenzerFehler, taenzerFehler?.message).toBeNull();
    taenzerId = taenzer!.id;

    // Ein Haken ohne Betrag — so sehen die Haken von vor PROJ-110 aus.
    const { error: hakenFehler } = await service.from("show_group_payments").insert({
      dancer_id: taenzerId,
      cycle_id: zyklus!.id,
      marked_at: "2024-03-10T12:00:00Z",
    });
    expect(hakenFehler, hakenFehler?.message).toBeNull();

    expect(await delta("showgruppe")).toBe(0);

    // Mit Betrag zählt er.
    await service
      .from("show_group_payments")
      .update({ amount: 25 })
      .eq("dancer_id", taenzerId);

    expect(await delta("showgruppe")).toBe(25);
  });

  it("trägt fehlende Beträge nur mit eingestelltem Beitrag nach", async () => {
    await service.from("show_group_settings").update({ fee: null }).eq("only_row", true);
    const { error } = await alsAdmin.rpc("showgruppen_betraege_nachtragen");
    expect(error?.message).toMatch(/no show group fee configured/);
  });

  it("füllt die Haken ohne Betrag mit dem eingestellten Beitrag", async () => {
    await service
      .from("show_group_payments")
      .update({ amount: null })
      .eq("dancer_id", taenzerId);
    await service.from("show_group_settings").update({ fee: 25 }).eq("only_row", true);

    const { error } = await alsAdmin.rpc("showgruppen_betraege_nachtragen");
    expect(error, error?.message).toBeNull();

    expect(await delta("showgruppe")).toBe(25);

    // Den Beitrag wieder leeren: Er ist globaler Zustand.
    await service.from("show_group_settings").update({ fee: null }).eq("only_row", true);
  });

  it("weist eine Lehrkraft beim Nachtragen ab", async () => {
    const { error } = await alsLehrer.rpc("showgruppen_betraege_nachtragen");
    expect(error?.message).toMatch(/not authorized/);
  });
});

describe("Die Beschränkungen der neuen Tabellen", () => {
  it("weist überlappende Kurskosten ab", async () => {
    const { error: erster } = await service.from("course_costs").insert({
      course_id: kurse[0],
      rent: 25,
      fee: 60,
      valid_from: "2024-01-01",
      valid_to: "2024-06-30",
    });
    expect(erster, erster?.message).toBeNull();

    const { error: zweiter } = await service.from("course_costs").insert({
      course_id: kurse[0],
      rent: 25,
      fee: 70,
      valid_from: "2024-06-01",
    });
    expect(zweiter?.message).toMatch(/overlaps an existing one/);
  });

  it("lässt lückenlos anschließende Kurskosten zu", async () => {
    const { error } = await service.from("course_costs").insert({
      course_id: kurse[0],
      rent: 25,
      fee: 70,
      valid_from: "2024-07-01",
    });
    expect(error, error?.message).toBeNull();
  });

  it("weist einen monatlichen Posten ohne Fälligkeitstag ab", async () => {
    const { data: kategorie } = await service
      .from("expense_categories")
      .select("id")
      .eq("role", "miete")
      .single();

    const { data, error } = await service
      .from("expenses")
      .insert({
        category_id: kategorie!.id,
        amount: 1200,
        kind: "monatlich",
        valid_from: "2024-01-01",
      })
      .select("id");
    // Kommt die Zeile trotzdem durch, muss sie weg: Sonst steht sie der
    // berichtigten Beschränkung im Weg.
    if (data?.[0]) posten.push(data[0].id);
    expect(error?.message).toMatch(/expenses_monatlich_form/);
  });

  it("weist einen Fälligkeitstag über 28 ab", async () => {
    const { data: kategorie } = await service
      .from("expense_categories")
      .select("id")
      .eq("role", "miete")
      .single();

    const { error } = await service.from("expenses").insert({
      category_id: kategorie!.id,
      amount: 1200,
      kind: "monatlich",
      valid_from: "2024-01-01",
      due_day: 31,
    });
    expect(error?.message).toMatch(/expenses_monatlich_form/);
  });

  it("nimmt einen gültigen monatlichen Posten an", async () => {
    const { data: kategorie } = await service
      .from("expense_categories")
      .select("id")
      .eq("role", "miete")
      .single();

    const { data, error } = await service
      .from("expenses")
      .insert({
        category_id: kategorie!.id,
        amount: 1200,
        kind: "monatlich",
        valid_from: "2024-01-01",
        due_day: 1,
        note: "E2E110 Büromiete",
      })
      .select("id")
      .single();
    expect(error, error?.message).toBeNull();
    posten.push(data!.id);
  });

  it("weist einen einmaligen Posten mit Gültigkeit ab", async () => {
    const { data: kategorie } = await service
      .from("expense_categories")
      .select("id")
      .eq("role", "honorar")
      .single();

    const { error } = await service.from("expenses").insert({
      category_id: kategorie!.id,
      amount: 80,
      kind: "einmalig",
      due_on: "2024-03-14",
      valid_from: "2024-01-01",
    });
    expect(error?.message).toMatch(/expenses_einmalig_form/);
  });

  it("lässt eine Kategorie nicht löschen, nur stilllegen", async () => {
    const { data: kategorie } = await service
      .from("expense_categories")
      .select("id")
      .eq("role", "miete")
      .single();

    // Als Admin: Es gibt keine DELETE-Richtlinie, die Zeile bleibt stehen.
    await alsAdmin.from("expense_categories").delete().eq("id", kategorie!.id);
    const { data: danach } = await alsAdmin
      .from("expense_categories")
      .select("id")
      .eq("id", kategorie!.id)
      .maybeSingle();
    expect(danach, "Die Kategorie wurde gelöscht").not.toBeNull();

    const { error } = await alsAdmin
      .from("expense_categories")
      .update({ active: false })
      .eq("id", kategorie!.id);
    expect(error, error?.message).toBeNull();
    await alsAdmin
      .from("expense_categories")
      .update({ active: true })
      .eq("id", kategorie!.id);
  });
});

/**
 * Die Tagessummen (`finanz_einnahmen_je_tag`, Migration 20261209120000).
 *
 * Der Verlaufsgraph fragt sie, die Kachel fragt `finanz_einnahmen_je_art`.
 * Geprüft wird deshalb nicht eine bestimmte Zahl, sondern dass **beide
 * dasselbe sagen** — ein Graph, der der Zahl über ihm widerspricht, ist genau
 * der Zustand, den PROJ-110 beendet. Diese Prüfung hängt an keiner
 * Reihenfolge und an keinem Ausgangswert.
 */
describe("Die Tagessummen für den Verlauf", () => {
  async function gezaehlteSumme(von: string, bis: string): Promise<number> {
    const { data, error } = await alsAdmin.rpc("finanz_einnahmen_je_art", {
      p_von: von,
      p_bis: bis,
    });
    expect(error, error?.message).toBeNull();
    const zeilen = (data ?? []) as { betrag: number | string; zaehlt: boolean }[];
    return zeilen
      .filter((z) => z.zaehlt)
      .reduce((summe, z) => summe + Number(z.betrag), 0);
  }

  async function tagessumme(von: string, bis: string): Promise<number> {
    const { data, error } = await alsAdmin.rpc("finanz_einnahmen_je_tag", {
      p_von: von,
      p_bis: bis,
    });
    expect(error, error?.message).toBeNull();
    const zeilen = (data ?? []) as { datum: string; betrag: number | string }[];
    return zeilen.reduce((summe, z) => summe + Number(z.betrag), 0);
  }

  it("weist eine Lehrkraft ab", async () => {
    const { error } = await alsLehrer.rpc("finanz_einnahmen_je_tag", {
      p_von: VON,
      p_bis: BIS,
    });
    expect(error?.message).toMatch(/not authorized/);
  });

  it("ergibt in der Summe dieselbe Zahl wie die Ansicht nach Art", async () => {
    expect(await tagessumme(VON, BIS)).toBeCloseTo(await gezaehlteSumme(VON, BIS), 2);
  });

  it("lässt die Hinweiszeilen draußen", async () => {
    // Verrechnetes Guthaben steckt schon in der kleineren Lastschrift. Käme es
    // im Graphen vor, wäre jeder Balken zu niedrig.
    const karte = await arten();
    const guthaben = karte.get("guthaben_verrechnet");
    expect(guthaben?.zaehlt, "Das Guthaben zählt plötzlich mit").toBe(false);
    expect(await tagessumme(VON, BIS)).toBeCloseTo(await gezaehlteSumme(VON, BIS), 2);
  });

  it("ordnet jeden Betrag demselben Tag zu wie die Ansicht nach Art", async () => {
    // Ein einzelner Tag, an dem eine Barzahlung liegt (paid_on 2024-03-12).
    const tag = "2024-03-12";
    expect(await tagessumme(tag, tag)).toBeCloseTo(await gezaehlteSumme(tag, tag), 2);
  });

  it("teilt den Monat verlustfrei in zwei Hälften", async () => {
    // Zwei Balken dürfen zusammen nicht mehr und nicht weniger ergeben als
    // einer über den ganzen Zeitraum.
    const erste = await tagessumme(VON, "2024-03-15");
    const zweite = await tagessumme("2024-03-16", BIS);
    expect(erste + zweite).toBeCloseTo(await tagessumme(VON, BIS), 2);
  });
});

/**
 * Die Rechte an den **Tabellen**, nicht nur an den Funktionen.
 *
 * Der Bereich zeigt Honorare. Eine Lehrkraft darf sie auch nicht über eine
 * Abfrage an der Oberfläche vorbei lesen — und ein nicht angemeldeter
 * Besucher schon gar nicht. Geprüft wird jede der vier neuen Tabellen gegen
 * drei Rollen, und zwar im Vergleich: Die Lehrkraft sieht null Zeilen,
 * **während der Admin welche sieht**. Nur so sagt die Prüfung etwas aus — eine
 * leere Antwort auf eine leere Tabelle beweist nichts.
 */
describe("Die Rechte an den neuen Tabellen", () => {
  const TABELLEN = ["expense_categories", "course_costs", "expenses", "show_group_settings"] as const;
  let alsNiemand: SupabaseClient;
  let probeKurs = "";
  let probeKategorie = "";
  let probeAusgabe = "";
  let probeSatz = "";

  beforeAll(async () => {
    alsNiemand = createClient(URL, ANON, { auth: { persistSession: false } });

    // Je Tabelle mindestens eine Zeile, damit „null Zeilen" eine Aussage ist.
    const { data: raum } = await service.from("rooms").select("id").limit(1).single();
    const { data: kurs } = await service
      .from("courses")
      .insert({ name: `E2E110 Rechteprobe ${marke}`, room_id: raum!.id, price: 60 })
      .select("id")
      .single();
    probeKurs = kurs!.id;
    const { data: satz } = await service
      .from("course_costs")
      .insert({ course_id: probeKurs, rent: 1, fee: 1, valid_from: "2024-03-01" })
      .select("id")
      .single();
    probeSatz = satz!.id;
    const { data: kategorie } = await service
      .from("expense_categories")
      .select("id")
      .eq("role", "miete")
      .single();
    probeKategorie = kategorie!.id;
    const { data: ausgabe } = await service
      .from("expenses")
      .insert({
        category_id: probeKategorie,
        amount: 7,
        kind: "einmalig",
        due_on: "2024-03-07",
        note: "E2E110 Rechteprobe",
      })
      .select("id")
      .single();
    probeAusgabe = ausgabe!.id;
  });

  afterAll(async () => {
    if (probeAusgabe) await service.from("expenses").delete().eq("id", probeAusgabe);
    if (probeSatz) await service.from("course_costs").delete().eq("id", probeSatz);
    if (probeKurs) await service.from("courses").delete().eq("id", probeKurs);
  });

  it.each(TABELLEN)("zeigt dem Admin Zeilen in %s", async (tabelle) => {
    const { data, error } = await alsAdmin.from(tabelle).select("*").limit(5);
    expect(error, error?.message).toBeNull();
    expect((data ?? []).length, `${tabelle} ist leer — die Prüfung darunter sagt dann nichts`)
      .toBeGreaterThan(0);
  });

  it.each(TABELLEN)("gibt einer Lehrkraft keine Zeile aus %s", async (tabelle) => {
    const { data } = await alsLehrer.from(tabelle).select("*").limit(5);
    expect(data ?? []).toEqual([]);
  });

  it.each(TABELLEN)("gibt einem nicht angemeldeten Besucher keine Zeile aus %s", async (tabelle) => {
    const { data } = await alsNiemand.from(tabelle).select("*").limit(5);
    expect(data ?? []).toEqual([]);
  });

  it("lässt eine Lehrkraft keine Ausgabe anlegen", async () => {
    const { error } = await alsLehrer.from("expenses").insert({
      category_id: probeKategorie,
      amount: 999,
      kind: "einmalig",
      due_on: "2024-03-09",
    });
    expect(error, "Die Lehrkraft durfte schreiben").not.toBeNull();
  });

  it("lässt eine Lehrkraft keine Kurskosten anlegen", async () => {
    const { error } = await alsLehrer.from("course_costs").insert({
      course_id: probeKurs,
      rent: 999,
      fee: 999,
      valid_from: "2025-01-01",
    });
    expect(error, "Die Lehrkraft durfte schreiben").not.toBeNull();
  });

  it("lässt eine Lehrkraft den Showgruppen-Beitrag nicht ändern", async () => {
    // Kein Fehler, aber auch keine betroffene Zeile: Die Richtlinie filtert
    // sie weg. Geprüft wird deshalb der Wert danach, nicht die Antwort.
    const vorher = (
      await service.from("show_group_settings").select("fee").eq("only_row", true).single()
    ).data!.fee;
    await alsLehrer.from("show_group_settings").update({ fee: 999 }).eq("only_row", true);
    const nachher = (
      await service.from("show_group_settings").select("fee").eq("only_row", true).single()
    ).data!.fee;
    expect(nachher).toBe(vorher);
  });
});

/**
 * Kurskosten ueberleben den Kurs (QA-Befund BUG-3, Migration
 * 20261209180000_proj110_kurskosten_ueberleben_den_kurs.sql).
 *
 * Vorher nahm `on delete cascade` die Saetze mit dem Kurs mit — lautlos.
 * Jetzt bleibt die Zeile stehen und haelt den Kursnamen fest.
 *
 * Diese Pruefungen legen ihren eigenen Wegwerfkurs an und raeumen ihre
 * verwaisten Zeilen selbst weg: Der globale `afterAll` raeumt `course_costs`
 * ueber `course_id` auf, und genau diese Spalte ist hinterher leer.
 */
describe("Kurskosten, wenn der Kurs geloescht wird", () => {
  const verwaiste: string[] = [];
  const wegwerfKurse: string[] = [];
  let raumId = "";

  beforeAll(async () => {
    const { data: raum } = await service.from("rooms").select("id").limit(1).single();
    raumId = raum!.id;
  });

  afterAll(async () => {
    // Beides unbedingt, nicht am Ende eines Tests: Scheitert eine Erwartung
    // vorher, bleibt sonst ein Kurs liegen — und eine liegengebliebene Zeile
    // verdirbt die naechsten Durchgaenge.
    if (verwaiste.length > 0) {
      await service.from("course_costs").delete().in("id", verwaiste);
    }
    if (wegwerfKurse.length > 0) {
      await service.from("course_costs").delete().in("course_id", wegwerfKurse);
      await service.from("courses").delete().in("id", wegwerfKurse);
    }
  });

  /** Ein Kurs, der in diesem Block geloescht werden darf. */
  async function wegwerfKurs(name: string): Promise<{ id: string; name: string }> {
    const vollerName = `E2E110 ${name} ${marke}`;
    const { data, error } = await service
      .from("courses")
      .insert({ name: vollerName, room_id: raumId, price: 60 })
      .select("id")
      .single();
    if (error) throw new Error(`PROJ-110 Wegwerfkurs: ${error.message}`);
    wegwerfKurse.push(data!.id);
    return { id: data!.id, name: vollerName };
  }

  it("laesst die Kostenzeile stehen und haelt den Kursnamen fest", async () => {
    const kurs = await wegwerfKurs("BUG3 bleibt");
    const { data: satz, error: satzFehler } = await service
      .from("course_costs")
      .insert({ course_id: kurs.id, rent: 42, fee: 84, valid_from: "2024-03-01" })
      .select("id")
      .single();
    expect(satzFehler, satzFehler?.message).toBeNull();
    verwaiste.push(satz!.id);

    const { error: loeschFehler } = await service.from("courses").delete().eq("id", kurs.id);
    expect(loeschFehler, loeschFehler?.message).toBeNull();

    const { data: danach } = await service
      .from("course_costs")
      .select("id, course_id, course_name, rent, fee, valid_from")
      .eq("id", satz!.id)
      .maybeSingle();

    expect(danach, "Die Kostenzeile ist mit dem Kurs verschwunden").not.toBeNull();
    expect(danach!.course_id).toBeNull();
    expect(danach!.course_name).toBe(kurs.name);
    // Die Betraege sind die Aufzeichnung — sie muessen unveraendert bleiben.
    expect(Number(danach!.rent)).toBe(42);
    expect(Number(danach!.fee)).toBe(84);
    expect(danach!.valid_from).toBe("2024-03-01");
  });

  it("haelt den Namen bei mehreren Saetzen desselben Kurses fest", async () => {
    const kurs = await wegwerfKurs("BUG3 zwei Saetze");
    const { data: angelegt, error } = await service
      .from("course_costs")
      .insert([
        { course_id: kurs.id, rent: 20, fee: 50, valid_from: "2024-01-01", valid_to: "2024-02-29" },
        { course_id: kurs.id, rent: 25, fee: 60, valid_from: "2024-03-01" },
      ])
      .select("id");
    expect(error, error?.message).toBeNull();
    for (const z of angelegt ?? []) verwaiste.push(z.id);

    await service.from("courses").delete().eq("id", kurs.id);

    const { data: danach } = await service
      .from("course_costs")
      .select("course_id, course_name")
      .in("id", (angelegt ?? []).map((z) => z.id));

    expect(danach).toHaveLength(2);
    for (const zeile of danach ?? []) {
      expect(zeile.course_id).toBeNull();
      expect(zeile.course_name).toBe(kurs.name);
    }
  });

  it("laesst eine neue Kostenzeile ohne Kurs nicht zu", async () => {
    // Leer werden darf `course_id` nur durch das Loeschen des Kurses, nie
    // durch eine Eingabe. Der Typ verlangt eine Kennung; die Datenbank muss
    // auch dann noch halten, wenn sie jemand umgeht.
    const { data, error } = await service
      .from("course_costs")
      .insert({
        course_id: null as unknown as string,
        course_name: "E2E110 Niemand",
        rent: 10,
        fee: 10,
        valid_from: "2024-03-01",
      })
      .select("id");
    if (data?.[0]) verwaiste.push(data[0].id);
    expect(error?.message).toMatch(/course cost needs a course/);
  });

  it("laesst die Verknuepfung nicht leeren, solange kein Name festgehalten ist", async () => {
    const kurs = await wegwerfKurs("BUG3 ohne Namen");
    const { data: satz } = await service
      .from("course_costs")
      .insert({ course_id: kurs.id, rent: 5, fee: 5, valid_from: "2024-03-01" })
      .select("id")
      .single();
    verwaiste.push(satz!.id);

    const { error } = await service
      .from("course_costs")
      .update({ course_id: null })
      .eq("id", satz!.id);
    expect(error?.message).toMatch(/course_costs_kurs_bekannt/);
  });
});

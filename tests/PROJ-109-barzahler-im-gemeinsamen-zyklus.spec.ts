import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

try {
  ladeTestUmgebung();
} catch {
  // Schon geladen — unkritisch.
}

/**
 * PROJ-109: Die Anwesenheitsliste trennt Barzahler und zeigt ihren Stand.
 *
 * Die ursprüngliche Beschwerde: Nach dem Zyklusabschluss enthielt die
 * Barzahler-Liste nur noch die Schuldner, in der Anwesenheitsliste standen aber
 * weiter alle. Zwanzig Namen oben, drei unten, kein Zusammenhang — die
 * Lehrkraft konnte nicht erkennen, bei wem sie kassieren muss.
 *
 * Der Beweis, den nur der Browser führen kann, ist deshalb ein optischer: Steht
 * der richtige Mensch im richtigen Block, und steht der Vermerk an seinem
 * Namen? Dazu der Weg hinaus: „Hört auf" muss bei einem **kursgebundenen** Abo
 * ohne Wahl auskommen und sagen, dass das Abo heute endet — der Kursplatz
 * *ist* dort das Abo.
 *
 * **Kein `billing_cycles`-Eintrag in dieser Datei.** Die Zyklusarithmetik ist in
 * `PROJ-109-barzahler-gemeinsame-zyklen-db.test.ts` geprüft, wo die Zeile
 * innerhalb einer Prüfung entsteht und sofort wieder verschwindet. Ein Zyklus,
 * der heute deckt, entscheidet in **jeder** anderen Testdatei still mit — am
 * 2026-11-18 kostete genau das 25 rote Prüfungen. Hier gilt deshalb der
 * Rückfall, und die Seite sagt das auch: „Für heute ist kein Zahlungszyklus
 * eingetragen."
 *
 * Braucht die Migration 20261208120000_proj109_barzahler_gemeinsame_zyklen.sql.
 */
const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const LEHRER = { email: "e2e13-lehrer-a@viennasalsastudio.test", password: "CorrectPassword123!" };
const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };

const stempel = Date.now();
const BAR = `E2E109 Bea Bar ${stempel}`;
const MANDAT = `E2E109 Lars Lastschrift ${stempel}`;

let kursId = "";
let barKundeId = "";
let barAboId = "";
let mandatKundeId = "";
let mandatAboId = "";

function wienerDatum(versatzTage = 0): string {
  const ziel = new Date(Date.now() + versatzTage * 24 * 3_600_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(ziel);
}

function wienerWochentag(): number {
  const tag = new Date(`${wienerDatum(0)}T12:00:00Z`).getUTCDay();
  return (tag + 6) % 7;
}

/**
 * Die Anwesenheitsliste — **nicht** die Barzahler-Liste darunter.
 *
 * Auf dieser Seite stehen zwei Tabellen, und beide führen dieselben Namen. Ohne
 * diese Eingrenzung trifft eine Zeilensuche beide, und die Prüfung scheitert an
 * einer Mehrdeutigkeit statt an einer Aussage.
 */
function matrix(page: Page) {
  return page.getByRole("table", { name: "Anwesenheitsliste" });
}

async function anmeldenAls(page: Page, wer: { email: string; password: string }) {
  await gehZu(page, "/login");
  // Erst hydrieren lassen — siehe docs/troubleshooting-tests.md.
  await page.waitForTimeout(1200);
  await page.getByLabel("E-Mail").fill(wer.email);
  await page.getByLabel("Passwort").fill(wer.password);
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Einloggen" }).click();
  await zweiteStufeErledigen(page, wer.email);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
}

async function anmelden(page: Page) {
  await anmeldenAls(page, LEHRER);
}

async function konto(name: string, kennung: string): Promise<string> {
  const { data, error } = await service.auth.admin.createUser({
    email: `proj109-${kennung}-${stempel}@viennasalsastudio.test`,
    password: "CorrectPassword123!",
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`PROJ-109 Konto (${kennung}): ${error?.message}`);
  await service.from("profiles").update({ full_name: name }).eq("id", data.user.id);
  return data.user.id;
}

async function aboAnlegen(kundeId: string, preis: number): Promise<string> {
  const { data, error } = await service
    .from("subscriptions")
    .insert({
      customer_id: kundeId,
      course_id: kursId,
      status: "active",
      name: "Kursabo",
      price: preis,
      cycle_anchor_date: "2026-01-07",
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-109 Abo: ${error.message}`);
  return data!.id;
}

/**
 * Der Anfangszustand, vor **jeder** Prüfung.
 *
 * Nötig, weil „Hört auf" die Fixtures beendet: Das Abo wird gekündigt und der
 * Eintrag entfernt. Ohne diesen Rückbau hinge jede Prüfung daran, welche vor
 * ihr lief — dieselbe Lehre wie bei den Zyklen, nur eine Ebene höher.
 */
async function stelleHer(mitEintrag = true) {
  await service.from("cash_payments").delete().in("subscription_id", [barAboId, mandatAboId]);
  await service.from("cash_entries").delete().in("subscription_id", [barAboId, mandatAboId]);
  // Zyklen sind globaler Zustand: Was eine Prüfung anlegt, verschwindet hier
  // wieder — auch nach einem roten Durchgang.
  await service.from("cash_cycles").delete().not("id", "is", null);
  // Beas Mandat ist eine Prüfung weit geliehen (siehe „Mandat erst später
  // erteilt") und darf keine zweite beeinflussen.
  await service.from("sepa_mandates").delete().eq("customer_id", barKundeId);
  await service
    .from("subscriptions")
    .update({
      status: "active",
      cancelled_at: null,
      pending_status: null,
      pending_effective_date: null,
    })
    .in("id", [barAboId, mandatAboId]);

  if (mitEintrag) {
    const { error } = await service.from("cash_entries").insert({
      customer_id: barKundeId,
      subscription_id: barAboId,
      amount_due: 60,
    });
    if (error) throw new Error(`PROJ-109 Eintrag: ${error.message}`);
  }
}

/** Ein Mandat für Bea — für die Prüfungen, in denen sie Lastschrift zahlt. */
async function mandatFuerBea(widerrufen: boolean) {
  const { error } = await service.from("sepa_mandates").insert({
    customer_id: barKundeId,
    mandate_reference: `E2E109-B-${stempel}-${widerrufen ? "w" : "g"}`,
    iban: "AT611904300234573201",
    account_holder_name: BAR,
    consented_at: "2026-01-07T10:00:00Z",
    revoked_at: widerrufen ? "2026-06-01" : null,
  });
  if (error) throw new Error(`PROJ-109 Beas Mandat: ${error.message}`);
}

test.beforeAll(async () => {
  const { data: raum } = await service.from("rooms").select("id").limit(1).single();
  const { data: kurs, error: kursFehler } = await service
    .from("courses")
    .insert({ name: `E2E109 Zyklus Kurs ${stempel}`, room_id: raum!.id, price: 60 })
    .select("id")
    .single();
  if (kursFehler) throw new Error(`PROJ-109 Kurs: ${kursFehler.message}`);
  kursId = kurs!.id;

  // Heute ist Kurstag — sonst hat die Matrix keine Spalte, in der abgehakt wird.
  await service.from("course_schedule").insert({
    course_id: kursId,
    weekday: wienerWochentag(),
    start_time: "08:00:00",
    end_time: "09:00:00",
  });
  const { data: lehrer } = await service
    .from("profiles")
    .select("id")
    .eq("full_name", "E2E13 Lehrer A")
    .single();
  await service.from("course_teachers").insert({ course_id: kursId, teacher_id: lehrer!.id });

  // Zwei Menschen im selben Kurs, unterschieden allein durch das Mandat.
  barKundeId = await konto(BAR, "bar");
  mandatKundeId = await konto(MANDAT, "mandat");
  barAboId = await aboAnlegen(barKundeId, 60);
  mandatAboId = await aboAnlegen(mandatKundeId, 60);

  const { error: mandatFehler } = await service.from("sepa_mandates").insert({
    customer_id: mandatKundeId,
    mandate_reference: `E2E109-M-${stempel}`,
    iban: "AT611904300234573201",
    account_holder_name: MANDAT,
    consented_at: "2026-01-07T10:00:00Z",
  });
  if (mandatFehler) throw new Error(`PROJ-109 Mandat: ${mandatFehler.message}`);
});

test.afterAll(async () => {
  const abos = [barAboId, mandatAboId].filter(Boolean);
  const kunden = [barKundeId, mandatKundeId].filter(Boolean);
  if (abos.length > 0) {
    await service.from("cash_payments").delete().in("subscription_id", abos);
    await service.from("cash_entries").delete().in("subscription_id", abos);
    await service.from("course_memberships").delete().in("subscription_id", abos);
  }
  if (kunden.length > 0) {
    await service.from("notification_queue").delete().in("customer_id", kunden);
    await service.from("sepa_mandates").delete().in("customer_id", kunden);
    await service.from("course_attendance").delete().in("customer_id", kunden);
    await service.from("subscriptions").delete().in("customer_id", kunden);
  }
  if (kursId) {
    await service.from("course_schedule").delete().eq("course_id", kursId);
    await service.from("course_teachers").delete().eq("course_id", kursId);
    await service.from("course_bookings").delete().eq("course_id", kursId);
    await service.from("waitlist_entries").delete().eq("course_id", kursId);
    await service.from("courses").delete().eq("id", kursId);
  }
  for (const id of kunden) await service.auth.admin.deleteUser(id).catch(() => {});
});

test.describe("PROJ-109: Die zwei Blöcke der Anwesenheitsliste", () => {
  test("trennt Barzahler und Lastschrift, mit Anzahl je Block", async ({ page }) => {
    await stelleHer();
    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    // Die Überschriften sind Zeilen **derselben** Tabelle — das Abhaken bleibt
    // an einer Stelle.
    await expect(matrix(page).getByRole("row", { name: /Lastschrift \(1\)/ })).toBeVisible({
      timeout: 30000,
    });
    await expect(matrix(page).getByRole("row", { name: /Barzahler \(1\)/ })).toBeVisible();

    // Wer ein Mandat hat, steht nicht bei den Barzahlern — und umgekehrt. Dass
    // beide Namen überhaupt in der Liste stehen, gehört zur Aussage: Die
    // Trennung darf niemanden verschlucken.
    const barZeile = matrix(page).getByRole("row", { name: new RegExp(BAR) });
    const mandatZeile = matrix(page).getByRole("row", { name: new RegExp(MANDAT) });
    await expect(barZeile).toBeVisible();
    await expect(mandatZeile).toBeVisible();

    // Der Vermerk steht am Barzahler und **nur** an ihm: Was jemand per
    // Lastschrift schuldet, steht hier nicht zur Debatte.
    await expect(barZeile).toContainText(/offen:\s*€\s*60,00/);
    await expect(mandatZeile).not.toContainText(/offen:/);
    await expect(mandatZeile).not.toContainText("nichts erfasst");
  });

  test("stellt ein widerrufenes Mandat zur Lastschrift, nicht zu den Barzahlern", async ({
    page,
  }) => {
    // Die Trennlinie, die PROJ-105 schon zieht: Wer je ein Mandat erteilt hat,
    // ist ein Fall für den Lastschriftlauf und die offenen Posten — auch wenn
    // das Mandat widerrufen ist. „Bar" heißt: **nie** eines erteilt.
    await stelleHer();
    await mandatFuerBea(true);

    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    // Beide bei der Lastschrift, also kein Barzahler-Block mehr.
    await expect(matrix(page).getByRole("row", { name: new RegExp(BAR) })).toBeVisible({
      timeout: 30000,
    });
    await expect(matrix(page).getByRole("row", { name: /Barzahler \(/ })).toHaveCount(0);
    // Und damit auch kein Vermerk, obwohl ein Eintrag über 60 € steht.
    await expect(matrix(page).getByRole("row", { name: new RegExp(BAR) })).not.toContainText(
      /offen:/
    );
  });

  test("zeigt bei reiner Lastschrift keine leere Barzahler-Überschrift", async ({ page }) => {
    // Beas Mandat kommt erst jetzt — der Edge Case „Mandat erst später
    // erteilt". Danach zahlt niemand im Kurs bar, und die Liste muss aussehen
    // wie vor PROJ-109: ohne Blöcke.
    await stelleHer();
    await mandatFuerBea(false);

    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    await expect(matrix(page).getByRole("row", { name: new RegExp(BAR) })).toBeVisible({
      timeout: 30000,
    });
    await expect(matrix(page).getByRole("row", { name: /Barzahler \(/ })).toHaveCount(0);
    // Keine Überschrift „Lastschrift" über allen: Eine Trennung, die nichts
    // trennt, ist nur Lärm.
    await expect(matrix(page).getByRole("row", { name: /Lastschrift \(/ })).toHaveCount(0);
    await expect(matrix(page).getByRole("row", { name: new RegExp(MANDAT) })).toBeVisible();
  });

  test("hebt hervor, wenn zwei Zyklen ohne Zahlung vergangen sind", async ({ page }) => {
    // Der Fall, um den der Betreiber gebeten hat: ansprechen, bevor daraus zwei
    // Monate werden. Er setzt eine Abschrift voraus — was im vorigen Zyklus
    // geschuldet wurde, weiß allein das Archiv.
    await stelleHer();
    const { data: zyklus, error: zyklusFehler } = await service
      .from("cash_cycles")
      .insert({ starts_on: wienerDatum(-35), ends_on: wienerDatum(-8) })
      .select("id")
      .single();
    expect(zyklusFehler, `Zyklus: ${zyklusFehler?.message}`).toBeNull();
    const { error: abschriftFehler } = await service.from("cash_cycle_entries").insert({
      cycle_id: zyklus!.id,
      customer_id: barKundeId,
      subscription_id: barAboId,
      amount_due: 60,
    });
    expect(abschriftFehler, `Abschrift: ${abschriftFehler?.message}`).toBeNull();

    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    const barZeile = matrix(page).getByRole("row", { name: new RegExp(BAR) });
    await expect(barZeile).toBeVisible({ timeout: 30000 });
    // Ein Vermerk, der beide Zyklen nennt — und nicht die Summe aus beiden.
    // Eine Zahl aus zwei Zyklen ist beim Kassieren nicht auseinanderzunehmen.
    await expect(barZeile).toContainText("offen: 2 Zyklen");
    await expect(barZeile).not.toContainText(/€\s*120/);

    // Der Zyklus geht sofort wieder weg: Er entscheidet sonst in anderen
    // Prüfdateien still mit (2026-11-18).
    await service.from("cash_cycles").delete().eq("id", zyklus!.id);
  });

  test("sagt „nichts erfasst“ statt einen Rückstand zu behaupten", async ({ page }) => {
    // Der Betreiber hat sich gegen ein Massen-Nachtragen entschieden — die
    // Liste wächst von selbst. Bis dahin hat die Mehrheit keinen Eintrag, und
    // das darf nicht wie eine Schuld aussehen.
    await stelleHer(false);
    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    const barZeile = matrix(page).getByRole("row", { name: new RegExp(BAR) });
    await expect(barZeile).toBeVisible({ timeout: 30000 });
    await expect(barZeile).toContainText("nichts erfasst");
    await expect(barZeile).not.toContainText(/offen:/);
  });

  test("nennt den fehlenden Zyklus, statt zu raten", async ({ page }) => {
    // In dieser Datenbank steht absichtlich kein Zyklus. Die Seite rechnet
    // dann nach dem Rückfall aus PROJ-98 — und sagt das, statt ein Zyklusende
    // zu erfinden (Edge Case „Zyklus ohne Zeile").
    await stelleHer();
    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    await expect(page.getByText(/kein Zahlungszyklus eingetragen/)).toBeVisible({
      timeout: 30000,
    });
    // Der Weg zur Verwaltung ist für eine Lehrkraft gesperrt — dann steht hier
    // kein Link, der ins Nichts führt.
    await expect(page.getByRole("link", { name: "Zyklen verwalten" })).toHaveCount(0);
  });

  test("hakt im Barzahler-Block genauso ab wie sonst", async ({ page }) => {
    await stelleHer();
    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    const barZeile = matrix(page).getByRole("row", { name: new RegExp(BAR) });
    await expect(barZeile).toBeVisible({ timeout: 30000 });
    await barZeile.getByRole("button", { name: /Anwesenheit für/ }).first().click();
    await page.getByRole("button", { name: "Anwesend", exact: true }).click();
    await page.waitForTimeout(2000);

    // Eine Anwesenheit, dieselbe Tabelle wie bei allen anderen — keine zweite
    // Liste und kein zweiter Vorgang.
    const { data } = await service
      .from("course_attendance")
      .select("status")
      .eq("customer_id", barKundeId)
      .eq("course_id", kursId);
    expect(data).toHaveLength(1);
    expect(data![0].status).toBe("present");
    await service.from("course_attendance").delete().eq("customer_id", barKundeId);
  });
});

test.describe("PROJ-109: „Hört auf“", () => {
  test("bietet bei einem Kursabo keine Wahl und beendet Platz, Eintrag und Abo", async ({
    page,
  }) => {
    await stelleHer();
    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    const barZeile = matrix(page).getByRole("row", { name: new RegExp(BAR) });
    await expect(barZeile).toBeVisible({ timeout: 30000 });

    // Zwei Berührungen bis zur Rückfrage: Diese Seite wird am Kursabend auf dem
    // Telefon bedient, und ein Fehlgriff verschickt sonst eine
    // Wartelisten-Zusage, die sich nicht zurücknehmen lässt.
    await barZeile.getByRole("button", { name: `Weitere Aktionen für ${BAR}` }).click();
    await page.getByRole("menuitem", { name: /Hört auf/ }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    // Die Entscheidung dieses Features: Bei einem kursgebundenen Abo ist der
    // Kursplatz das Abo. Eine Wahl „nur dieser Kurs" gibt es hier nicht, weil
    // es den Zustand nicht gibt.
    await expect(dialog).toContainText("Abo endet damit heute");
    await expect(dialog.getByRole("button", { name: "Nur diesen Kurs" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Hört ganz auf" })).toHaveCount(0);
    // Und die Folge, die der Betreiber ausdrücklich genannt haben wollte.
    await expect(dialog).toContainText(/Warteliste/);
    await expect(dialog).toContainText(/nicht zurücknehmen/);

    await dialog.getByRole("button", { name: /^Austragen/ }).click();
    await page.waitForTimeout(3000);

    // Die Zeile ist weg — das war die ursprüngliche Beschwerde.
    await expect(matrix(page).getByRole("row", { name: new RegExp(BAR) })).toHaveCount(0);
    await expect(page.getByText(/ist ausgetragen/)).toBeVisible();

    const { data: abo } = await service
      .from("subscriptions")
      .select("status")
      .eq("id", barAboId)
      .single();
    expect(abo!.status).toBe("cancelled");

    const { data: eintraege } = await service
      .from("cash_entries")
      .select("id")
      .eq("subscription_id", barAboId);
    expect(eintraege).toHaveLength(0);
  });

  test("warnt, wenn für den laufenden Zyklus schon gezahlt wurde — und sperrt nicht", async ({
    page,
  }) => {
    await stelleHer();
    const { data: eintrag } = await service
      .from("cash_entries")
      .select("id")
      .eq("subscription_id", barAboId)
      .single();
    await service.from("cash_payments").insert({
      subscription_id: barAboId,
      customer_id: barKundeId,
      entry_id: eintrag!.id,
      amount: 60,
      paid_on: wienerDatum(0),
    });

    await anmelden(page);
    await gehZu(page, `/lehrer/${kursId}`);

    const barZeile = matrix(page).getByRole("row", { name: new RegExp(BAR) });
    await expect(barZeile).toBeVisible({ timeout: 30000 });
    await expect(barZeile).toContainText("bezahlt");

    await barZeile.getByRole("button", { name: `Weitere Aktionen für ${BAR}` }).click();
    await page.getByRole("menuitem", { name: /Hört auf/ }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(/schon\s*€\s*60,00/);
    await expect(dialog).toContainText("restlichen Wochen");
    // Ein Hinweis, keine Sperre: Die Lehrkraft entscheidet.
    await expect(dialog.getByRole("button", { name: /^Austragen/ })).toBeEnabled();
  });
});

test.describe("PROJ-109: Die Verwaltung schließt nicht mehr von Hand ab", () => {
  test("nennt das Zyklusende, statt einen Abschluss anzubieten, den die Datenbank abweist", async ({
    page,
  }) => {
    // **Die einzige Prüfung dieser Datei mit einem eingetragenen Zyklus**, und
    // deshalb mit der strengsten Aufräumung: Eine Zeile, die heute deckt,
    // entscheidet in jeder anderen Prüfdatei still mit — am 2026-11-18
    // kostete genau das 25 rote Prüfungen. Sie wird im `finally` entfernt, und
    // danach wird belegt, dass keine übrig ist.
    await stelleHer();
    const { data: zyklus, error: zyklusFehler } = await service
      .from("billing_cycles")
      // 28 Tage, die kürzeste erlaubte Länge, mit heute darin.
      .insert({ starts_on: wienerDatum(-7), ends_on: wienerDatum(20) })
      .select("id, ends_on")
      .single();
    expect(zyklusFehler, `Zyklus: ${zyklusFehler?.message}`).toBeNull();

    try {
      await anmeldenAls(page, ADMIN);
      await gehZu(page, "/admin/barzahlungen");

      // Kein Enddatum zu wählen — das Abnahmekriterium. `close_cash_cycle`
      // würde den Aufruf abweisen; eine Schaltfläche, die immer scheitert,
      // lässt den Betreiber glauben, etwas sei kaputt.
      await expect(page.getByText(/Der Zyklus endet am/)).toBeVisible({ timeout: 30000 });
      await expect(page.getByRole("button", { name: "Zyklus abschließen" })).toHaveCount(0);
    } finally {
      await service.from("billing_cycles").delete().eq("id", zyklus!.id);
      const heute = wienerDatum(0);
      const { count } = await service
        .from("billing_cycles")
        .select("id", { count: "exact", head: true })
        .lte("starts_on", heute)
        .gte("ends_on", heute);
      expect(count, "Ein Zyklus deckt noch heute — er verdirbt die nächsten Prüfungen").toBe(0);
    }
  });
});

import { test, expect, type Page } from "@playwright/test";
import { gehZu } from "./navigation";
import { createClient } from "@supabase/supabase-js";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

// The Playwright runner doesn't auto-load .env.local (unlike `next dev`), but
// the fixture reset below needs SUPABASE_SERVICE_ROLE_KEY.
try {
  ladeTestUmgebung();
} catch {
  // Already loaded (e.g. CI env vars set directly) — safe to ignore.
}

const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

// PROJ-70: Die beiden Daten müssen in verschiedenen Zyklen liegen. Seit ein
// Abo nur alle vier Wochen eingezogen wird, wäre der zweite Lauf sonst leer —
// und diese Datei prüft nicht die Sperre, sondern was ein Lauf anzeigt.
const RUN_DATES = ["2026-11-01", "2026-12-15"];
const MANDATE_FIXTURE_CUSTOMERS = ["E2E7 Solo Kunde", "E2E7 Multi Kunde"];

/**
 * This suite creates debit runs for two fixed due dates and creates the very
 * mandates it later asserts on. Neither was cleaned up, so on the second run
 * the app correctly answered "a run for this date already exists" and
 * "Mandat ersetzen" — and the tests, which expected a fresh start, failed.
 * There is no staging database, so the starting state is restored here.
 */
/**
 * Auch hinterher aufräumen, nicht nur davor.
 *
 * Diese Datei gibt einen Lauf frei, und damit entstehen Rechnungen. Sie blieben
 * bisher liegen — und tauchten in PROJ-10 als zweite Zeile desselben Kunden
 * auf, sobald dort eine Prüfung die ungefilterte Liste erwischte. Wer Daten
 * erzeugt, räumt sie weg (2026-09-25).
 */
test.afterAll(async () => {
  const { data: runs } = await service.from("sepa_collection_runs").select("id").in("due_date", RUN_DATES);
  const runIds = (runs ?? []).map((r) => r.id);
  await service.from("invoices").delete().in("invoice_date", RUN_DATES);
  if (runIds.length) {
    await service.from("sepa_collection_items").delete().in("run_id", runIds);
    await service.from("sepa_collection_runs").delete().in("id", runIds);
  }
});

test.beforeAll(async () => {
  const { data: runs } = await service.from("sepa_collection_runs").select("id").in("due_date", RUN_DATES);
  const runIds = (runs ?? []).map((r) => r.id);
  if (runIds.length) {
    // Every run also writes invoices; leaving those behind let 79 of them pile
    // up for a single due date and eventually broke PROJ-10. Invoices first —
    // they reference the collection items.
    await service.from("invoices").delete().in("invoice_date", RUN_DATES);
    await service.from("sepa_collection_items").delete().in("run_id", runIds);
    await service.from("sepa_collection_runs").delete().in("id", runIds);
  }

  const { data: customers } = await service
    .from("profiles")
    .select("id, full_name")
    .in("full_name", MANDATE_FIXTURE_CUSTOMERS);
  const customerIds = (customers ?? []).map((c) => c.id);
  if (customerIds.length) {
    await service.from("sepa_mandates").delete().in("customer_id", customerIds);
  }
});

const ADMIN = { email: "e2e7-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const CUSTOMER_SOLO = { email: "e2e7-customer-solo@viennasalsastudio.test", password: "CorrectPassword123!" };
const CUSTOMER_EMPTY_ID_PATH = "/admin/kunden"; // resolved via UI, see test 2
const VALID_IBAN = "AT61 1904 3002 3457 3201";
const VALID_IBAN_2 = "DE89 3704 0044 0532 0130 00";

async function login(page: Page, { email, password }: { email: string; password: string }) {
  await gehZu(page, "/login");
  // Erst hydrieren lassen. Die Felder sind über react-hook-form gesteuert;
  // wird vor der Hydration gefüllt, setzt React den Wert zurück und das
  // Formular meldet „ist erforderlich". Auf WebKit regelmäßig — siehe
  // docs/troubleshooting-tests.md.
  await page.waitForTimeout(1200);
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(password);
  await page.waitForTimeout(1000); // let hydration settle, see PROJ-2 BUG-1
  await page.getByRole("button", { name: "Einloggen" }).click();
  await zweiteStufeErledigen(page, email);
  // Admin lands on /admin after login, every other role on /profil.
  await page.waitForURL(/\/(mein-bereich|profil|admin)$/, { timeout: 10000 });
  // Seit PROJ-45 landen Kunden auf /mein-bereich, die Pruefungen hier gelten
  // aber dem Profil. Faehrt der Test unmittelbar danach selbst woandershin,
  // ueberholt seine Navigation diese hier — auf WebKit regelmaessig. Das ist
  // kein Fehler, sondern genau das, was der Test will; darum wird die
  // Unterbrechung geschluckt statt gemeldet.
  if (page.url().endsWith("/mein-bereich")) await page.goto("/profil").catch(() => {});
}

/**
 * „Lauf erstellen" klicken — aber erst, wenn der Knopf wirklich etwas tut.
 *
 * Der Knopf ist `disabled={loading || !dueDate}`: Er wird genau dann frei, wenn
 * React den Wert des Datumsfeldes im Zustand hat. „Frei" ist damit der Beleg,
 * dass die Hydration durch ist und der Klick einen Handler findet. Vorher stand
 * hier nur ein `waitForTimeout(400)` nach dem Seitenaufruf.
 *
 * Am 2026-12-11 fielen im Vollauf drei Tests dieser Datei auf Mobile Safari aus
 * dieser einen Ursache: Der Klick ging ins Leere — kein Fehler, kein Dialog,
 * kein Lauf —, und die zwei Tests danach suchten den fehlenden Lauf vergeblich.
 * Einzeln war alles gruen. Siehe docs/troubleshooting-tests.md, „Nur im Vollauf
 * rot, einzeln gruen", Regel 5: auf Sicht warten, nicht auf Zeit.
 */
async function klickeLaufErstellen(page: Page) {
  const knopf = page.getByRole("button", { name: "Lauf erstellen" });
  await expect(knopf).toBeEnabled({ timeout: 15000 });
  await knopf.click();
}

async function openCustomerDetail(page: Page, fullName: string) {
  await page.goto(CUSTOMER_EMPTY_ID_PATH);
  await page.waitForTimeout(400);
  await page.getByRole("link", { name: fullName, exact: true }).click();
  await page.waitForTimeout(500);
}

// /profil's sections live behind a collapsed Accordion (Radix unmounts closed
// content entirely) — must expand "Zahlungsmethode" before any IBAN/mandate
// field is in the DOM.
async function openPaymentSection(page: Page) {
  await page.goto("/profil");
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Zahlungsmethode" }).click();
  await page.waitForTimeout(400);
}

test.describe("PROJ-7: SEPA-Lastschriftmandate & Sammel-Einzug", () => {
  test("Nicht eingeloggter Besucher wird von /profil zu /login umgeleitet", async ({ page }) => {
    await page.goto("/profil");
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/login/);
  });

  test("Admin sieht 'Kein Mandat hinterlegt' bei Kunde ohne Abo und ohne Mandat", async ({ page }) => {
    await login(page, ADMIN);
    await openCustomerDetail(page, "E2E7 Leer Kunde");
    await expect(page.getByText("Kein Mandat hinterlegt")).toBeVisible();
  });

  test("Admin-Lauf ohne passende Kunden zeigt Hinweis statt leerer Datei", async ({ page }) => {
    // A run pulls in *every* active subscription whose customer has a valid
    // mandate — so "no matching customers" is a statement about the entire
    // database, not about one fixture. Other suites keep adding mandates, so
    // this can only be tested by creating the condition deliberately: park
    // every live mandate for the duration of this one test and put them back
    // afterwards, come what may.
    const { data: live } = await service.from("sepa_mandates").select("id").is("revoked_at", null);
    const parked = (live ?? []).map((m) => m.id);
    if (parked.length) {
      await service.from("sepa_mandates").update({ revoked_at: new Date().toISOString() }).in("id", parked);
    }

    try {
      await login(page, ADMIN);
      await page.goto("/admin/lastschriften");
      await page.waitForTimeout(400);
      await page.locator("#due-date").fill("2026-11-01");
      await klickeLaufErstellen(page);
      await page.waitForTimeout(800);
      await expect(page.getByText("Keine Kunden für diesen Lauf gefunden")).toBeVisible();
      await expect(page).toHaveURL("/admin/lastschriften");
    } finally {
      if (parked.length) {
        await service.from("sepa_mandates").update({ revoked_at: null }).in("id", parked);
      }
    }
  });

  test("Ungültige IBAN wird beim Anlegen eines Mandats abgelehnt", async ({ page }) => {
    await login(page, CUSTOMER_SOLO);
    await openPaymentSection(page);
    await page.getByLabel("IBAN").fill("AT00 0000 0000 0000 0000");
    await page.getByLabel("Kontoinhaber").fill("E2E7 Solo Kunde");
    await page.getByLabel(/stimme dem SEPA-Lastschriftmandat/).check();
    await page.getByRole("button", { name: "Mandat speichern" }).click();
    await page.waitForTimeout(600);
    await expect(page.getByText(/Prüfziffer/)).toBeVisible();
  });

  test("Kunde legt gültiges SEPA-Mandat an; wird gespeichert und angezeigt", async ({ page }) => {
    await login(page, CUSTOMER_SOLO);
    await openPaymentSection(page);
    await page.getByLabel("IBAN").fill(VALID_IBAN);
    await page.getByLabel("Kontoinhaber").fill("E2E7 Solo Kunde");
    await page.getByLabel(/stimme dem SEPA-Lastschriftmandat/).check();
    await page.getByRole("button", { name: "Mandat speichern" }).click();
    await page.waitForTimeout(800);
    await expect(page.getByText(/AT61/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Mandat ersetzen" })).toBeVisible();
  });

  test("Admin sieht 'SEPA-Mandat hinterlegt' mit Datum, sobald ein Mandat existiert", async ({ page }) => {
    await login(page, ADMIN);
    await openCustomerDetail(page, "E2E7 Solo Kunde");
    await expect(page.getByText(/SEPA-Mandat hinterlegt seit/)).toBeVisible();
  });

  test("Kunde ersetzt bestehendes Mandat; neue IBAN erscheint, alte verschwindet", async ({ page }) => {
    await login(page, CUSTOMER_SOLO);
    await openPaymentSection(page);
    await page.getByRole("button", { name: "Mandat ersetzen" }).click();
    await page.waitForTimeout(300);
    await page.getByLabel("IBAN").fill(VALID_IBAN_2);
    await page.getByLabel("Kontoinhaber").fill("E2E7 Solo Kunde Neu");
    // PROJ-7: „E2E7 Solo Kunde Neu" weicht vom Profilnamen ab — seit
    // 2026-09-11 fragt das Formular deshalb nach. Der Fall bleibt sonst
    // derselbe; nur die Rückfrage ist neu.
    await page.getByLabel(/darf über dieses Konto verfügen/).check();
    await page.getByLabel(/stimme dem SEPA-Lastschriftmandat/).check();
    await page.getByRole("button", { name: "Mandat speichern" }).click();
    await page.waitForTimeout(800);
    await expect(page.getByText(/DE89/)).toBeVisible();
    await expect(page.getByText(/AT61/)).not.toBeVisible();
  });

  test("Kunde entfernt Mandat; Admin sieht Warnhinweis bei aktivem Abo", async ({ page }) => {
    await login(page, CUSTOMER_SOLO);
    await openPaymentSection(page);
    await page.getByRole("button", { name: "Mandat entfernen" }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Entfernen" }).click();
    await page.waitForTimeout(800);
    await expect(page.getByLabel("IBAN")).toBeVisible();

    await login(page, ADMIN);
    await openCustomerDetail(page, "E2E7 Solo Kunde");
    await expect(page.getByText("Mandat entfernt — Abo prüfen")).toBeVisible();
  });

  test("Kunde mit mehreren aktiven Abos erzeugt mehrere Positionen im selben Lauf", async ({ page }) => {
    await login(page, { email: "e2e7-customer-multi@viennasalsastudio.test", password: "CorrectPassword123!" });
    await openPaymentSection(page);
    await page.getByLabel("IBAN").fill(VALID_IBAN);
    await page.getByLabel("Kontoinhaber").fill("E2E7 Multi Kunde");
    await page.getByLabel(/stimme dem SEPA-Lastschriftmandat/).check();
    await page.getByRole("button", { name: "Mandat speichern" }).click();
    await page.waitForTimeout(800);

    await login(page, ADMIN);
    await page.goto("/admin/lastschriften");
    await page.waitForTimeout(400);
    await page.locator("#due-date").fill("2026-12-15");
    await klickeLaufErstellen(page);
    await page.waitForURL("**/admin/lastschriften/*", { timeout: 10000 });
    await page.waitForTimeout(600);

    // The point of this test is that ONE customer with TWO subscriptions
    // produces TWO line items. Asserting the run's total row count instead
    // would be asserting how many other fixture customers happen to hold a
    // mandate right now — a number every other suite can change.
    await expect(page.getByText("E2E7 Multi Abo A")).toBeVisible();
    await expect(page.getByText("E2E7 Multi Abo B")).toBeVisible();
    await expect(page.locator("tbody tr").filter({ hasText: "E2E7 Multi Kunde" })).toHaveCount(2);
  });

  test("Zweiter Lauf für dasselbe Fälligkeitsdatum warnt vor doppeltem Einzug", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin/lastschriften");
    await page.waitForTimeout(400);
    await page.locator("#due-date").fill("2026-12-15");
    await klickeLaufErstellen(page);
    await page.waitForTimeout(800);
    await expect(page.getByText(/Bereits ein Lauf für dieses Datum/)).toBeVisible();
  });

  test("Lauf-Detail zeigt Positionen mit Betrag; Rückbuchung markierbar", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin/lastschriften");
    await page.waitForTimeout(400);
    await page.getByRole("row", { name: /15\.12\.2026/ }).getByRole("link", { name: "Ansehen" }).click();
    await page.waitForTimeout(600);
    // Both of the Multi customer's subscriptions cost 30,00, so an unscoped
    // text match is ambiguous — the assertion is "the amount is shown", not
    // "it appears exactly once".
    await expect(page.getByText("30,00").first()).toBeVisible();

    // Seit PROJ-47 entsteht der Lauf als Entwurf. Eine Rücklastschrift gibt es
    // erst, wenn eingezogen wurde — die Markierung erscheint deshalb erst, wenn
    // der Bankupload bestätigt ist (seit PROJ-61 der Schritt, der den Entwurf
    // abschließt). Die Betraege stehen schon im Entwurf, darum steht die
    // Pruefung darauf oben.
    await page.getByRole("button", { name: "2. Bei der Bank hochgeladen" }).click();
    await page.getByRole("button", { name: "Ja, hochgeladen" }).click();
    await page.waitForTimeout(3000);

    await page.getByRole("button", { name: "Als rückgebucht markieren" }).first().click();
    await page.waitForTimeout(600);
    await expect(page.getByText("Rückgebucht").first()).toBeVisible();
  });
});

/**
 * PROJ-7: Wem gehört die IBAN?
 *
 * Beim Lastschriftverfahren kann der Zahlungsempfänger das nicht prüfen — das
 * Mandat *ist* die Erklärung des Zahlers. Ein Kunde kann also eine fremde IBAN
 * eintragen, und technisch merkt das niemand. Was bleibt: nachfragen, wenn der
 * Kontoname abweicht, und den Vorgang beweisbar machen.
 */
test.describe("PROJ-7: Kontoinhaber und Beweiskraft", () => {
  const KUNDE = { email: "e2e7-fremdkonto@viennasalsastudio.test", password: "CorrectPassword123!" };
  const KUNDE_NAME = "E2E7 Fremdkonto Kunde";
  let kundeId = "";

  test.beforeAll(async () => {
    const { data: alle } = await service.auth.admin.listUsers({ perPage: 400 });
    const alt = alle.users.find((u) => u.email === KUNDE.email);
    if (alt) await service.auth.admin.deleteUser(alt.id);
    const { data, error } = await service.auth.admin.createUser({
      email: KUNDE.email,
      password: KUNDE.password,
      email_confirm: true,
    });
    if (error) throw new Error(`Testkunde: ${error.message}`);
    kundeId = data.user.id;
    await service.from("profiles").update({ full_name: KUNDE_NAME }).eq("id", kundeId);
  });

  test.afterAll(async () => {
    if (!kundeId) return;
    await service.from("sepa_mandates").delete().eq("customer_id", kundeId);
    await service.auth.admin.deleteUser(kundeId);
  });

  test.beforeEach(async () => {
    await service.from("sepa_mandates").delete().eq("customer_id", kundeId);
  });

  test("Ein abweichender Kontoinhaber muss bestätigt werden", async ({ page }) => {
    await login(page, KUNDE);
    await openPaymentSection(page);
    await page.getByLabel("IBAN").fill(VALID_IBAN);
    await page.getByLabel("Kontoinhaber").fill("Erika Beispiel");
    await page.getByLabel(/stimme dem SEPA-Lastschriftmandat/).check();
    await page.waitForTimeout(400);

    // Gesperrt, solange die Rückfrage offen ist — ein Knopf, der wortlos
    // nichts tut, erklärt nichts.
    await expect(page.getByText(/Konto läuft auf einen anderen Namen/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Mandat speichern" })).toBeDisabled();

    await page.getByLabel(/darf über dieses Konto verfügen/).check();
    await page.getByRole("button", { name: "Mandat speichern" }).click();
    await page.waitForTimeout(1500);
    await expect(page.getByText(/AT61/)).toBeVisible();
  });

  test("Der eigene Name löst keine Rückfrage aus", async ({ page }) => {
    await login(page, KUNDE);
    await openPaymentSection(page);
    await page.getByLabel("IBAN").fill(VALID_IBAN);
    // Umlaut- und Reihenfolgeunterschiede sind keine Abweichung.
    await page.getByLabel("Kontoinhaber").fill("Kunde E2E7 Fremdkonto");
    await page.waitForTimeout(400);
    await expect(page.getByText(/Konto läuft auf einen anderen Namen/)).toHaveCount(0);
  });

  test("Das Mandat hält fest, von wo es erteilt wurde", async ({ page }) => {
    // Bei einer Rückbuchung „nie erteilt" ist das der Unterschied zwischen
    // „wir haben nichts" und einem belegbaren Vorgang.
    await login(page, KUNDE);
    await openPaymentSection(page);
    await page.getByLabel("IBAN").fill(VALID_IBAN);
    await page.getByLabel("Kontoinhaber").fill(KUNDE_NAME);
    await page.getByLabel(/stimme dem SEPA-Lastschriftmandat/).check();
    await page.getByRole("button", { name: "Mandat speichern" }).click();
    await page.waitForTimeout(1500);

    const { data } = await service
      .from("sepa_mandates")
      .select("consent_ip, consent_user_agent, profile_name_at_consent")
      .eq("customer_id", kundeId)
      .is("revoked_at", null)
      .single();

    expect(data?.consent_ip, "Keine Adresse festgehalten").toBeTruthy();
    expect(data?.consent_user_agent, "Keine Browserkennung festgehalten").toBeTruthy();
    // Der Profilname von damals, nicht der heutige.
    expect(data?.profile_name_at_consent).toBe(KUNDE_NAME);
  });

  test("Der Betreiber sieht den abweichenden Kontonamen am Kundenprofil", async ({ page }) => {
    await login(page, KUNDE);
    await openPaymentSection(page);
    await page.getByLabel("IBAN").fill(VALID_IBAN);
    await page.getByLabel("Kontoinhaber").fill("Erika Beispiel");
    await page.getByLabel(/darf über dieses Konto verfügen/).check();
    await page.getByLabel(/stimme dem SEPA-Lastschriftmandat/).check();
    await page.getByRole("button", { name: "Mandat speichern" }).click();
    await page.waitForTimeout(1500);

    await login(page, ADMIN);
    await page.goto(`/admin/kunden/${kundeId}`);
    await page.waitForTimeout(2000);
    await expect(page.getByText(/Kontoinhaber:/)).toBeVisible();
    await expect(page.getByText(/abweichend von/)).toBeVisible();
  });
});

import { test, expect, type Page } from "@playwright/test";
import { gehZu } from "./navigation";
import { zweiteStufeErledigen } from "./zweite-stufe";

const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const CUSTOMER = { email: "e2e8-customer@viennasalsastudio.test", password: "CorrectPassword123!" };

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
  // Auf die Umleitung warten statt auf eine feste Frist -- unter Last ist die
  // Anmeldung danach sonst noch unterwegs, und die naechste Navigation des
  // Tests bricht sie ab. Genau daran ist PROJ-27 im Volllauf gescheitert.
  await page.waitForURL(/\/(mein-bereich|profil|admin)$/, { timeout: 20000 });
}

test.describe("PROJ-17: Admin-Analytics-Dashboard", () => {
  test("AC2, AC4, AC7: Dashboard zeigt alle drei Kennzahl-Kacheln mit Beschriftung", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin");
    await page.waitForTimeout(1000);

    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    // PROJ-110 hat die Kachel umbenannt: Sie hiess „Umsatz im Zeitraum“ und zaehlte
    // Rechnungen; jetzt heisst sie „Einnahmen im Zeitraum“ und zaehlt Geldeingang.
    await expect(page.getByText("Einnahmen im Zeitraum")).toBeVisible();
    await expect(page.getByText("Auslastung (aktuell)")).toBeVisible();
    await expect(page.getByText("Kündigungen im Zeitraum")).toBeVisible();
    await expect(page.getByRole("link", { name: "Dashboard" })).toHaveClass(/bg-primary/);
  });

  test("AC3, AC9: Eigener Zeitraum mit Zahlungen zeigt Einnahmen und Trend-Chart", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin?from=2026-12-01&to=2028-01-31");
    await page.waitForTimeout(1000);

    const revenueTile = page
      .getByText("Einnahmen im Zeitraum")
      .locator("xpath=following-sibling::*")
      .first();
    await expect(revenueTile).not.toHaveText("€ 0,00");
    // Geprueft wird der Einnahmen-Graph selbst: Er hat Daten, also fehlt in
    // seinem Bereich der Leerhinweis. Vorher stand hier
    // `toHaveCount(1)` ueber die ganze Seite — das behauptete nebenbei, im
    // Zeitraum gaebe es **keine** Kuendigungen. Das war am 2026-08-18 wahr und
    // ist es nicht mehr: Die Testdatenbank ist geteilt und waechst, und eine
    // fremde Kuendigung in diesem Fenster liess den Test fallen.
    // Siehe [[no-staging-test-assumptions]].
    const verlauf = page.getByRole("region", { name: "Einnahmen-Verlauf" });
    await expect(verlauf).toBeVisible();
    await expect(verlauf.getByText("Noch keine Daten für diesen Zeitraum")).toHaveCount(0);
  });

  test("AC9: Eigener Zeitraum zeigt hinterlegte Kündigung in Kachel und Trend-Chart", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin?from=2026-08-01&to=2026-08-31");
    await page.waitForTimeout(1000);

    // At least the PROJ-9 fixture's own cancellation ("E2E9 Due Abo") must be
    // counted here — but this is a shared, ever-growing live DB, so other
    // suites' unrelated cancellations in this window can push the real count
    // above 1. Assert "counted, non-zero" rather than an exact value, see
    // [[no-staging-test-assumptions]].
    const cancelTile = page.getByText("Kündigungen im Zeitraum").locator("xpath=following-sibling::*").first();
    await expect(cancelTile).not.toHaveText("0");
    expect(Number(await cancelTile.textContent())).toBeGreaterThanOrEqual(1);
    // PROJ-76: Der Graph heißt jetzt „Anmeldungen & Kündigungen" und zeigt
    // beide Reihen. Geprüft wird die Legende: Sie erscheint nur, wenn die
    // zweite Reihe wirklich angelegt ist — und ohne sie wäre nicht
    // unterscheidbar, welcher Balken welcher ist.
    // Der benannte Bereich, nicht irgendein div um den Titel: Ein `div`-Filter
    // mit `.last()` trifft den Kartentitel, und der enthält die Legende nicht.
    const graph = page.getByRole("region", { name: "Anmeldungen & Kündigungen" });
    await expect(graph).toBeVisible();
    await expect(graph.getByText("Anmeldungen", { exact: true })).toBeVisible();
    await expect(graph.getByText("Kündigungen", { exact: true })).toBeVisible();
  });

  test("AC5: Auslastungs-Liste zeigt nur Kurse mit maximaler Teilnehmerzahl", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin");
    await page.waitForTimeout(1000);

    await expect(page.getByRole("cell", { name: "E2E12 Kurs", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "E2E12 Nachrück Kurs" })).toBeVisible();
    // Fixture course with no max_participants set must never appear here.
    await expect(page.getByRole("cell", { name: "Salsa Beginner 1" })).not.toBeVisible();
  });

  test("AC6: Auslastung bleibt bei Zeitraum-Wechsel unverändert", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin");
    await page.waitForTimeout(1000);
    const occupancyBefore = await page.getByText("Auslastung (aktuell)").locator("xpath=following-sibling::*").first().textContent();

    await page.goto("/admin?from=2026-08-01&to=2026-08-31");
    await page.waitForTimeout(1000);
    const occupancyAfter = await page.getByText("Auslastung (aktuell)").locator("xpath=following-sibling::*").first().textContent();

    expect(occupancyAfter).toBe(occupancyBefore);
  });

  test("AC10: Enddatum vor Startdatum zeigt Validierungsfehler ohne Navigation", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin");
    await page.waitForTimeout(1000);

    await page.locator("#period-from").fill("2026-08-20");
    await page.locator("#period-to").fill("2026-08-01");
    await page.getByRole("button", { name: "Anwenden" }).click();
    await page.waitForTimeout(500);

    await expect(page.getByText("Das Enddatum muss nach dem Startdatum liegen.")).toBeVisible();
    expect(page.url()).toContain("/admin");
    expect(page.url()).not.toContain("from=2026-08-20");
  });

  test("AC11: Leerer Zeitraum zeigt Nullwerte statt Fehler", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/admin?from=2020-01-01&to=2020-01-31");
    await page.waitForTimeout(1000);

    // „€ 0,00“ steht seit PROJ-110 dreimal auf der Seite: in der Kachel und
    // zweimal in ihrer Unterzeile („Lastschrift … · Barzahlung …“). Geprueft wird
    // deshalb der Wert der Kachel und nicht irgendein Vorkommen — sonst bricht
    // der Test an der Mehrdeutigkeit statt an der Sache.
    const einnahmen = page
      .getByText("Einnahmen im Zeitraum")
      .locator("xpath=following-sibling::*")
      .first();
    await expect(einnahmen).toHaveText("€ 0,00");
    await expect(page.getByText("Noch keine Daten für diesen Zeitraum")).toHaveCount(2);
  });

  test("AC12: Nicht-Admin wird vom Dashboard weggeleitet", async ({ page }) => {
    await login(page, CUSTOMER);
    await page.goto("/admin");
    await page.waitForTimeout(1000);

    expect(page.url()).not.toContain("/admin");
  });
});

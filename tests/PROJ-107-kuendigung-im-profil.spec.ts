import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ladeTestUmgebung } from "./env";

ladeTestUmgebung();

/**
 * PROJ-107 Stufe 2: Was der Kunde im Profil liest, wenn ein Zyklus eingetragen
 * ist.
 *
 * Zwei Bedingungen, die bisher nur im Code standen:
 *
 * - **B1** — „Im Profil ist von keiner Frist mehr die Rede; genannt wird der
 *   letzte Tag des laufenden Zyklus." Die Rechnung dahinter prüft
 *   tests/PROJ-107-kuendigung-am-zyklus-db.test.ts. Hier geht es um den Satz,
 *   den der Kunde vor dem Klick liest — und darum, dass der alte Fristsatz
 *   nicht mehr daneben steht.
 * - **B3** — „Verschiebt der Betreiber ein künftiges Zyklusende, nennt das
 *   Profil danach das verschobene Datum." Geprüft wird die Verschiebung an der
 *   lebenden Seite: Datum lesen, Ende verschieben, Seite neu laden, Datum
 *   wieder lesen. Nirgends darf ein altes Datum zwischengespeichert bleiben.
 *
 * Dazu die Berichtigung vom 2026-12-11: Der Bestätigungsdialog sagt „läuft bis
 * … und endet dann" und braucht dafür den **letzten abgedeckten** Tag, während
 * die Zeile am Abo mit „wirkt ab …“ den ersten Tag danach nennt. Beide Daten
 * stehen gleichzeitig auf dem Schirm, und sie müssen sich um genau einen Tag
 * unterscheiden.
 *
 * Den Rückfallweg ohne Zyklus prüft tests/PROJ-96-kuendigungsfrist.spec.ts.
 *
 * **Diese Datei legt einen Zyklus an, der heute umfasst** — und der gilt für
 * das ganze Studio, solange er steht. Das ist der Grund für das eigene Konto
 * und das eigene Abo: Sie gehören niemandem sonst. Und es ist der Grund für
 * `afterAll` mit Nachkontrolle: Eine liegengebliebene Zyklus-Zeile verdarb am
 * 2026-12-10 fünfundzwanzig fremde Prüfungen, weil sie deren Kündigungsfenster
 * stillschweigend umrechnete. Playwright läuft mit `workers: 1`, die Zeile
 * steht also nur während dieser Datei.
 *
 * Braucht die Migrationen 20261117140000_proj107_zahlungszyklen.sql und
 * 20261117230000_proj107_kuendigung_am_zyklus.sql.
 */

const PASSWORT = "CorrectPassword123!";
const KENNUNG = `E2E107P-${Date.now()}`;
const EMAIL = `${KENNUNG.toLowerCase()}@viennasalsastudio.test`;
const ABO_NAME = `${KENNUNG} Zyklusabo`;

const TAG_MS = 86_400_000;

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

test.use({ locale: "de-DE" });

let kundeId = "";
let aboId = "";
let zyklusId = "";
let heute = "";
/** Erster und letzter Tag des Zyklus dieser Datei. */
let von = "";
let bis = "";

function tagePlus(datum: string, tage: number): string {
  return new Date(Date.parse(`${datum}T00:00:00Z`) + tage * TAG_MS).toISOString().slice(0, 10);
}

/** Wie die Seite ein Datum schreibt: 11.12.2026. */
function alsText(datum: string): string {
  return new Date(`${datum}T00:00:00`).toLocaleDateString("de-AT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Räumt Zyklen weg, die sich mit dem Fenster dieser Datei überschneiden.
 *
 * Kein Tag gehört zu zwei Zyklen (Datenbankregel), ein Rest aus einem
 * abgebrochenen Lauf würde das Anlegen hier also ablehnen. Weggeräumt wird nur,
 * woran kein Lauf hängt — ein Zyklus mit Einzug ist echtes Geld und wird nicht
 * angefasst, sondern gemeldet.
 */
async function raeumeZyklenWeg(fensterVon: string, fensterBis: string) {
  const { data: reste, error } = await svc
    .from("billing_cycles")
    .select("id, starts_on, ends_on")
    .lte("starts_on", fensterBis)
    .gte("ends_on", fensterVon);
  if (error) throw new Error(`PROJ-107 Zyklen lesen: ${error.message}`);

  for (const rest of reste ?? []) {
    const { count } = await svc
      .from("sepa_collection_runs")
      .select("id", { count: "exact", head: true })
      .eq("cycle_id", rest.id);
    if (count) {
      throw new Error(
        `PROJ-107: Zyklus ${rest.starts_on}..${rest.ends_on} hat ${count} Lauf/Läufe — ` +
          `nicht von dieser Prüfung, und nichts, was sie löschen darf.`
      );
    }
    const { error: fehler } = await svc.from("billing_cycles").delete().eq("id", rest.id);
    if (fehler) throw new Error(`PROJ-107 Zyklus löschen: ${fehler.message}`);
    console.warn(`PROJ-107: Rest-Zyklus ${rest.starts_on}..${rest.ends_on} weggeräumt`);
  }
}

/** Setzt das Abo auf „aktiv, nichts geplant“ zurück. */
async function aboZuruecksetzen() {
  const { error } = await svc
    .from("subscriptions")
    .update({
      status: "active",
      pending_status: null,
      pending_effective_date: null,
      cancellation_reason: null,
      cancellation_note: null,
    })
    .eq("id", aboId);
  if (error) throw new Error(`PROJ-107 Abo zurücksetzen: ${error.message}`);
}

/** Setzt das Zyklusende — der Griff, den der Betreiber auf der Zyklusseite hat. */
async function endeSetzen(neuesEnde: string) {
  const { error } = await svc
    .from("billing_cycles")
    .update({ ends_on: neuesEnde })
    .eq("id", zyklusId);
  if (error) throw new Error(`PROJ-107 Ende verschieben: ${error.message}`);
}

async function anmelden(page: Page) {
  await page.goto("/login");
  await page.waitForTimeout(1200);
  await page.getByLabel(/^(E-Mail|Email)$/).fill(EMAIL);
  await page.getByLabel(/^(Passwort|Password)$/).fill(PASSWORT);
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: /^(Einloggen|Log in)$/ }).click();
  await page.waitForURL(/\/(mein-bereich|profil)$/, { timeout: 20_000 });
  // Seit PROJ-45 landen Kunden auf /mein-bereich. Eine überholende Navigation
  // des Tests ist kein Fehler, sondern genau das, was er will (siehe PROJ-8).
  if (page.url().includes("/mein-bereich")) await page.goto("/profil").catch(() => {});
}

/** Öffnet die Klappe „Mein Abo“ und gibt die Karte des Testabos zurück. */
async function aboKarte(page: Page) {
  await page.getByRole("button", { name: /Mein Abo/ }).click();
  await page.waitForTimeout(600);
  return page.locator("li", { hasText: ABO_NAME });
}

test.beforeAll(async () => {
  const { data: tag, error: tagFehler } = await svc.rpc("heute_wien");
  if (tagFehler || !tag) throw new Error(`PROJ-107 heute_wien: ${tagFehler?.message}`);
  heute = String(tag);
  // Heute liegt mitten im Zyklus: Der letzte Tag muss in der Zukunft liegen,
  // sonst gibt es kein „künftiges Zyklusende“ zu verschieben. 36 Tage — die
  // Datenbank lässt 28 bis 84 zu, und nach dem Verschieben um eine
  // Schliesswoche sind es 43.
  von = tagePlus(heute, -5);
  bis = tagePlus(heute, 30);

  await raeumeZyklenWeg(von, tagePlus(heute, 60));

  const { data: konto, error: kontoFehler } = await svc.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORT,
    email_confirm: true,
  });
  if (kontoFehler || !konto.user) throw new Error(`PROJ-107 Konto: ${kontoFehler?.message}`);
  kundeId = konto.user.id;
  await svc.from("profiles").update({ full_name: `${KENNUNG} Kunde` }).eq("id", kundeId);

  const { data: abo, error: aboFehler } = await svc
    .from("subscriptions")
    .insert({
      customer_id: kundeId,
      course_id: null,
      status: "active",
      name: ABO_NAME,
      price: 62,
      // Beigetreten lange vor dem Zyklus: Unter der alten Rechnung hätte
      // dieser Anker eine eigene Frist ergeben, mit Zyklus spielt er keine
      // Rolle mehr.
      cycle_anchor_date: tagePlus(heute, -90),
    })
    .select("id")
    .single();
  if (aboFehler) throw new Error(`PROJ-107 Abo: ${aboFehler.message}`);
  aboId = abo!.id;

  const { data: zyklus, error: zyklusFehler } = await svc
    .from("billing_cycles")
    .insert({ starts_on: von, ends_on: bis })
    .select("id")
    .single();
  if (zyklusFehler) throw new Error(`PROJ-107 Zyklus: ${zyklusFehler.message}`);
  zyklusId = zyklus!.id;
});

test.afterAll(async () => {
  if (zyklusId) {
    const { error } = await svc.from("billing_cycles").delete().eq("id", zyklusId);
    if (error) throw new Error(`PROJ-107 Zyklus löschen: ${error.message}`);
    // Ungeprüft gelöscht ist nicht gelöscht. Bleibt diese Zeile stehen, rechnet
    // sie für **jedes** Abo im Studio das Kündigungsfenster um, und die
    // nächsten Suiten scheitern an etwas, das nicht ihr Fehler ist.
    const { count } = await svc
      .from("billing_cycles")
      .select("id", { count: "exact", head: true })
      .eq("id", zyklusId);
    if (count) throw new Error("PROJ-107: Der Zyklus dieser Prüfung blieb stehen");
  }
  if (aboId) await svc.from("subscriptions").delete().eq("id", aboId);
  if (kundeId) await svc.auth.admin.deleteUser(kundeId).catch(() => {});
});

// Nacheinander: Die letzte Prüfung kündigt wirklich, und das Abo ist danach
// nicht mehr aktiv. Jede Prüfung stellt ihren Ausgangszustand selbst her.
test.describe.configure({ mode: "serial" });

test.describe("PROJ-107: Die Kündigung im Profil hängt am Zyklus", () => {
  test("B1: Die Zeile nennt den letzten Tag des Zyklus und keine Frist davor", async ({ page }) => {
    await aboZuruecksetzen();
    await endeSetzen(bis);

    await anmelden(page);
    const karte = await aboKarte(page);
    const zeile = karte.getByTestId("kuendigungsfrist");
    await expect(zeile).toBeVisible();

    // Beide Daten, getrennt: der letzte abgedeckte Tag und der erste danach.
    await expect(zeile).toContainText(alsText(bis));
    await expect(zeile).toContainText(alsText(tagePlus(bis, 1)));
    await expect(zeile).toContainText("Eine Frist davor gibt es nicht");

    // Und keine Spur der alten Rechnung. Ohne diese zwei Zeilen würde die
    // Prüfung auch bestehen, wenn beide Sätze untereinander stünden — der
    // Kunde läse dann zwei Auskünfte, von denen eine falsch ist.
    //
    // Geprüft werden die Satzenden, nicht der Anfang: „Kündigung oder Pause
    // bis" steht auch im neuen Satz („… bis dahin wirkt ab …"), und darauf zu
    // prüfen schlug fehl, obwohl der Text richtig war. Eindeutig sind
    // „wirkt dann zum" (Frist läuft) und „abgelaufen" (Frist vorbei).
    await expect(zeile).not.toContainText("wirkt dann zum");
    await expect(zeile).not.toContainText("abgelaufen");
  });

  test("Der Dialog nennt den letzten abgedeckten Tag, die Zeile den Tag danach", async ({
    page,
  }) => {
    await aboZuruecksetzen();
    await endeSetzen(bis);

    await anmelden(page);
    const karte = await aboKarte(page);
    await karte.getByRole("button", { name: "Kündigen" }).click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Abo wirklich kündigen?");
    // „Dein Abo läuft bis … weiter und endet dann“ — der letzte Tag, den es
    // noch abdeckt. Der Tag danach gehört hier nicht hin: Bis dahin läuft es
    // gerade nicht mehr.
    await expect(dialog).toContainText(alsText(bis));
    await expect(dialog).not.toContainText(alsText(tagePlus(bis, 1)));

    await dialog.getByRole("button", { name: "Abo behalten" }).click();
    await page.waitForTimeout(500);
    await expect(karte.getByText(/Wird gekündigt ab/)).toHaveCount(0);
  });

  test("B3: Verschiebt der Betreiber das Ende, nennt das Profil das neue Datum", async ({
    page,
  }) => {
    await aboZuruecksetzen();
    await endeSetzen(bis);

    await anmelden(page);
    const karte = await aboKarte(page);
    await expect(karte.getByTestId("kuendigungsfrist")).toContainText(alsText(bis));

    // Eine Schliesswoche: Der Betreiber setzt das Ende sieben Tage später an.
    const verschoben = tagePlus(bis, 7);
    await endeSetzen(verschoben);

    await page.reload();
    await page.waitForTimeout(800);
    const karteNeu = await aboKarte(page);
    const zeile = karteNeu.getByTestId("kuendigungsfrist");
    await expect(zeile).toContainText(alsText(verschoben));
    // Das alte Datum ist weg. Stünde es noch da, wäre irgendwo etwas
    // zwischengespeichert, und der Kunde würde eine Woche zu früh planen.
    await expect(zeile).not.toContainText(alsText(bis));
  });

  test("B3: Wer nach dem Verschieben kündigt, wird zum verschobenen Datum gekündigt", async ({
    page,
  }) => {
    await aboZuruecksetzen();
    const verschoben = tagePlus(bis, 7);
    await endeSetzen(verschoben);

    await anmelden(page);
    const karte = await aboKarte(page);
    await karte.getByRole("button", { name: "Kündigen" }).click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(alsText(verschoben));
    await dialog.getByRole("button", { name: "Ja, kündigen" }).click();
    await page.waitForTimeout(1500);

    // Was die Seite sagt …
    await expect(
      page.locator("li", { hasText: ABO_NAME }).getByText(/Wird gekündigt ab/)
    ).toContainText(alsText(tagePlus(verschoben, 1)));

    // … und was in der Datenbank steht. Nur beides zusammen belegt, dass der
    // Satz nicht bloss hübsch gerechnet ist.
    const { data } = await svc
      .from("subscriptions")
      .select("pending_status, pending_effective_date")
      .eq("id", aboId)
      .single();
    expect(data?.pending_status).toBe("cancelled");
    expect(data?.pending_effective_date).toBe(tagePlus(verschoben, 1));
  });
});

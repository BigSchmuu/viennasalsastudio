import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

ladeTestUmgebung();

/**
 * PROJ-107 Stufe 3: Der Vorlauf-Hinweis und die Ferien an der Zyklus-Zeile.
 *
 * Zwei Entscheidungen des Betreibers vom 2026-12-11:
 *
 * 1. Ein Hinweis, sobald der letzte eingetragene Zyklus näher als vier Wochen
 *    rückt. Zyklen werden von Hand eingetragen; fehlt der nächste, fällt das
 *    sonst erst auf, wenn ihn etwas braucht — und dann greift ein
 *    Rückfallweg, nicht eine Fehlermeldung.
 * 2. Die Ferien an der betroffenen Zyklus-Zeile, als Lesehilfe. Wer 42 Tage
 *    sieht und die Schließwoche nicht, muss auf einer anderen Seite
 *    nachsehen, um seine eigene Eingabe zu verstehen.
 *
 * Geprüft werden auch die **Gegenproben**: Reicht der Vorlauf, steht nichts da
 * — eine Warnung, die immer steht, wird nicht gelesen. Und an einer Zeile ohne
 * Schließung steht nichts, kein leerer Platzhalter.
 *
 * **Diese Datei legt Zyklen rund um den heutigen Tag an**, denn genau darauf
 * reagiert der Hinweis. Ein liegengebliebener solcher Zyklus würde jede
 * Geldrechnung danach umrechnen — am 2026-11-18 kostete ein einziger 25 rote
 * Prüfungen in acht Dateien. Deshalb: angelegt wird in der Prüfung, die ihn
 * braucht, entfernt wird im `finally`, und `afterAll` räumt noch einmal nach
 * und belegt, dass nichts steht.
 *
 * Die Ferienprüfung liegt in **2039** — frei von allen anderen Suiten
 * (PROJ-7 2026, PROJ-10 2028, PROJ-47 2029/30, PROJ-70 2031, PROJ-103 2032,
 * PROJ-104 2033, PROJ-107 2034, PROJ-105 2035, PROJ-108 2037).
 *
 * Braucht die Migration 20261118190000 (Zykluslänge 28 bis 84 Tage): Alle
 * Zyklen hier halten diese Grenzen ein.
 */

const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const KENNUNG = `E2E107V-${Date.now()}`;

/** Der Ferienfall, weit weg von allem anderen. */
const F_Z1_VON = "2039-03-07";
const F_Z1_BIS = "2039-04-17"; // 42 Tage, wie die Weihnachtslage
const F_Z2_VON = "2039-04-18";
const F_Z2_BIS = "2039-05-15"; // 28 Tage, ohne Schließung
const FERIEN_VON = "2039-03-23";
const FERIEN_BIS = "2039-03-29";
const FERIEN_NAME = `${KENNUNG} Schliesswoche`;

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

test.use({ locale: "de-DE" });
test.describe.configure({ mode: "serial" });

const TAG_MS = 86_400_000;
let heute = "";

function tagePlus(datum: string, tage: number): string {
  return new Date(Date.parse(`${datum}T00:00:00Z`) + tage * TAG_MS).toISOString().slice(0, 10);
}

/** Dasselbe Format, das `formatDate` erzeugt: 07.03.2039. */
function deutsch(iso: string): string {
  const [jahr, monat, tag] = iso.split("-");
  return `${tag}.${monat}.${jahr}`;
}

async function legeZyklusAn(von: string, bis: string): Promise<string> {
  const { data, error } = await svc
    .from("billing_cycles")
    .insert({ starts_on: von, ends_on: bis })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-107 Zyklus ${von}–${bis}: ${error.message}`);
  return data!.id;
}

async function entferneZyklus(id: string) {
  const { error } = await svc.from("billing_cycles").delete().eq("id", id);
  if (error) throw new Error(`PROJ-107 Zyklus löschen: ${error.message}`);
}

/** Kein Zyklus darf stehen bleiben — sonst rechnet die nächste Suite anders. */
async function belegeLeer() {
  const { data, error } = await svc.from("billing_cycles").select("id, starts_on, ends_on");
  if (error) throw new Error(`PROJ-107 Zyklen prüfen: ${error.message}`);
  if (data?.length) {
    throw new Error(
      `PROJ-107: ${data.length} Zyklus-Zeile(n) blieben stehen — ${JSON.stringify(data)}. ` +
        "Jede Geldrechnung der folgenden Prüfungen würde daraus abgeleitet."
    );
  }
}

test.beforeAll(async () => {
  const { data: tag, error } = await svc.rpc("heute_wien");
  if (error || !tag) throw new Error(`PROJ-107 heute_wien: ${error?.message}`);
  heute = String(tag);
  await belegeLeer();
});

test.afterAll(async () => {
  // Nachräumen, auch wenn eine Prüfung mitten im Lauf abgebrochen ist.
  const { error } = await svc
    .from("billing_cycles")
    .delete()
    .gte("ends_on", tagePlus(heute, -400))
    .lte("starts_on", "2039-12-31");
  if (error) throw new Error(`PROJ-107 Zyklen aufräumen: ${error.message}`);
  await svc.from("studio_holidays").delete().eq("name", FERIEN_NAME);
  await belegeLeer();
});

async function anmelden(page: Page) {
  // Wie in PROJ-103 und PROJ-107: Gegen einen frisch gestarteten
  // Entwicklungsserver kann /login mit 404 antworten, solange die Sprachweiche
  // nicht übersetzt ist.
  const feld = page.getByLabel("E-Mail");
  for (let versuch = 0; ; versuch++) {
    await gehZu(page, "/login");
    try {
      await feld.waitFor({ state: "visible", timeout: 15_000 });
      break;
    } catch (fehler) {
      if (versuch >= 2) throw fehler;
      await page.waitForTimeout(1500);
    }
  }
  await page.waitForTimeout(800);
  await page.getByLabel("E-Mail").fill(ADMIN.email);
  await page.getByLabel("Passwort").fill(ADMIN.password);
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Einloggen" }).click();
  await zweiteStufeErledigen(page, ADMIN.email);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
}

const hinweis = (page: Page) => page.getByTestId("zyklen-vorlauf-warnung");

test.describe("PROJ-107 Stufe 3: Der Hinweis auf den Vorlauf", () => {
  test("Das Dashboard warnt, wenn der letzte Zyklus näher als vier Wochen rückt", async ({
    page,
  }) => {
    // Der laufende Zyklus endet in 14 Tagen — weniger als die vier Wochen,
    // die der Betreiber zum Nachtragen haben will.
    const bis = tagePlus(heute, 14);
    const zyklus = await legeZyklusAn(tagePlus(heute, -13), bis);
    try {
      await anmelden(page);
      await gehZu(page, "/admin");
      await expect(hinweis(page)).toBeVisible();
      await expect(hinweis(page)).toHaveAttribute("data-art", "knapp");
      // Das Datum gehört dazu: „bald" allein sagt nicht, bis wann.
      await expect(hinweis(page)).toContainText(deutsch(bis));
      await expect(hinweis(page)).toContainText("14 Tage Vorlauf");
      // Und der Weg zur Abhilfe, denn die liegt auf einer anderen Seite.
      await page.getByTestId("zyklen-vorlauf-link").click();
      await expect(page.getByTestId("zyklen-verwaltung")).toBeVisible();
      // Dort steht derselbe Hinweis — aber ohne Link auf die Seite, auf der
      // man schon steht.
      await expect(hinweis(page)).toHaveAttribute("data-art", "knapp");
      await expect(page.getByTestId("zyklen-vorlauf-link")).toHaveCount(0);
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  test("Reicht der Vorlauf, steht im Dashboard nichts", async ({ page }) => {
    // 70 Tage Vorlauf. Die Gegenprobe ist die wichtigere Hälfte: Eine Warnung,
    // die immer steht, wird nicht gelesen.
    const zyklus = await legeZyklusAn(tagePlus(heute, -13), tagePlus(heute, 70));
    try {
      await anmelden(page);
      await gehZu(page, "/admin");
      // Auf etwas Vorhandenes warten, bevor auf Abwesenheit geprüft wird.
      await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
      await expect(hinweis(page)).toHaveCount(0);
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  test("Ist der letzte Zyklus vorbei, nennt der Hinweis die Lücke", async ({ page }) => {
    // Der Betreiber ist im Verzug: Der letzte Zyklus endete vor 13 Tagen, für
    // heute ist keiner eingetragen.
    const bis = tagePlus(heute, -13);
    const zyklus = await legeZyklusAn(tagePlus(heute, -40), bis);
    try {
      await anmelden(page);
      await gehZu(page, "/admin");
      await expect(hinweis(page)).toBeVisible();
      await expect(hinweis(page)).toHaveAttribute("data-art", "luecke");
      await expect(hinweis(page)).toContainText(deutsch(bis));
      await expect(hinweis(page)).toContainText("vor 13 Tagen");
      // Was in der Lücke gilt, steht im Hinweis — nicht nur, dass etwas fehlt.
      await expect(hinweis(page)).toContainText("Vier-Wochen-Schritten");
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  test("Ohne eingetragenen Zyklus nennt der Hinweis den Kaltstart", async ({ page }) => {
    await belegeLeer();
    await anmelden(page);
    await gehZu(page, "/admin");
    await expect(hinweis(page)).toBeVisible();
    await expect(hinweis(page)).toHaveAttribute("data-art", "keiner");
    await expect(hinweis(page)).toContainText("kein Zahlungszyklus eingetragen");
  });
});

test.describe("PROJ-107 Stufe 3: Die Ferien an der Zyklus-Zeile", () => {
  test("nennt die Schließung an der Zeile, in deren Zeitraum sie fällt", async ({ page }) => {
    const { error: ferienFehler } = await svc
      .from("studio_holidays")
      .insert({ name: FERIEN_NAME, starts_on: FERIEN_VON, ends_on: FERIEN_BIS });
    if (ferienFehler) throw new Error(`PROJ-107 Ferien: ${ferienFehler.message}`);

    const z1 = await legeZyklusAn(F_Z1_VON, F_Z1_BIS);
    const z2 = await legeZyklusAn(F_Z2_VON, F_Z2_BIS);
    try {
      await anmelden(page);
      await gehZu(page, "/admin/zyklen");
      await expect(page.getByTestId("zyklen-liste")).toBeVisible();

      // Die Zeile mit der Schließung: Name und Zeitraum stehen dort, damit die
      // 42 Tage erklärt sind.
      const mitFerien = page
        .getByRole("row")
        .filter({ hasText: `${deutsch(F_Z1_VON)} – ${deutsch(F_Z1_BIS)}` });
      await expect(mitFerien.getByTestId("zyklus-schliessungen")).toContainText(FERIEN_NAME);
      await expect(mitFerien.getByTestId("zyklus-schliessungen")).toContainText(
        deutsch(FERIEN_VON)
      );
      await expect(mitFerien.getByTestId("zyklus-schliessungen")).toContainText(
        deutsch(FERIEN_BIS)
      );

      // Lesehilfe heisst: nichts zu bedienen. Bearbeitet wird in der
      // Ferien-Verwaltung, und zwei Orte für dieselbe Änderung soll es nicht
      // geben — ein Link oder Knopf hier wäre genau das.
      const anzeige = mitFerien.getByTestId("zyklus-schliessungen");
      await expect(anzeige.getByRole("link")).toHaveCount(0);
      await expect(anzeige.getByRole("button")).toHaveCount(0);

      // Und die Zeile ohne: kein leerer Platzhalter.
      const ohneFerien = page
        .getByRole("row")
        .filter({ hasText: `${deutsch(F_Z2_VON)} – ${deutsch(F_Z2_BIS)}` });
      await expect(ohneFerien).toBeVisible();
      await expect(ohneFerien.getByTestId("zyklus-schliessungen")).toHaveCount(0);
    } finally {
      await entferneZyklus(z2);
      await entferneZyklus(z1);
      await svc.from("studio_holidays").delete().eq("name", FERIEN_NAME);
    }
  });
});

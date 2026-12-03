import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

ladeTestUmgebung();

/**
 * PROJ-108: Die Beitragsliste der Showgruppe.
 *
 * Diese Suite legt **keinen** Zahlungszyklus an, wenn es schon einen gibt. Der
 * Grund steht in PROJ-107: Zyklen bilden eine lückenlose Kette, und ein
 * zusätzlicher Zyklus weit in der Zukunft würde jeden späteren Zyklus einer
 * anderen Suite am Anschlusszwang scheitern lassen. Geprüft wird deshalb an
 * dem Zyklus, der ohnehin der jüngste ist — und nur wenn gar keiner existiert,
 * entsteht einer, der hinterher wieder verschwindet.
 */

const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const KENNUNG = `E2E108-${Date.now()}`;

const MARCO = `${KENNUNG} Marco`;
const LUISA = `${KENNUNG} Luisa`;

/** Nur falls die Testdatenbank keinen einzigen Zyklus hat. */
const NOTZYKLUS_VON = "2037-01-05";
const NOTZYKLUS_BIS = "2037-02-01";

const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test.use({ locale: "de-DE" });
test.describe.configure({ mode: "serial" });

let zyklusId = "";
let zyklusVon = "";
let zyklusSelbstAngelegt = false;

function kurz(iso: string): string {
  const [jahr, monat, tag] = iso.split("-");
  return `${tag}.${monat}.${jahr}`;
}

/** Das Kästchen einer Zelle — Name und Zyklusbeginn machen es eindeutig. */
function kaestchen(page: Page, name: string) {
  return page.getByLabel(`${name}, Zyklus ab ${kurz(zyklusVon)}`);
}

/**
 * Was die Seite gerade meldet.
 *
 * Scheitert eine Serveraktion, erscheint die Begründung als Hinweis — und sie
 * ist das Einzige, was den Unterschied zwischen „nicht geschrieben" und
 * „geschrieben, aber nicht gelesen" erklärt. Ohne sie steht im Protokoll nur,
 * dass ein Haken fehlt.
 */
async function meldungen(page: Page): Promise<string> {
  const texte = await page.locator("[data-sonner-toast], [role='alert']").allInnerTexts();
  const gefuellt = texte.filter((t) => t.trim() !== "");
  return gefuellt.length > 0 ? gefuellt.join(" | ") : "(keine)";
}

/**
 * Wartet, bis der Haken wirklich in der Datenbank steht.
 *
 * Nicht auf die Anzeige verlassen: Das Kästchen zeigt den Haken sofort
 * (optimistisch), geschrieben ist er erst eine Anfrage später. Genau diese
 * Lücke hat beim Bauen zugeschlagen — ein `page.reload()` unmittelbar nach dem
 * Klick brach die laufende Schreibanfrage ab, und der Fehlschlag sah aus wie
 * ein Fehler der Anwendung. Gewartet wird deshalb auf die einzige Stelle, die
 * die Wahrheit kennt.
 */
async function wartenAufHaken(name: string, erwartet: number): Promise<string> {
  const id = (await svc.from("show_group_dancers").select("id").eq("name", name).single()).data!.id;
  await expect
    .poll(
      async () => {
        const { count } = await svc
          .from("show_group_payments")
          .select("id", { count: "exact", head: true })
          .eq("cycle_id", zyklusId)
          .eq("dancer_id", id);
        return count ?? 0;
      },
      { timeout: 15_000, message: `Haken von ${name} in der Datenbank` },
    )
    .toBe(erwartet);
  return id;
}

async function raeumeAuf() {
  // Erst die Haken, dann die Tänzer: `on delete cascade` würde die Haken
  // mitnehmen, aber dann wüsste niemand, ob sie je da waren.
  const { data: taenzer } = await svc.from("show_group_dancers").select("id").like("name", "E2E108-%");
  for (const t of taenzer ?? []) {
    const { error } = await svc.from("show_group_payments").delete().eq("dancer_id", t.id);
    if (error) throw new Error(`PROJ-108 Haken löschen: ${error.message}`);
  }
  const { error: tFehler } = await svc.from("show_group_dancers").delete().like("name", "E2E108-%");
  if (tFehler) throw new Error(`PROJ-108 Tänzer löschen: ${tFehler.message}`);

  const { count } = await svc
    .from("show_group_dancers")
    .select("id", { count: "exact", head: true })
    .like("name", "E2E108-%");
  if (count) throw new Error(`PROJ-108: ${count} Tänzer blieben stehen`);
}

test.beforeAll(async () => {
  await raeumeAuf();

  const { data: vorhanden, error: leseFehler } = await svc
    .from("billing_cycles")
    .select("id, starts_on")
    .order("starts_on", { ascending: false })
    .limit(1);
  if (leseFehler) throw new Error(`PROJ-108 Zyklen lesen: ${leseFehler.message}`);

  if (vorhanden && vorhanden.length > 0) {
    zyklusId = vorhanden[0].id;
    zyklusVon = vorhanden[0].starts_on;
    zyklusSelbstAngelegt = false;
  } else {
    const { data: neu, error } = await svc
      .from("billing_cycles")
      .insert({ starts_on: NOTZYKLUS_VON, ends_on: NOTZYKLUS_BIS })
      .select("id, starts_on")
      .single();
    if (error) throw new Error(`PROJ-108 Notzyklus: ${error.message}`);
    zyklusId = neu!.id;
    zyklusVon = neu!.starts_on;
    zyklusSelbstAngelegt = true;
  }
});

test.afterAll(async () => {
  await raeumeAuf();
  if (zyklusSelbstAngelegt && zyklusId) {
    const { error } = await svc.from("billing_cycles").delete().eq("id", zyklusId);
    if (error) throw new Error(`PROJ-108 Notzyklus löschen: ${error.message}`);
  }
});

async function anmelden(page: Page) {
  // Wie in PROJ-107: Gegen einen frisch gestarteten Entwicklungsserver kann
  // /login mit 404 antworten, solange die Sprachweiche nicht übersetzt ist.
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

async function taenzerEintragen(page: Page, name: string) {
  await page.getByRole("button", { name: "Neuer Tänzer" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Eintragen" }).click();
}

test.describe("PROJ-108 Showgruppe", () => {
  test("führt über das Menü zur Beitragsliste", async ({ page }) => {
    await anmelden(page);
    // Nicht direkt auf die Adresse springen: Dass es die Seite gibt, sagt
    // nichts darüber, dass man sie auch findet.
    await gehZu(page, "/admin");
    await page.getByRole("link", { name: "Showgruppe" }).click();
    await expect(page.getByRole("heading", { name: "Showgruppe" })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/showgruppe$/);
  });

  test("trägt einen Tänzer mit freiem Namen ein — ohne Kundenkonto", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    await taenzerEintragen(page, MARCO);

    await expect(page.getByRole("cell", { name: MARCO, exact: true })).toBeVisible();

    const { data, error } = await svc
      .from("show_group_dancers")
      .select("id, name, left_on, joined_on")
      .eq("name", MARCO)
      .maybeSingle();
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data!.left_on).toBeNull();
    // Der Eintritt wird beim Anlegen gesetzt, damit die Zeile ein Datum hat.
    expect(data!.joined_on).not.toBeNull();
  });

  test("weist denselben Namen ein zweites Mal ab, auch in anderer Schreibweise", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    await taenzerEintragen(page, MARCO.toUpperCase());

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("steht schon auf der Liste")).toBeVisible();

    const { count } = await svc
      .from("show_group_dancers")
      .select("id", { count: "exact", head: true })
      .ilike("name", MARCO);
    expect(count).toBe(1);
  });

  test("hakt den Zyklus ab, und der Haken hält das Neuladen aus", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    const kasten = kaestchen(page, MARCO);
    await expect(kasten).not.toBeChecked();
    await kasten.click();
    await expect(kasten).toBeChecked();

    // Zuerst die Datenbank, dann das Neuladen. Die Reihenfolge ist Absicht:
    // Schlägt der Haken hier fehl, war das Schreiben das Problem; schlägt er
    // erst nach dem Neuladen fehl, liest die Seite ihn nicht zurück. Zwei
    // verschiedene Fehler, zwei verschiedene Stellen.
    const marcoId = await wartenAufHaken(MARCO, 1);

    const { data, error } = await svc
      .from("show_group_payments")
      .select("id, cycle_id, marked_at")
      .eq("cycle_id", zyklusId)
      .eq("dancer_id", marcoId)
      .maybeSingle();
    expect(error).toBeNull();
    expect(data, `kein Haken in der Datenbank — Meldung der Seite: ${await meldungen(page)}`).not.toBeNull();
    expect(data!.marked_at).not.toBeNull();

    // Und die Seite sagt, solange sie schreibt, dass sie schreibt — sonst
    // sieht gespeichert aus, was noch unterwegs ist.
    await expect(page.getByRole("status")).toHaveText("");

    // Der Beweis ist das Neuladen: Ein Haken, der nur im Browser steht, ist
    // keiner.
    await page.reload();
    await expect(kaestchen(page, MARCO)).toBeChecked();
  });

  test("zählt den Haken in der Summenzeile mit", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    // Die Gesamtzahl gehört der Testdatenbank, nicht diesem Test — geprüft
    // wird deshalb die Veränderung, nicht der absolute Wert.
    const summenzeile = page.getByRole("row").filter({ hasText: "bezahlt von" });
    const zelle = summenzeile.getByRole("cell").nth(1);
    const vorher = (await zelle.innerText()).match(/(\d+) von (\d+)/);
    expect(vorher).not.toBeNull();

    await taenzerEintragen(page, LUISA);
    await kaestchen(page, LUISA).click();
    await expect(kaestchen(page, LUISA)).toBeChecked();

    const nachher = (await zelle.innerText()).match(/(\d+) von (\d+)/);
    expect(nachher).not.toBeNull();
    expect(Number(nachher![1])).toBe(Number(vorher![1]) + 1);
    // Ein Tänzer mehr in der Gruppe: der Nenner wächst mit.
    expect(Number(nachher![2])).toBe(Number(vorher![2]) + 1);

    // Dieser Test endet hier — aber die Schreibanfrage darf nicht mit ihm
    // enden. Ohne dieses Warten schließt Playwright das Fenster, während der
    // Haken noch unterwegs ist, und die nächste Prüfung findet ihn nicht.
    await wartenAufHaken(LUISA, 1);
  });

  test("nimmt den Haken wieder zurück", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    const kasten = kaestchen(page, LUISA);
    await expect(kasten).toBeChecked();
    await kasten.click();
    await expect(kasten).not.toBeChecked();

    // Erst wenn die Zeile wirklich weg ist, darf neu geladen werden.
    await wartenAufHaken(LUISA, 0);

    await page.reload();
    await expect(kaestchen(page, LUISA)).not.toBeChecked();
  });

  test("verweigert das Löschen, solange ein Zyklus abgehakt ist", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    await page.getByRole("button", { name: `Aktionen für ${MARCO}` }).click();
    await page.getByRole("menuitem", { name: "Löschen" }).click();

    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Löschen" }).click();

    await expect(dialog.getByText("Trage ihn als ausgetreten ein")).toBeVisible();

    // Und die Zeile steht noch.
    const { count } = await svc
      .from("show_group_dancers")
      .select("id", { count: "exact", head: true })
      .eq("name", MARCO);
    expect(count).toBe(1);
  });

  test("trägt einen Tänzer aus, ohne seine Haken zu verlieren", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    await page.getByRole("button", { name: `Aktionen für ${MARCO}` }).click();
    await page.getByRole("menuitem", { name: "Als ausgetreten eintragen" }).click();

    await expect(page.getByRole("heading", { name: "Ausgetreten" })).toBeVisible();
    await expect(page.getByText("ausgetreten am").first()).toBeVisible();

    // Der Haken ist noch da — das ist der ganze Grund, warum nicht gelöscht
    // wird.
    await expect(kaestchen(page, MARCO)).toBeChecked();

    const marcoId = (await svc.from("show_group_dancers").select("id, left_on").eq("name", MARCO).single()).data!.id;
    const { count } = await svc
      .from("show_group_payments")
      .select("id", { count: "exact", head: true })
      .eq("dancer_id", marcoId);
    expect(count).toBe(1);
  });

  test("löscht einen Tänzer ohne jeden Haken", async ({ page }) => {
    await anmelden(page);
    await gehZu(page, "/admin/showgruppe");

    await page.getByRole("button", { name: `Aktionen für ${LUISA}` }).click();
    await page.getByRole("menuitem", { name: "Löschen" }).click();

    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Löschen" }).click();

    // Der Dialog schließt sich nur, wenn die Aktion durchging — bleibt er
    // offen, steht die Begründung darin. Nicht auf die Tabelle abstellen:
    // Solange der Dialog offen ist, verbirgt er die Tabelle vor der
    // Bedienungshilfe, und „Zeile nicht gefunden" sieht dann wie „gelöscht"
    // aus. Genau so war die erste Fassung dieser Prüfung blind.
    await expect(dialog)
      .toHaveCount(0, { timeout: 10_000 })
      .catch(async (fehler) => {
        throw new Error(`Löschen abgelehnt: ${await meldungen(page)}\n${fehler.message}`);
      });

    await expect(page.getByRole("cell", { name: LUISA, exact: true })).toHaveCount(0);

    const { count } = await svc
      .from("show_group_dancers")
      .select("id", { count: "exact", head: true })
      .eq("name", LUISA);
    expect(count).toBe(0);
  });

  test("lässt niemanden ohne Anmeldung auf die Liste", async ({ browser }) => {
    const umgebung = await browser.newContext({ locale: "de-DE" });
    const seite = await umgebung.newPage();
    try {
      await gehZu(seite, "/admin/showgruppe");
      await expect(seite).toHaveURL(/\/login/);
    } finally {
      await umgebung.close();
    }
  });
});

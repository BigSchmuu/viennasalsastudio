import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

ladeTestUmgebung();

/**
 * PROJ-110: Der Finanzüberblick.
 *
 * Geprüft wird an einem Zeitraum **weit weg vom Tagesgeschäft** (Mai und Juni
 * 2023) und ausschließlich an eigenen Zeilen: eigene Kurse, eigene Kategorien,
 * eine eigene Ferienwoche. Eine Prüfung, die die Gesamtsumme der Seite gegen
 * eine feste Zahl stellt, wäre falsch, sobald eine andere Suite etwas
 * liegenlässt — diese Datenbank ist keine leere Bühne.
 *
 * Die Einnahmenrechnung selbst (fünf Tabellen, Verteilung, Doppelzählfallen)
 * steht in `PROJ-110-finanzueberblick-db.test.ts`. Hier geht es um den Weg
 * durch die Oberfläche: eintragen, wiederfinden, und dass die Seite nichts
 * behauptet, was sie nicht weiß.
 */

const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const LEHRER = { email: "e2e13-lehrer-a@viennasalsastudio.test", password: "CorrectPassword123!" };

const PRAEFIX = "E2E110E";

/** Die vier Montage im Mai 2023 und im Juni 2023. */
const MONTAGE_MAI = ["2023-05-01", "2023-05-08", "2023-05-15", "2023-05-22"];
const MONTAGE_JUNI = ["2023-06-05", "2023-06-12", "2023-06-19", "2023-06-26"];

const MAI = { von: "2023-05-01", bis: "2023-05-31" };
const JUNI = { von: "2023-06-01", bis: "2023-06-30" };
const DREI_MONATE = { von: "2023-05-01", bis: "2023-07-31" };
/** Ein Ausschnitt, der den Monatsersten nicht enthält. */
const MITTE_MAI = { von: "2023-05-10", bis: "2023-05-20" };
const ZUKUNFT = { von: "2099-01-01", bis: "2099-01-31" };

const MIETE_JE_TERMIN = 25;
const HONORAR_JE_TERMIN = 60;

const KURS_A = `${PRAEFIX} Kurs A`;
const KURS_B = `${PRAEFIX} Kurs ohne Kosten`;
const KURS_C = `${PRAEFIX} Kurs endet früh`;
const KURS_D = `${PRAEFIX} Kurs mit Ferien`;
const KAT_REGEL = `${PRAEFIX} Regel`;
const KAT_EINMAL = `${PRAEFIX} Einmal`;

const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test.use({ locale: "de-DE" });
// Die Prüfungen bauen aufeinander auf: Was die Oberfläche einträgt, liest die
// nächste Prüfung wieder. Parallel gestartet wäre die Reihenfolge Zufall.
test.describe.configure({ mode: "serial" });

let beitragVorher: number | null = null;

/** Die Adresse mit Zeitraum — der Filter steckt in der Adresse (PROJ-17). */
function mitZeitraum(pfad: string, zeitraum: { von: string; bis: string }): string {
  return `${pfad}?from=${zeitraum.von}&to=${zeitraum.bis}`;
}

/**
 * Ein Betrag, wie de-AT ihn schreibt.
 *
 * Als Suchmuster und nicht als Text: Zwischen Zeichen und Zahl steht ein
 * geschuetztes Leerzeichen, und ob die Textpruefung es auf ein gewoehnliches
 * normalisiert, ist nichts, worauf eine Pruefung sich stuetzen sollte.
 */
function betrag(wert: number): RegExp {
  return new RegExp(`€\\s*${wert.toFixed(2).replace(".", ",")}`);
}

/**
 * Der Zeitraum, den „Laufender Monat" herstellt — erster bis letzter Tag des
 * laufenden Monats, dieselbe Rechnung wie `currentMonthPeriod`.
 */
function laufenderMonat(): { von: string; bis: string } {
  const heute = new Date();
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  return {
    von: iso(new Date(heute.getFullYear(), heute.getMonth(), 1)),
    bis: iso(new Date(heute.getFullYear(), heute.getMonth() + 1, 0)),
  };
}

async function raeumeAuf() {
  const { data: kategorien, error: katFehler } = await svc
    .from("expense_categories")
    .select("id")
    .like("name", `${PRAEFIX}%`);
  if (katFehler) throw new Error(`PROJ-110 Kategorien lesen: ${katFehler.message}`);
  const katIds = (kategorien ?? []).map((k) => k.id);
  if (katIds.length > 0) {
    const { error } = await svc.from("expenses").delete().in("category_id", katIds);
    if (error) throw new Error(`PROJ-110 Ausgaben löschen: ${error.message}`);
    const { error: kFehler } = await svc.from("expense_categories").delete().in("id", katIds);
    if (kFehler) throw new Error(`PROJ-110 Kategorien löschen: ${kFehler.message}`);
  }

  // Zuerst die Sätze, deren Kurs schon gelöscht ist: Sie hängen an keiner
  // Kurs-Kennung mehr (PROJ-110, BUG-3) und würden von der Aufräumung über
  // `course_id` nicht gefunden — sie ständen auf der Kurskostenseite still
  // weiter.
  const { error: verwaistFehler } = await svc
    .from("course_costs")
    .delete()
    .is("course_id", null)
    .like("course_name", `${PRAEFIX}%`);
  if (verwaistFehler) throw new Error(`PROJ-110 verwaiste Kurskosten: ${verwaistFehler.message}`);

  const { data: kurse, error: kursFehler } = await svc
    .from("courses")
    .select("id")
    .like("name", `${PRAEFIX}%`);
  if (kursFehler) throw new Error(`PROJ-110 Kurse lesen: ${kursFehler.message}`);
  const kursIds = (kurse ?? []).map((k) => k.id);
  if (kursIds.length > 0) {
    await svc.from("course_costs").delete().in("course_id", kursIds);
    await svc.from("course_schedule").delete().in("course_id", kursIds);
    const { error } = await svc.from("courses").delete().in("id", kursIds);
    if (error) throw new Error(`PROJ-110 Kurse löschen: ${error.message}`);
  }

  const { error: ferienFehler } = await svc
    .from("studio_holidays")
    .delete()
    .like("name", `${PRAEFIX}%`);
  if (ferienFehler) throw new Error(`PROJ-110 Ferien löschen: ${ferienFehler.message}`);

  // Nachsehen statt hoffen: Eine liegengebliebene Zeile verdirbt den nächsten
  // Lauf, und zwar unsichtbar (PROJ-107, 25 verdorbene Prüfungen).
  for (const tabelle of ["expense_categories", "courses", "studio_holidays"] as const) {
    const { count } = await svc
      .from(tabelle)
      .select("id", { count: "exact", head: true })
      .like("name", `${PRAEFIX}%`);
    if (count) throw new Error(`PROJ-110: ${count} Zeilen in ${tabelle} blieben stehen`);
  }
  const { count: verwaist } = await svc
    .from("course_costs")
    .select("id", { count: "exact", head: true })
    .like("course_name", `${PRAEFIX}%`);
  if (verwaist) throw new Error(`PROJ-110: ${verwaist} verwaiste Kurskosten blieben stehen`);
}

async function kursAnlegen(
  name: string,
  raumId: string,
  von: string,
  bis: string
): Promise<string> {
  const { data, error } = await svc
    .from("courses")
    .insert({ name, room_id: raumId, price: 60, runs_from: von, runs_until: bis })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-110 Kurs ${name}: ${error.message}`);
  // weekday 0 = Montag (Konvention des Projekts, siehe src/lib/scheduling/dates.ts)
  const { error: planFehler } = await svc
    .from("course_schedule")
    .insert({ course_id: data!.id, weekday: 0, start_time: "19:00", end_time: "20:00" });
  if (planFehler) throw new Error(`PROJ-110 Stundenplan ${name}: ${planFehler.message}`);
  return data!.id;
}

test.beforeAll(async () => {
  await raeumeAuf();

  // Die festen Daten müssen wirklich Montage sein — ein Tippfehler hier würde
  // sich als Fehler der Anwendung ausgeben.
  for (const tag of [...MONTAGE_MAI, ...MONTAGE_JUNI]) {
    const wochentag = new Date(`${tag}T12:00:00Z`).getUTCDay();
    if (wochentag !== 1) throw new Error(`PROJ-110: ${tag} ist kein Montag`);
  }

  // Fremde Ferien in den Prüffenstern würden Termine wegnehmen. Es gibt keine
  // (nachgesehen am 2026-12-09); kämen welche dazu, sagt es diese Prüfung.
  const { data: ferien, error: ferienFehler } = await svc
    .from("studio_holidays")
    .select("name, starts_on, ends_on")
    .lte("starts_on", "2023-07-31")
    .gte("ends_on", "2023-05-01");
  if (ferienFehler) throw new Error(`PROJ-110 Ferien lesen: ${ferienFehler.message}`);
  if ((ferien ?? []).length > 0) {
    throw new Error(
      `PROJ-110: fremde Ferien im Prüffenster (${JSON.stringify(ferien)}) — Prüffenster verschieben`
    );
  }

  const { data: raum, error: raumFehler } = await svc.from("rooms").select("id").limit(1).single();
  if (raumFehler) throw new Error(`PROJ-110 Raum: ${raumFehler.message}`);

  // Kurs A: vier Termine im Mai. Die Kosten trägt die Oberfläche ein.
  await kursAnlegen(KURS_A, raum!.id, MONTAGE_MAI[0], MONTAGE_MAI[3]);
  // Kurs B: dieselben Termine, nie Kosten hinterlegt.
  await kursAnlegen(KURS_B, raum!.id, MONTAGE_MAI[0], MONTAGE_MAI[3]);
  // Kurs C: endet nach dem zweiten Termin — der Rest des Monats zählt nicht.
  const kursC = await kursAnlegen(KURS_C, raum!.id, MONTAGE_MAI[0], MONTAGE_MAI[1]);
  // Kurs D: vier Termine im Juni, einer davon fällt in eine Ferienwoche.
  const kursD = await kursAnlegen(KURS_D, raum!.id, MONTAGE_JUNI[0], MONTAGE_JUNI[3]);

  for (const kurs of [kursC, kursD]) {
    const { error } = await svc.from("course_costs").insert({
      course_id: kurs,
      rent: MIETE_JE_TERMIN,
      fee: HONORAR_JE_TERMIN,
      valid_from: "2023-01-01",
    });
    if (error) throw new Error(`PROJ-110 Kurskosten: ${error.message}`);
  }

  const { error: fFehler } = await svc.from("studio_holidays").insert({
    name: `${PRAEFIX} Ferienwoche`,
    starts_on: MONTAGE_JUNI[2],
    ends_on: MONTAGE_JUNI[2],
  });
  if (fFehler) throw new Error(`PROJ-110 Ferienwoche: ${fFehler.message}`);

  const { data: einstellung, error: eFehler } = await svc
    .from("show_group_settings")
    .select("fee")
    .eq("only_row", true)
    .single();
  if (eFehler) throw new Error(`PROJ-110 Showgruppen-Beitrag: ${eFehler.message}`);
  beitragVorher = einstellung!.fee === null ? null : Number(einstellung!.fee);
});

test.afterAll(async () => {
  await raeumeAuf();
  // Der Beitrag ist eine einzige, geteilte Zeile — sie muss zurück auf den
  // Stand von vorher, sonst zählt der nächste Lauf fremde Beträge.
  const { error } = await svc
    .from("show_group_settings")
    .update({ fee: beitragVorher })
    .eq("only_row", true);
  if (error) throw new Error(`PROJ-110 Beitrag zurücksetzen: ${error.message}`);
});

async function anmelden(page: Page, konto: { email: string; password: string }) {
  // Wie in PROJ-107/108: Gegen einen frisch gestarteten Entwicklungsserver
  // kann /login mit 404 antworten, solange die Sprachweiche nicht übersetzt ist.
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
  await page.getByLabel("E-Mail").fill(konto.email);
  await page.getByLabel("Passwort").fill(konto.password);
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Einloggen" }).click();
  await zweiteStufeErledigen(page, konto.email);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20_000 });
}

/** Was die Seite gerade meldet — die einzige Spur eines Fehlschlags. */
async function meldungen(page: Page): Promise<string> {
  const texte = await page.locator("[data-sonner-toast], [role='alert']").allInnerTexts();
  const gefuellt = texte.filter((t) => t.trim() !== "");
  return gefuellt.length > 0 ? gefuellt.join(" | ") : "(keine)";
}

async function kategorieAnlegen(page: Page, name: string) {
  await page.getByLabel("Neue Kategorie").fill(name);
  await page.getByRole("button", { name: "Anlegen" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name }), await meldungen(page)).toBeVisible();
}

test.describe("PROJ-110 Finanzüberblick", () => {
  test("führt über das Menü zum Finanzüberblick", async ({ page }) => {
    await anmelden(page, ADMIN);
    // Nicht direkt auf die Adresse springen: Dass es die Seite gibt, sagt
    // nichts darüber, dass man sie auch findet.
    await gehZu(page, "/admin");
    await page.getByRole("link", { name: "Finanzen" }).click();
    await expect(page.getByRole("heading", { name: "Finanzüberblick" })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/finanzen$/);
  });

  test("legt zwei Kategorien an und stellt sie beim Eintragen zur Wahl", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/ausgaben");

    await kategorieAnlegen(page, KAT_REGEL);
    await kategorieAnlegen(page, KAT_EINMAL);

    await page.getByRole("button", { name: "Ausgabe eintragen" }).click();
    const auswahl = page.getByRole("dialog").getByLabel("Kategorie");
    await expect(auswahl.getByRole("option", { name: KAT_REGEL })).toHaveCount(1);
    await expect(auswahl.getByRole("option", { name: KAT_EINMAL })).toHaveCount(1);
  });

  test("trägt Miete und Honorar je Termin für einen Kurs ein", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    const zeile = page.getByRole("row", { name: new RegExp(KURS_A) });
    await expect(zeile).toContainText("keine Kosten hinterlegt");
    await zeile.getByRole("button", { name: "Eintragen" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Miete je Termin").fill(String(MIETE_JE_TERMIN));
    await dialog.getByLabel("Honorar je Termin").fill(String(HONORAR_JE_TERMIN));
    await dialog.getByLabel("gültig ab").fill(MONTAGE_MAI[0]);
    await dialog.getByRole("button", { name: "Speichern" }).click();

    await expect(dialog).toBeHidden({ timeout: 15_000 });
    const danach = page.getByRole("row", { name: new RegExp(KURS_A) });
    await expect(danach, await meldungen(page)).toContainText(betrag(MIETE_JE_TERMIN));
    await expect(danach).toContainText(betrag(HONORAR_JE_TERMIN));
    await expect(danach).toContainText("01.05.2023");
  });

  test("trägt eine einmalige und eine monatliche Ausgabe ein", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/ausgaben");

    await page.getByRole("button", { name: "Ausgabe eintragen" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel("Kategorie").selectOption({ label: KAT_EINMAL });
    await dialog.getByLabel("Betrag").fill("42");
    await dialog.getByLabel("Fälligkeit").selectOption("einmalig");
    await dialog.getByLabel("Datum").fill("2023-05-15");
    await dialog.getByLabel("Notiz").fill(`${PRAEFIX} Anschaffung`);
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    await page.getByRole("button", { name: "Ausgabe eintragen" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Kategorie").selectOption({ label: KAT_REGEL });
    await dialog.getByLabel("Betrag").fill("10");
    await dialog.getByLabel("Fälligkeit").selectOption("monatlich");
    await dialog.getByLabel("gültig ab").fill("2023-05-01");
    await dialog.getByLabel("Fälligkeitstag").fill("1");
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    const regel = page.getByRole("row", { name: new RegExp(KAT_REGEL) });
    await expect(regel, await meldungen(page)).toContainText("monatlich");
    await expect(regel).toContainText("am 1., ab 01.05.2023");
    const einmal = page.getByRole("row", { name: new RegExp(KAT_EINMAL) });
    await expect(einmal).toContainText("einmalig");
    await expect(einmal).toContainText("15.05.2023");
  });

  test("rechnet Miete und Honorar aus den Terminen des Kurses", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", MAI));

    const zeile = page.getByRole("row", { name: new RegExp(KURS_A) });
    // Vier Montage im Mai, 25 € Miete und 60 € Honorar je Termin.
    await expect(zeile).toContainText(betrag(4 * MIETE_JE_TERMIN));
    await expect(zeile).toContainText(betrag(4 * HONORAR_JE_TERMIN));
  });

  test("zählt nur die Termine bis zum Kursende", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", MAI));

    // Kurs C endet am zweiten Montag — die beiden Montage danach zählen nicht.
    const zeile = page.getByRole("row", { name: new RegExp(KURS_C) });
    await expect(zeile).toContainText(betrag(2 * MIETE_JE_TERMIN));
    await expect(zeile).toContainText(betrag(2 * HONORAR_JE_TERMIN));
  });

  test("lässt einen Ferientermin nichts kosten", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", JUNI));

    // Vier Montage im Juni, einer in den Ferien: drei zählen.
    const zeile = page.getByRole("row", { name: new RegExp(KURS_D) });
    await expect(zeile).toContainText(betrag(3 * MIETE_JE_TERMIN));
    await expect(zeile).toContainText(betrag(3 * HONORAR_JE_TERMIN));
  });

  test("kennzeichnet einen Kurs ohne hinterlegte Kosten statt 0 € zu zeigen", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", MAI));

    const zeile = page.getByRole("row", { name: new RegExp(KURS_B) });
    await expect(zeile).toHaveCount(1);
    await expect(zeile).toContainText("keine Kosten hinterlegt");
    // Spalte 4 ist Miete, Spalte 5 Honorar (1 Kurs, 2 Termine, 3 Einnahmen).
    // Dort steht ein Strich und keine Null: Ein Kurs ohne hinterlegte Kosten
    // ist etwas anderes als ein Kurs, der nichts kostet.
    const zellen = zeile.getByRole("cell");
    await expect(zellen.nth(3)).toHaveText("—");
    await expect(zellen.nth(4)).toHaveText("—");
    // Spalte 6 ist das Ergebnis. Stand dort die Einnahme, behauptete die Zeile
    // reinen Gewinn für einen Kurs, über dessen Kosten nichts bekannt ist
    // (BUG-1 aus dem ersten QA-Lauf, behoben am 2026-12-09).
    await expect(zellen.nth(5)).toHaveText("—");
    // Und die Summenzeile sagt selbst, dass sie zu gut ist.
    await expect(page.getByText(/fehlen die Kosten/)).toBeVisible();

    // Unvollständige Zeilen stehen oben. Sortiert allein nach Ergebnis landete
    // dieser Kurs am profitabelsten Ende — genau dort, wo der Betreiber nach
    // seinen besten Kursen sucht.
    const zeilen = await page.getByRole("row").allInnerTexts();
    const platzB = zeilen.findIndex((t) => t.includes(KURS_B));
    const platzA = zeilen.findIndex((t) => t.includes(KURS_A));
    expect(platzB, `${KURS_B} fehlt in der Liste`).toBeGreaterThan(-1);
    expect(platzA, `${KURS_A} fehlt in der Liste`).toBeGreaterThan(-1);
    expect(platzB, "Der Kurs ohne hinterlegte Kosten steht nicht oben").toBeLessThan(platzA);
  });

  test("zeigt Einnahmen, Ausgaben und Ergebnis für den Zeitraum", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", MAI));

    await expect(page.getByText("Einnahmen im Zeitraum", { exact: true })).toBeVisible();
    await expect(page.getByText("Ausgaben im Zeitraum", { exact: true })).toBeVisible();
    // Nicht auf das Wort „Ergebnis“: Es steht auch als Spaltenkopf in der
    // Kursliste. Die Kachel erkennt man an ihrer Unterzeile.
    await expect(
      page.getByText(/(Einnahmen über Ausgaben|Ausgaben über Einnahmen)/)
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Einnahmen je Art" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Ausgaben je Kategorie" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Je Kurs" })).toBeVisible();

    // Die eigenen Zeilen in der Aufschlüsselung: 42 € einmalig, 10 € Regel.
    await expect(page.getByTestId(`ausgabe-${KAT_EINMAL}`)).toContainText(betrag(42));
    await expect(page.getByTestId(`ausgabe-${KAT_REGEL}`)).toContainText(betrag(10));
  });

  test("zählt einen monatlichen Posten in jedem Monat seiner Gültigkeit", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", DREI_MONATE));

    // Mai, Juni, Juli: dreimal 10 €.
    await expect(page.getByTestId(`ausgabe-${KAT_REGEL}`)).toContainText(betrag(30));
  });

  test("zählt einen Posten nicht, wenn sein Fälligkeitstag nicht im Zeitraum liegt", async ({
    page,
  }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", MITTE_MAI));

    // Fällig am 1., der Ausschnitt beginnt am 10.: zählt hier nicht.
    await expect(page.getByTestId(`ausgabe-${KAT_REGEL}`)).toHaveCount(0);
    // Der einmalige Posten vom 15. liegt drin — sonst wäre die Seite leer und
    // die Prüfung oben würde nichts aussagen.
    await expect(page.getByTestId(`ausgabe-${KAT_EINMAL}`)).toContainText(betrag(42));
  });

  test("wechselt den Zeitraum über den Filter", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", MAI));
    await expect(page.getByTestId(`ausgabe-${KAT_EINMAL}`)).toContainText(betrag(42));

    // Warten, bis React die Seite übernommen hat. Die Felder des Filters sind
    // gesteuerte Felder: Wird eines vor der Hydration gefüllt, setzt React es
    // beim Übernehmen auf den Ausgangswert zurück — und der Test schickt dann
    // einen Zeitraum ab, den niemand eingetragen hat. Auf WebKit ist genau das
    // passiert (QA 2026-12-09).
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    await page.getByLabel("Von").fill(MITTE_MAI.von);
    await page.getByLabel("Bis").fill(MITTE_MAI.bis);
    // Erst prüfen, dass wirklich drinsteht, was eingetragen wurde.
    await expect(page.getByLabel("Von")).toHaveValue(MITTE_MAI.von);
    await expect(page.getByLabel("Bis")).toHaveValue(MITTE_MAI.bis);
    await page.getByRole("button", { name: "Anwenden" }).click();

    await expect(page).toHaveURL(new RegExp(`from=${MITTE_MAI.von}`), { timeout: 15_000 });
    await expect(page.getByTestId(`ausgabe-${KAT_REGEL}`), await meldungen(page)).toHaveCount(0);

    // „Laufender Monat" wechselt nur die Adresse. Die Felder blieben dabei auf
    // dem alten Zeitraum stehen, und der nächste Klick auf „Anwenden" sprang
    // ungewollt dorthin zurück (BUG-2 aus dem ersten QA-Lauf, behoben am
    // 2026-12-09 — der Fehler steckte seit PROJ-17 in allen fünf Seiten mit
    // diesem Filter).
    await page.getByRole("button", { name: "Laufender Monat" }).click();
    await expect(page).not.toHaveURL(/from=/, { timeout: 15_000 });
    const jetzt = laufenderMonat();
    await expect(page.getByLabel("Von")).toHaveValue(jetzt.von);
    await expect(page.getByLabel("Bis")).toHaveValue(jetzt.bis);
  });

  test("stellt eine stillgelegte Kategorie nicht mehr zur Wahl, zeigt sie aber weiter", async ({
    page,
  }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/ausgaben");

    const eintrag = page.getByRole("listitem").filter({ hasText: KAT_EINMAL });
    await eintrag.getByRole("button", { name: "Stilllegen" }).click();
    await expect(eintrag, await meldungen(page)).toContainText("stillgelegt");

    await page.getByRole("button", { name: "Ausgabe eintragen" }).click();
    const auswahl = page.getByRole("dialog").getByLabel("Kategorie");
    await expect(auswahl.getByRole("option", { name: new RegExp(`^${KAT_EINMAL}$`) })).toHaveCount(0);
    await page.getByRole("button", { name: "Abbrechen" }).click();

    // In der Aufschlüsselung des alten Zeitraums steht sie weiter.
    await gehZu(page, mitZeitraum("/admin/finanzen", MAI));
    await expect(page.getByTestId(`ausgabe-${KAT_EINMAL}`)).toContainText(betrag(42));
  });

  test("zeigt für einen Zeitraum in der Zukunft keinen Vergleich", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", ZUKUNFT));

    await expect(page.getByText("Dieser Zeitraum liegt in der Zukunft")).toBeVisible();
    await expect(page.getByText("Einnahmen im Zeitraum", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Je Kurs" })).toHaveCount(0);
  });

  test("nennt auf dem Dashboard denselben Betrag wie der Überblick", async ({ page }) => {
    await anmelden(page, ADMIN);

    await gehZu(page, mitZeitraum("/admin/finanzen", MAI));
    const imUeberblick = await page
      .getByText("Einnahmen im Zeitraum", { exact: true })
      .locator("xpath=following-sibling::*")
      .first()
      .innerText();

    await gehZu(page, mitZeitraum("/admin", MAI));
    const aufDemDashboard = await page
      .getByText("Einnahmen im Zeitraum", { exact: true })
      .locator("xpath=following-sibling::*")
      .first()
      .innerText();

    expect(aufDemDashboard.trim()).not.toBe("—");
    expect(aufDemDashboard.trim()).toBe(imUeberblick.trim());
    // Und die Kachel nennt die beiden Wege getrennt.
    await expect(page.getByText(/Lastschrift .* · Barzahlung /)).toBeVisible();
  });

  test("hält den Beitrag der Showgruppe fest", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/showgruppe");

    await page.getByLabel("Beitrag je Zyklus").fill("25");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByText("Der Beitrag ist gespeichert"), await meldungen(page)).toBeVisible({
      timeout: 15_000,
    });

    await gehZu(page, "/admin/showgruppe");
    await expect(page.getByLabel("Beitrag je Zyklus")).toHaveValue("25");
  });

  test("zeigt eingegebenes Markup als Text und führt es nicht aus", async ({ page }) => {
    // Rotes Team: Der Kategoriename landet in der Aufschlüsselung, in der
    // Auswahlliste und in einer Testkennung. Käme er als Markup durch, wäre
    // das eine Lücke, die jeder Admin-Besuch auslöst.
    const boshaft = `${PRAEFIX} <img src=x onerror=alert(1)>`;

    // Der direkte Beweis: Würde das Markup ausgeführt, käme ein Dialog. Der
    // Zähler steht vor dem Aufruf, damit auch ein Dialog beim ersten Rendern
    // auffällt.
    let dialoge = 0;
    page.on("dialog", async (dialog) => {
      dialoge += 1;
      await dialog.dismiss();
    });

    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/ausgaben");

    await kategorieAnlegen(page, boshaft);

    // Der Name steht als Text da — nicht als Element.
    await expect(page.getByRole("listitem").filter({ hasText: boshaft })).toBeVisible();
    expect(await page.locator("img[src='x']").count()).toBe(0);

    // Und auch dort, wo er ein zweites Mal erscheint: in der Auswahlliste.
    await page.getByRole("button", { name: "Ausgabe eintragen" }).click();
    await expect(
      page.getByRole("dialog").getByLabel("Kategorie").getByRole("option", { name: boshaft })
    ).toHaveCount(1);
    expect(await page.locator("img[src='x']").count()).toBe(0);

    expect(dialoge, "Das eingegebene Markup wurde ausgeführt").toBe(0);
  });

  test("behält die Kostensätze eines gelöschten Kurses, mit dem Kursnamen", async ({
    page,
  }) => {
    // Ein eigener Kurs: Die vier Kurse der Fixtures brauchen die anderen
    // Prüfungen noch. Dieser hier darf gelöscht werden.
    const name = `${PRAEFIX} Kurs gelöscht`;
    const { data: raum, error: raumFehler } = await svc
      .from("rooms")
      .select("id")
      .limit(1)
      .single();
    expect(raumFehler, raumFehler?.message).toBeNull();
    const kursId = await kursAnlegen(name, raum!.id, MONTAGE_MAI[0], MONTAGE_MAI[3]);
    const { error: satzFehler } = await svc.from("course_costs").insert({
      course_id: kursId,
      rent: MIETE_JE_TERMIN,
      fee: HONORAR_JE_TERMIN,
      valid_from: "2023-01-01",
    });
    expect(satzFehler, satzFehler?.message).toBeNull();

    const { error: loeschFehler } = await svc.from("courses").delete().eq("id", kursId);
    expect(loeschFehler, loeschFehler?.message).toBeNull();

    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    // Der Satz ist geblieben und weiß, zu welchem Kurs er gehörte.
    const zeile = page.getByRole("row").filter({ hasText: name });
    await expect(zeile, await meldungen(page)).toHaveCount(1);
    // Genau dieser Text, nicht als Teilstueck: Der Fixture-Kurs heisst
    // „E2E110E Kurs geloescht“ und enthaelt damit selbst, was auf dem Abzeichen
    // steht. Ohne exact trifft der Locator beide und bricht ab.
    await expect(zeile.getByText("Kurs gelöscht", { exact: true })).toBeVisible();
    await expect(zeile).toContainText(betrag(MIETE_JE_TERMIN));
    await expect(zeile).toContainText(betrag(HONORAR_JE_TERMIN));

    // Und die Seite sagt, was das für die Summen heißt.
    await expect(page.getByText(/liegen noch Kostensätze/)).toBeVisible();

    // Einzutragen ist an einem Kurs, den es nicht mehr gibt, nichts.
    await zeile.getByRole("button", { name: "Sätze ansehen" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Miete je Termin (€)")).toHaveCount(0);
    await expect(dialog).toContainText(betrag(MIETE_JE_TERMIN));

    // Aufgeräumt wird über die Oberfläche — das ist zugleich der Beweis, dass
    // sich die Aufzeichnung entfernen lässt, wenn sie nicht mehr gebraucht wird.
    await dialog.getByRole("button", { name: "Entfernen" }).click();
    await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(0, {
      timeout: 15_000,
    });
    await expect(page.getByText(/liegen noch Kostensätze/)).toHaveCount(0);
  });

  test("weist eine Lehrkraft ab", async ({ page }) => {
    await anmelden(page, LEHRER);
    await gehZu(page, "/admin/finanzen");
    await page.waitForLoadState("networkidle");

    expect(page.url()).not.toContain("/admin/finanzen");
    await expect(page.getByRole("heading", { name: "Finanzüberblick" })).toHaveCount(0);
  });

  test("weist einen nicht angemeldeten Besucher zur Anmeldung", async ({ page }) => {
    await gehZu(page, "/admin/finanzen/kurskosten");
    await page.waitForLoadState("networkidle");

    expect(page.url()).toContain("/login");
    await expect(page.getByText("Honorar je Termin")).toHaveCount(0);
  });
});

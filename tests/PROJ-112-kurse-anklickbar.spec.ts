import { test, expect, type Page, type Locator } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

ladeTestUmgebung();

/**
 * PROJ-112: Kurse anklickbar — von der Zahl zum Kurs.
 *
 * Geprüft wird an **zwei gleichnamigen Kursen** — der Fall, um den es geht —
 * und an eigenen Zeilen in einem Zeitraum weit weg vom Tagesgeschäft (März
 * 2023). Eine Prüfung gegen die Gesamtzahlen der Seite wäre falsch: Diese
 * Datenbank ist keine leere Bühne.
 *
 * Die kleinen Funktionen (`kursangabenText`, `kursAdresse`) und das Verhalten
 * des Bausteins stehen in `src/components/admin/kurshinweis.test.tsx`. Hier
 * geht es um den Weg durch die Oberfläche: dass der Link wirklich in einem
 * neuen Tab öffnet, dass der Sprung bei der richtigen Zeile landet, dass die
 * Hervorhebung zu sehen ist, dass ein beendeter Kurs über den Link sichtbar
 * wird — und dass der eingetippte Preis im Bestätigen-Dialog einen Klick auf
 * den Kurslink überlebt.
 */

const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const LEHRER = { email: "e2e13-lehrer-a@viennasalsastudio.test", password: "CorrectPassword123!" };

const PRAEFIX = "E2E112";
const NAME_GLEICH = `${PRAEFIX} Gleicher Name`;
const NAME_OHNE_PLAN = `${PRAEFIX} Kurs ohne Stundenplan`;
const NAME_GELOESCHT = `${PRAEFIX} Geloeschter Kurs`;
/** Die Notiz, an der die Buchung dieser Prüfung erkennbar ist. */
const KENNUNG = "PROJ112-Pruefung";

/** März 2023: Montage am 6./13./20./27., Mittwoche am 1./8./15./22./29. */
const MAERZ = { von: "2023-03-01", bis: "2023-03-31" };
const MAERZ_UND_APRIL = { von: "2023-03-01", bis: "2023-04-30" };

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

test.use({ locale: "de-DE" });
test.describe.configure({ mode: "serial" });

let kursMontag = "";
let kursMittwoch = "";
let kursOhnePlan = "";
let raumA = "";
let raumB = "";
let kundeId = "";

/** Die Adresse mit Zeitraum — der Filter steckt in der Adresse (PROJ-17). */
function mitZeitraum(pfad: string, zeitraum: { von: string; bis: string }): string {
  return `${pfad}?from=${zeitraum.von}&to=${zeitraum.bis}`;
}

async function raeumeAuf() {
  await svc.from("course_bookings").delete().eq("note", KENNUNG);

  const { data: kurse, error: kursFehler } = await svc
    .from("courses")
    .select("id")
    .like("name", `${PRAEFIX}%`);
  if (kursFehler) throw new Error(`PROJ-112 Kurse lesen: ${kursFehler.message}`);
  const kursIds = (kurse ?? []).map((k) => k.id);
  if (kursIds.length > 0) {
    // Zuerst die Kosten: `course_costs.course_id` ist seit PROJ-110/BUG-3 auf
    // „on delete set null“ — ein Kurs, der mit Kostenzeile gelöscht wird,
    // hinterlässt sonst genau die verwaiste Zeile, die diese Suite danach
    // nicht mehr findet.
    await svc.from("course_costs").delete().in("course_id", kursIds);
    await svc.from("course_bookings").delete().in("course_id", kursIds);
    await svc.from("course_schedule").delete().in("course_id", kursIds);
    const { error } = await svc.from("courses").delete().in("id", kursIds);
    if (error) throw new Error(`PROJ-112 Kurse löschen: ${error.message}`);
  }

  const { error: verwaistFehler } = await svc
    .from("course_costs")
    .delete()
    .is("course_id", null)
    .like("course_name", `${PRAEFIX}%`);
  if (verwaistFehler) throw new Error(`PROJ-112 verwaiste Kurskosten: ${verwaistFehler.message}`);

  // Nachsehen statt hoffen: Eine liegengebliebene Zeile verdirbt den nächsten
  // Lauf, und zwar unsichtbar (PROJ-107, 25 verdorbene Prüfungen).
  const { count: resteKurse } = await svc
    .from("courses")
    .select("id", { count: "exact", head: true })
    .like("name", `${PRAEFIX}%`);
  if (resteKurse) throw new Error(`PROJ-112: ${resteKurse} Kurse blieben stehen`);
  const { count: resteKosten } = await svc
    .from("course_costs")
    .select("id", { count: "exact", head: true })
    .like("course_name", `${PRAEFIX}%`);
  if (resteKosten) throw new Error(`PROJ-112: ${resteKosten} verwaiste Kurskosten blieben stehen`);
  const { count: resteBuchungen } = await svc
    .from("course_bookings")
    .select("id", { count: "exact", head: true })
    .eq("note", KENNUNG);
  if (resteBuchungen) throw new Error(`PROJ-112: ${resteBuchungen} Buchungen blieben stehen`);
}

async function kursAnlegen(
  name: string,
  raumId: string,
  zeitraum: { von: string; bis: string },
  plan: { wochentag: number; beginn: string } | null,
  level: string | null = null
): Promise<string> {
  const { data, error } = await svc
    .from("courses")
    .insert({
      name,
      room_id: raumId,
      price: 60,
      runs_from: zeitraum.von,
      runs_until: zeitraum.bis,
      level,
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-112 Kurs ${name}: ${error.message}`);
  if (plan) {
    // weekday 0 = Montag (Konvention des Projekts, src/lib/constants/weekdays.ts)
    const { error: planFehler } = await svc.from("course_schedule").insert({
      course_id: data!.id,
      weekday: plan.wochentag,
      start_time: plan.beginn,
      end_time: "21:30",
    });
    if (planFehler) throw new Error(`PROJ-112 Stundenplan ${name}: ${planFehler.message}`);
  }
  return data!.id;
}

test.beforeAll(async ({}, pruefinfo) => {
  pruefinfo.setTimeout(180_000);
  // Den Entwicklungsserver einmal vorab /login uebersetzen lassen.
  //
  // Auf WebKit dauerte das beim ersten Aufruf laenger als die drei
  // Anmeldeversuche einer Pruefung zusammen (49,6 s im Lauf vom 2026-12-09).
  // Die erste Pruefung der Datei scheiterte dann an der Anlaufzeit des Servers
  // und nicht an ihrem Gegenstand — ein wechselnder Fehlschlag, der nach einem
  // Fehler im Code aussieht. Die Wartezeit gehoert deshalb hierher.
  const basis = String(pruefinfo.project.use.baseURL ?? "http://localhost:3100");
  try {
    await fetch(`${basis}/login`, { signal: AbortSignal.timeout(150_000) });
  } catch {
    // Macht nichts: Scheitert der Vorablauf, versucht es die Anmeldung erneut.
  }

  await raeumeAuf();

  // Zwei Räume mit **verschiedenen** Namen. Die Testdatenbank hat zwei Räume
  // namens „Saal 1 (Groß)“ — eine Prüfung, die den Raumnamen als Unterscheidung
  // behauptet, wäre mit ihnen keine.
  const { data: raeume, error: raumFehler } = await svc
    .from("rooms")
    .select("id, name")
    .order("name", { ascending: true });
  if (raumFehler) throw new Error(`PROJ-112 Räume: ${raumFehler.message}`);
  const eindeutig = (raeume ?? []).filter(
    (r) => (raeume ?? []).filter((a) => a.name === r.name).length === 1
  );
  if (eindeutig.length < 2) {
    throw new Error("PROJ-112: zwei Räume mit verschiedenen Namen gebraucht");
  }
  raumA = eindeutig[0].name;
  raumB = eindeutig[1].name;

  // Fremde Ferien im Prüffenster würden Termine wegnehmen — und damit den Kurs
  // aus der Kursliste des Finanzüberblicks.
  const { data: ferien, error: ferienFehler } = await svc
    .from("studio_holidays")
    .select("name, starts_on, ends_on")
    .lte("starts_on", MAERZ.bis)
    .gte("ends_on", MAERZ.von);
  if (ferienFehler) throw new Error(`PROJ-112 Ferien lesen: ${ferienFehler.message}`);
  if ((ferien ?? []).length > 0) {
    throw new Error(`PROJ-112: fremde Ferien im Prüffenster (${JSON.stringify(ferien)})`);
  }

  // Die beiden gleichnamigen Kurse — der Fall, um den es in PROJ-112 geht.
  kursMontag = await kursAnlegen(
    NAME_GLEICH,
    eindeutig[0].id,
    MAERZ,
    { wochentag: 0, beginn: "18:00" },
    // Ein Level, damit der Levelfilter ihn ausschliessen kann (BUG-1).
    "beginner"
  );
  kursMittwoch = await kursAnlegen(NAME_GLEICH, eindeutig[1].id, MAERZ, {
    wochentag: 2,
    beginn: "20:30",
  });
  // Ein Kurs ohne Stundenplanzeile. Kein Sonderfall: 30 von 57 Kursen der
  // Testdatenbank haben keine (nachgesehen am 2026-12-09).
  kursOhnePlan = await kursAnlegen(NAME_OHNE_PLAN, eindeutig[0].id, MAERZ, null);

  // Ein Kurs, der gelöscht wird und seine Kostenzeile hinterlässt
  // (PROJ-110, BUG-3). Dort darf kein Link stehen: Es gibt kein Ziel mehr.
  const wegwerf = await kursAnlegen(NAME_GELOESCHT, eindeutig[0].id, MAERZ, {
    wochentag: 0,
    beginn: "19:00",
  });
  const { error: kostenFehler } = await svc
    .from("course_costs")
    .insert({ course_id: wegwerf, rent: 25, fee: 60, valid_from: "2023-01-01" });
  if (kostenFehler) throw new Error(`PROJ-112 Kurskosten: ${kostenFehler.message}`);
  const { error: loeschFehler } = await svc.from("courses").delete().eq("id", wegwerf);
  if (loeschFehler) throw new Error(`PROJ-112 Kurs löschen: ${loeschFehler.message}`);

  // Ein Kunde, der in keiner anderen Testdatei bearbeitet wird (dieselbe Wahl
  // wie PROJ-48: namentlich, nicht über ein Muster).
  const { data: profil, error: profilFehler } = await svc
    .from("profiles")
    .select("id")
    .eq("full_name", "E2E14 Filler")
    .single();
  if (profilFehler) throw new Error(`PROJ-112 Testkunde fehlt: ${profilFehler.message}`);
  kundeId = profil!.id;

  const { error: buchungFehler } = await svc.from("course_bookings").insert({
    customer_id: kundeId,
    course_id: kursMontag,
    type: "regular",
    status: "open",
    chosen_date: "2029-06-01",
    desired_plan: "single_course",
    price: 40,
    note: KENNUNG,
  });
  if (buchungFehler) throw new Error(`PROJ-112 Buchung: ${buchungFehler.message}`);
});

test.afterAll(raeumeAuf);

async function anmelden(page: Page, konto: { email: string; password: string }) {
  // Wie in PROJ-107/108/110: Gegen einen frisch gestarteten Entwicklungsserver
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

/**
 * Die Zeile eines der beiden gleichnamigen Kurse — erkennbar nur an den
 * Angaben. Genau das ist der Punkt des Features.
 */
function zeileMitAngaben(page: Page, angaben: string): Locator {
  return page
    .getByRole("row")
    .filter({ hasText: NAME_GLEICH })
    .filter({ hasText: angaben });
}

/** Der Kurslink samt Angabenzeile, wie der Baustein ihn rendert. */
function kurslink(bereich: Page | Locator, name: string, angaben?: string): Locator {
  const link = bereich.getByRole("link", { name: new RegExp(name) });
  return angaben ? link.filter({ hasText: angaben }) : link;
}

/** Der neue Tab, den ein Klick auf den Kurslink öffnet. */
async function neuerTab(page: Page, link: Locator): Promise<Page> {
  const [tab] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  await tab.waitForLoadState("domcontentloaded");
  return tab;
}

/** Die Umrandung, mit der die Kursverwaltung die genannte Zeile hervorhebt. */
async function umrandung(zeile: Locator): Promise<string> {
  return zeile.evaluate((el) => getComputedStyle(el).outlineWidth);
}

test.describe("PROJ-112 Kurse anklickbar", () => {
  test("unterscheidet zwei gleichnamige Kurse an Wochentag, Beginn und Raum", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    // Zwei Zeilen, ein Name — und trotzdem auseinanderzuhalten.
    await expect(page.getByRole("row").filter({ hasText: NAME_GLEICH })).toHaveCount(2);
    await expect(zeileMitAngaben(page, `Montag · 18:00 · ${raumA}`), await meldungen(page)).toHaveCount(1);
    await expect(zeileMitAngaben(page, `Mittwoch · 20:30 · ${raumB}`)).toHaveCount(1);

    // Und jede führt zu ihrem eigenen Kurs, nicht beide zum selben.
    await expect(kurslink(page, NAME_GLEICH, "Montag · 18:00")).toHaveAttribute(
      "href",
      `/admin/kurse?kurs=${kursMontag}#kurs-${kursMontag}`
    );
    await expect(kurslink(page, NAME_GLEICH, "Mittwoch · 20:30")).toHaveAttribute(
      "href",
      `/admin/kurse?kurs=${kursMittwoch}#kurs-${kursMittwoch}`
    );
  });

  test("behauptet nichts über einen Kurs ohne Stundenplanzeile", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    const zeile = page.getByRole("row").filter({ hasText: NAME_OHNE_PLAN });
    await expect(zeile, await meldungen(page)).toHaveCount(1);
    // Der Raum ist bekannt, Wochentag und Beginn nicht. Dann steht nur der Raum
    // da — kein Strich, keine erfundene Uhrzeit, kein „—“ als Wochentag.
    const link = kurslink(zeile, NAME_OHNE_PLAN);
    await expect(link).toContainText(raumA);
    await expect(link).not.toContainText("·");
    await expect(link).not.toContainText("—");
  });

  test("öffnet den Kurs in einem neuen Tab und lässt die Seite stehen", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    const tab = await neuerTab(page, kurslink(page, NAME_GLEICH, "Montag · 18:00"));

    // Die Seite, auf der man war, ist noch da.
    await expect(page).toHaveURL(/\/admin\/finanzen\/kurskosten$/);
    await expect(page.getByRole("heading", { name: "Kurskosten" })).toBeVisible();
    expect(tab.url()).toContain(`kurs=${kursMontag}`);
    await tab.close();
  });

  test("hebt die genannte Zeile hervor und springt sie an", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    const tab = await neuerTab(page, kurslink(page, NAME_GLEICH, "Montag · 18:00"));
    const zeile = tab.locator(`#kurs-${kursMontag}`);

    await expect(zeile).toBeVisible();
    // Angesprungen: Der Kurs ist als letzter angelegt und steht weit unten.
    // Stünde er nur in der Liste, ohne Sprung, wäre er nicht im Bild.
    await expect(zeile).toBeInViewport();
    // Und die Hervorhebung ist wirklich zu sehen, nicht nur im Klassennamen.
    //
    // Verglichen wird mit einer beliebigen anderen Zeile der Liste. Zuerst
    // stand hier der gleichnamige Mittwochskurs — den zeigt die Liste aber zu
    // Recht nicht: Er ist beendet und nicht der genannte. Die Ausnahme gilt
    // eben nur dem einen Kurs.
    const andere = tab.locator(`tbody tr:not([id="kurs-${kursMontag}"])`).first();
    expect(await umrandung(zeile)).toBe("2px");
    expect(await umrandung(andere)).not.toBe("2px");
    await tab.close();
  });

  test("zeigt den genannten Kurs, obwohl er beendet ist — ohne den Filter umzulegen", async ({
    page,
  }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    const tab = await neuerTab(page, kurslink(page, NAME_GLEICH, "Montag · 18:00"));

    // Der Kurs lief im März 2023, ist also beendet und vom Filter verborgen.
    await expect(tab.locator(`#kurs-${kursMontag}`)).toBeVisible();
    // Der Schalter steht trotzdem noch auf „beendete verbergen“ — gezeigt wird
    // die Ausnahme, nicht ein umgelegter Schalter. Ein aus der Adresse
    // abgeleiteter Schalterzustand veraltete beim nächsten Klick (BUG-2 zu
    // PROJ-110), und genau das soll hier nicht passieren.
    await expect(tab.getByRole("button", { name: /^Beendete anzeigen/ })).toBeVisible();
    // Die Ausnahme gilt nur dem genannten Kurs: ein anderer beendeter Kurs
    // bleibt verborgen.
    await expect(tab.locator(`#kurs-${kursOhnePlan}`)).toHaveCount(0);
    await tab.close();
  });

  test("meldet einen Kurs, den es nicht mehr gibt, statt eine leere Seite zu zeigen", async ({
    page,
  }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/kurse?kurs=00000000-0000-0000-0000-000000000000");

    await expect(page.getByText(/Den aufgerufenen Kurs gibt es nicht mehr/)).toBeVisible();
    // Keine leere Seite: Die Liste öffnet normal, mit ihren Kursen.
    //
    // Geprüft an der Liste selbst und nicht an den Kursen dieser Suite: Die
    // sind beendet und vom Filter verborgen — und der aufgerufene Kurs, dem
    // die Ausnahme gelten würde, ist hier gerade der, den es nicht gibt.
    await expect(page.getByRole("button", { name: "Neuer Kurs" })).toBeVisible();
    await expect(page.getByText("Keine Kurse gefunden.")).toHaveCount(0);
    await expect(page.locator("tbody tr").first()).toBeVisible();
  });

  test("lässt den Namen eines gelöschten Kurses ohne Link", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    const zeile = page.getByRole("row").filter({ hasText: NAME_GELOESCHT });
    await expect(zeile, await meldungen(page)).toHaveCount(1);
    await expect(zeile).toContainText("Kurs gelöscht");
    // Kein Link: Es gibt kein Ziel mehr. Das Abzeichen sagt es schon.
    await expect(zeile.getByRole("link", { name: new RegExp(NAME_GELOESCHT) })).toHaveCount(0);
    await expect(zeile).toContainText(NAME_GELOESCHT);
  });

  test("nennt die Angaben auch im Kurskosten-Dialog", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/finanzen/kurskosten");

    await zeileMitAngaben(page, `Mittwoch · 20:30 · ${raumB}`)
      .getByRole("button", { name: /^(Eintragen|Ändern)$/ })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(`Kosten für ${NAME_GLEICH}`)).toBeVisible();
    // Ohne die Angaben wäre im Dialog nicht zu sagen, welcher der beiden
    // gleichnamigen Kurse hier einen Satz bekommt.
    await expect(dialog.getByText(`Mittwoch · 20:30 · ${raumB}`)).toBeVisible();
  });

  test("macht den Kurs in der Buchungsanfrage anklickbar", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/buchungen");

    const zeile = page.locator("tr").filter({ hasText: KENNUNG });
    await expect(zeile, await meldungen(page)).toHaveCount(1);
    const link = kurslink(zeile, NAME_GLEICH);
    await expect(link).toContainText(`Montag · 18:00 · ${raumA}`);
    await expect(link).toHaveAttribute(
      "href",
      `/admin/kurse?kurs=${kursMontag}#kurs-${kursMontag}`
    );
  });

  test("behält den eingetippten Preis, wenn im Bestätigen-Dialog der Kurs geöffnet wird", async ({
    page,
  }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/buchungen");

    const zeile = page.locator("tr").filter({ hasText: KENNUNG });
    await zeile.getByRole("button", { name: "Bestätigen" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Abo anlegen und Buchung bestätigen")).toBeVisible();
    // Gesteuerte Felder: vor der Hydration gefüllt, setzt React sie zurück.
    await page.waitForTimeout(800);
    await dialog.locator("#sub-price").fill("77.77");
    await expect(dialog.locator("#sub-price")).toHaveValue("77.77");

    const tab = await neuerTab(page, kurslink(dialog, NAME_GLEICH));

    // Der Dialog steht noch offen, und der Preis steht noch drin. Im selben Tab
    // zu wechseln hätte beides mitgenommen.
    await expect(dialog.getByText("Abo anlegen und Buchung bestätigen")).toBeVisible();
    await expect(dialog.locator("#sub-price"), await meldungen(page)).toHaveValue("77.77");
    expect(tab.url()).toContain(`kurs=${kursMontag}`);
    await tab.close();
  });

  test("ergänzt die Kursnamen auch in der Stapel-Vorschau", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/buchungen");

    const zeile = page.locator("tr").filter({ hasText: KENNUNG });
    await zeile.getByRole("checkbox").check();
    await page
      .getByRole("group", { name: "Stapelaktionen" })
      .getByRole("button", { name: "Bestätigen" })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/Buchung(en)? bestätigen$/)).toBeVisible();
    const link = kurslink(dialog, NAME_GLEICH);
    await expect(link, await meldungen(page)).toContainText(`Montag · 18:00 · ${raumA}`);
    await expect(link).toHaveAttribute("href", `/admin/kurse?kurs=${kursMontag}#kurs-${kursMontag}`);

    // Nicht bestätigen: Die Prüfung soll kein Abo hinterlassen.
    await dialog.getByRole("button", { name: "Abbrechen" }).click();
  });

  test("zeigt Angaben und Link im Finanzüberblick, auch nach einem Wechsel des Zeitraums", async ({
    page,
  }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, mitZeitraum("/admin/finanzen", MAERZ));

    // Beide gleichnamigen Kurse stehen in der Kursliste — vier Montage und
    // fünf Mittwoche im März 2023.
    const montag = zeileMitAngaben(page, `Montag · 18:00 · ${raumA}`);
    const mittwoch = zeileMitAngaben(page, `Mittwoch · 20:30 · ${raumB}`);
    await expect(montag, await meldungen(page)).toHaveCount(1);
    await expect(mittwoch).toHaveCount(1);
    await expect(montag.getByRole("cell").nth(1)).toHaveText("4");
    await expect(mittwoch.getByRole("cell").nth(1)).toHaveText("5");
    await expect(kurslink(montag, NAME_GLEICH)).toHaveAttribute(
      "href",
      `/admin/kurse?kurs=${kursMontag}#kurs-${kursMontag}`
    );

    // Zeitraum wechseln: Die Liste rechnet neu — Angaben und Link bleiben an
    // jeder Zeile.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    await page.getByLabel("Von").fill(MAERZ_UND_APRIL.von);
    await page.getByLabel("Bis").fill(MAERZ_UND_APRIL.bis);
    await expect(page.getByLabel("Bis")).toHaveValue(MAERZ_UND_APRIL.bis);
    await page.getByRole("button", { name: "Anwenden" }).click();
    await expect(page).toHaveURL(new RegExp(`to=${MAERZ_UND_APRIL.bis}`), { timeout: 15_000 });

    await expect(zeileMitAngaben(page, `Montag · 18:00 · ${raumA}`)).toHaveCount(1);
    await expect(
      kurslink(zeileMitAngaben(page, `Mittwoch · 20:30 · ${raumB}`), NAME_GLEICH)
    ).toHaveAttribute("href", `/admin/kurse?kurs=${kursMittwoch}#kurs-${kursMittwoch}`);
  });

  test("zeigt den genannten Kurs weiter, wenn der Levelfilter ihn ausschließt (BUG-1)", async ({
    page,
  }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, `/admin/kurse?kurs=${kursMontag}`);
    await expect(page.locator(`#kurs-${kursMontag}`)).toBeVisible();

    // Den Filter über die Oberfläche setzen: Genau diesen Weg geht der
    // Betreiber, und nur auf ihm bleibt die Kurskennung in der Adresse stehen.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);
    await page.locator("#course-level-filter").click();
    await page.getByRole("option", { name: "Advanced" }).click();
    await expect(page).toHaveURL(/level=advanced/, { timeout: 15_000 });

    // Der Kurs ist „Beginner“ und steht trotzdem da — ein Filter darf den
    // verlinkten Kurs nicht verbergen (Produktentscheidung zu PROJ-112).
    await expect(page.locator(`#kurs-${kursMontag}`), await meldungen(page)).toBeVisible();
    // Und die Seite behauptet nicht mehr, es gebe den Kurs nicht mehr.
    await expect(page.getByText(/Den aufgerufenen Kurs gibt es nicht mehr/)).toHaveCount(0);
    // Sondern sagt, warum diese Zeile dem Filter widerspricht.
    await expect(page.getByText(/passt nicht zum gesetzten Filter/)).toBeVisible();
  });

  test("meldet eine unbekannte Kennung auch bei gesetztem Filter", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/kurse?kurs=00000000-0000-0000-0000-000000000000&level=advanced");

    // Die Ausnahme für den genannten Kurs darf den Hinweis nicht verschlucken.
    await expect(page.getByText(/Den aufgerufenen Kurs gibt es nicht mehr/)).toBeVisible();
    await expect(page.getByText(/passt nicht zum gesetzten Filter/)).toHaveCount(0);
  });

  test("lässt keine Filterbedingung über die Kurskennung einschmuggeln", async ({ page }) => {
    await anmelden(page, ADMIN);
    // Seit BUG-1 geht die Kennung als Text in einen PostgREST-Filter. Hielte
    // die Formprüfung nicht, würde dieser Wert eigene Bedingungen anhängen —
    // die Abfrage scheiterte, und die Liste wäre leer.
    await gehZu(
      page,
      `/admin/kurse?level=advanced&kurs=${encodeURIComponent("x,name.like.*")}`
    );

    await expect(page.getByRole("button", { name: "Neuer Kurs" })).toBeVisible();
    await expect(page.getByText("Noch keine Kurse vorhanden.")).toHaveCount(0);
    await expect(page.locator("tbody tr").first(), await meldungen(page)).toBeVisible();
    // Keine Kennung, die eine sein könnte: Der Hinweis steht, die Liste bleibt.
    await expect(page.getByText(/Den aufgerufenen Kurs gibt es nicht mehr/)).toBeVisible();
  });

  test("öffnet einer Lehrkraft über den Link keine Kursverwaltung", async ({ page }) => {
    await anmelden(page, LEHRER);
    await gehZu(page, `/admin/kurse?kurs=${kursMontag}`);

    // Der Link ist eine Adresse wie jede andere — er darf keinen neuen Weg in
    // die Verwaltung aufmachen.
    await expect(page).not.toHaveURL(/\/admin\/kurse/);
    await expect(page.getByRole("button", { name: "Neuer Kurs" })).toHaveCount(0);
  });
});

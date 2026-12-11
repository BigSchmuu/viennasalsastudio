import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

ladeTestUmgebung();

/**
 * PROJ-107 Stufe 2: Der Zyklus entscheidet, wer in den Lauf kommt.
 *
 * Vier offene Bedingungen, alle am selben Ort — dem Lastschriftlauf:
 *
 * - **A1** — Ein Abo, das erst in einem späteren Zyklus beginnt, steht unter
 *   „nicht aufgenommen“ mit genau diesem Grund.
 * - **B5** — Wird ein Abo mitten im Zyklus bestätigt und der Betreiber wählt
 *   „laufender Zyklus“, steht der **volle** Beitrag im Lauf. Teilbeträge gibt
 *   es nicht (Betreiber, 2026-11-17).
 * - **B6** — Wählt er „nächster Zyklus“, ist das Abo im laufenden nicht dabei.
 * - **B2** — Kündigt ein Kunde, nachdem der Entwurf schon angelegt war, weist
 *   die Verwaltung im Entwurf darauf hin; die Position muss entfernt werden.
 *
 * Die Rechnung dahinter steht als Einheitentest in
 * src/lib/sepa/ausgelassen.test.ts. Hier geht es darum, dass sie auf dem Weg
 * durch die Oberfläche wirklich ankommt: Ein Abo, das in der Rechnung
 * richtig behandelt wird, kann trotzdem im Lauf fehlen, wenn die Wahl im
 * Dialog nicht ankommt oder der Zyklus nicht gefunden wird.
 *
 * **2036.** Die Läufe dieser Datei erfassen auch die Abos aller anderen
 * Suiten — läge das Datum zwischen deren Daten, nähmen sie einander die
 * Positionen weg (die Lehre aus PROJ-70). 2036 ist in `tests/` sonst
 * unbenutzt, und die Vier-Wochen-Sperre aus PROJ-70 reicht nirgends hin.
 *
 * **Der Entwurf wird weggeräumt.** Ein liegengebliebener Entwurf sperrt über
 * PROJ-70 fremde Suiten; am 2026-12-10 fielen dadurch zwei ganze Prüfungen
 * aus. `afterAll` löscht und kontrolliert nach.
 *
 * Braucht die Migration 20261117140000_proj107_zahlungszyklen.sql.
 */

const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const PASSWORT = "CorrectPassword123!";
const KENNUNG = `E2E107L-${Date.now()}`;

/** Der laufende Zyklus: 28 Tage, das Mindestmass der Datenbank. */
const ZYKLUS_VON = "2036-03-02";
const ZYKLUS_BIS = "2036-03-29";
/** Der nächste. Beginnt am Tag danach, ohne Lücke. */
const FOLGE_VON = "2036-03-30";
const FOLGE_BIS = "2036-04-26";
/** Der Lauf: am ersten Tag des Zyklus, nie früher. */
const FAELLIG = ZYKLUS_VON;
/** Der Einstiegstag mitten im Zyklus — Tag 15 von 28. */
const EINSTIEG = "2036-03-16";
/** Ein Beitritt, der im Folgezyklus liegt. */
const SPAETER_BEGINN = "2036-04-05";

const PREIS_MITTEN = 48;
const PREIS_FOLGE = 52;
const PREIS_LAUFEND = 41;

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

test.use({ locale: "de-DE" });

let kursId = "";
let zyklusId = "";
let folgeId = "";
/** Die Konten, in der Reihenfolge, in der sie angelegt wurden. */
const konten: string[] = [];
const buchungen: string[] = [];

/** Beitritt im Folgezyklus — darf im laufenden nicht eingezogen werden (A1). */
let spaetKunde = "";
let spaetAbo = "";
/** Buchung mitten im Zyklus, bestätigt mit „laufender Zyklus“ (B5). */
let mittenKunde = "";
/** Dieselbe Lage, bestätigt mit „nächster Zyklus“ (B6). */
let folgeKunde = "";
/** Läuft lange, kommt in den Lauf — und kündigt danach (B2). */
let treuKunde = "";
let treuAbo = "";

/** Wie `auslassText` ein Datum schreibt: 29.03.2036, mit fuehrender Null. */
function alsText(datum: string): string {
  return new Date(`${datum}T00:00:00`).toLocaleDateString("de-AT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Wie der Buchungsdialog und die Entwurfsseite ein Datum schreiben: 29.3.2036.
 *
 * Beide haben ihr eigenes `formatDate` ohne Formatangaben — das ergibt die
 * kurze Schreibweise ohne fuehrende Null. Nicht schoen, dass das Projekt zwei
 * Schreibweisen hat, aber die Pruefung hat sich nach dem zu richten, was
 * dasteht, und nicht nach dem, was dastehen sollte.
 */
function alsTextKurz(datum: string): string {
  return new Date(`${datum}T00:00:00`).toLocaleDateString("de-AT");
}

async function kontoMit(suffix: string, name: string): Promise<string> {
  const email = `${KENNUNG.toLowerCase()}-${suffix}@viennasalsastudio.test`;
  const { data, error } = await svc.auth.admin.createUser({
    email,
    password: PASSWORT,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`PROJ-107 Konto ${suffix}: ${error?.message}`);
  konten.push(data.user.id);
  await svc.from("profiles").update({ full_name: name }).eq("id", data.user.id);
  const { error: mandatFehler } = await svc.from("sepa_mandates").insert({
    customer_id: data.user.id,
    iban: "AT611904300234573201",
    account_holder_name: name,
    mandate_reference: `${KENNUNG}-${suffix.toUpperCase()}`,
  });
  if (mandatFehler) throw new Error(`PROJ-107 Mandat ${suffix}: ${mandatFehler.message}`);
  return data.user.id;
}

async function aboMit(kunde: string, name: string, preis: number, anker: string): Promise<string> {
  const { data, error } = await svc
    .from("subscriptions")
    .insert({
      customer_id: kunde,
      course_id: kursId,
      status: "active",
      name,
      price: preis,
      cycle_anchor_date: anker,
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-107 Abo ${name}: ${error.message}`);
  return data!.id;
}

async function buchungMit(kunde: string): Promise<string> {
  const { data, error } = await svc
    .from("course_bookings")
    .insert({
      customer_id: kunde,
      course_id: kursId,
      type: "regular",
      status: "open",
      chosen_date: EINSTIEG,
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-107 Buchung: ${error.message}`);
  buchungen.push(data!.id);
  return data!.id;
}

/** Der Lauf zum Fälligkeitstag dieser Datei — oder `null`. */
async function lauf(): Promise<{ id: string } | null> {
  const { data } = await svc
    .from("sepa_collection_runs")
    .select("id")
    .eq("due_date", FAELLIG)
    .maybeSingle();
  return data ?? null;
}

async function raeumeLaufWeg() {
  const { data: laeufe } = await svc
    .from("sepa_collection_runs")
    .select("id")
    .eq("due_date", FAELLIG);
  for (const l of laeufe ?? []) {
    const { error: posFehler } = await svc
      .from("sepa_collection_items")
      .delete()
      .eq("run_id", l.id);
    if (posFehler) throw new Error(`PROJ-107 Positionen löschen: ${posFehler.message}`);
    const { error: laufFehler } = await svc
      .from("sepa_collection_runs")
      .delete()
      .eq("id", l.id);
    if (laufFehler) throw new Error(`PROJ-107 Lauf löschen: ${laufFehler.message}`);
  }
  // Ungeprüft gelöscht ist nicht gelöscht: Ein stehengebliebener Entwurf
  // sperrt über die Vier-Wochen-Regel aus PROJ-70 fremde Suiten.
  const { count } = await svc
    .from("sepa_collection_runs")
    .select("id", { count: "exact", head: true })
    .eq("due_date", FAELLIG);
  if (count) throw new Error(`PROJ-107: ${count} Lauf/Läufe blieben stehen`);
}

/**
 * Räumt Zyklen weg, die sich mit dem Fenster dieser Datei überschneiden.
 *
 * Kein Tag gehört zu zwei Zyklen, ein Rest würde das Anlegen hier also
 * ablehnen. Angefasst wird nur, woran kein Lauf hängt.
 */
async function raeumeZyklenWeg() {
  const { data: reste, error } = await svc
    .from("billing_cycles")
    .select("id, starts_on, ends_on")
    .lte("starts_on", FOLGE_BIS)
    .gte("ends_on", ZYKLUS_VON);
  if (error) throw new Error(`PROJ-107 Zyklen lesen: ${error.message}`);
  for (const rest of reste ?? []) {
    const { count } = await svc
      .from("sepa_collection_runs")
      .select("id", { count: "exact", head: true })
      .eq("cycle_id", rest.id);
    if (count) {
      throw new Error(
        `PROJ-107: Zyklus ${rest.starts_on}..${rest.ends_on} hat ${count} Lauf/Läufe — ` +
          "nicht von dieser Prüfung, und nichts, was sie löschen darf."
      );
    }
    const { error: fehler } = await svc.from("billing_cycles").delete().eq("id", rest.id);
    if (fehler) throw new Error(`PROJ-107 Zyklus löschen: ${fehler.message}`);
  }
}

async function anmelden(page: Page) {
  await gehZu(page, "/login");
  await page.waitForTimeout(1200);
  await page.getByLabel("E-Mail").fill(ADMIN.email);
  await page.getByLabel("Passwort").fill(ADMIN.password);
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Einloggen" }).click();
  await zweiteStufeErledigen(page, ADMIN.email);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20_000 });
}

/**
 * Bestätigt eine Buchung über die Oberfläche, mit der Wahl des Zyklus.
 *
 * Gewartet wird auf das Ergebnis, nicht auf eine Frist: Beim ersten Aufruf
 * übersetzt der Entwicklungsserver die Serveraktion erst, und eine feste
 * Wartezeit hielte diese Verzögerung für eine Ablehnung (die Lehre aus
 * PROJ-70 und PROJ-103).
 */
async function bestaetige(
  page: Page,
  kundenname: string,
  preis: number,
  beitragAb: "laufend" | "naechster"
) {
  await page.goto("/admin/buchungen?status=open");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);

  const zeile = page.getByRole("row", { name: new RegExp(kundenname) });
  await zeile.getByRole("button", { name: "Bestätigen" }).click();
  await page.waitForTimeout(600);

  const dialog = page.getByRole("dialog");
  await dialog.locator("#sub-price").fill(String(preis));

  if (beitragAb === "naechster") {
    await dialog.locator("#beitrag-ab").click();
    await page.waitForTimeout(300);
    await page.getByRole("option", { name: /Nächster Zyklus/ }).click();
    await page.waitForTimeout(300);
  }
  return dialog;
}

/** Die Position dieses Abos im Lauf — Betrag, oder `null`, wenn keine da ist. */
async function positionsbetrag(aboId: string): Promise<number | null> {
  const l = await lauf();
  if (!l) return null;
  const { data } = await svc
    .from("sepa_collection_items")
    .select("amount")
    .eq("run_id", l.id)
    .eq("subscription_id", aboId)
    .maybeSingle();
  return data ? Number(data.amount) : null;
}

/** Das Abo, das beim Bestätigen dieser Buchung entstanden ist. */
async function aboAusBuchung(kunde: string): Promise<{
  id: string;
  cycle_anchor_date: string;
  price: number;
} | null> {
  const { data } = await svc
    .from("subscriptions")
    .select("id, cycle_anchor_date, price")
    .eq("customer_id", kunde)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data
    ? { id: data.id, cycle_anchor_date: data.cycle_anchor_date!, price: Number(data.price) }
    : null;
}

test.beforeAll(async () => {
  await raeumeLaufWeg();
  await raeumeZyklenWeg();

  const { data: raum } = await svc.from("rooms").select("id").limit(1).single();
  const { data: kurs, error: kursFehler } = await svc
    .from("courses")
    .insert({ name: `${KENNUNG} Kurs`, room_id: raum!.id, price: PREIS_MITTEN })
    .select("id")
    .single();
  if (kursFehler) throw new Error(`PROJ-107 Kurs: ${kursFehler.message}`);
  kursId = kurs!.id;

  const { data: zyklus, error: zFehler } = await svc
    .from("billing_cycles")
    .insert({ starts_on: ZYKLUS_VON, ends_on: ZYKLUS_BIS })
    .select("id")
    .single();
  if (zFehler) throw new Error(`PROJ-107 Zyklus: ${zFehler.message}`);
  zyklusId = zyklus!.id;

  const { data: folge, error: fFehler } = await svc
    .from("billing_cycles")
    .insert({ starts_on: FOLGE_VON, ends_on: FOLGE_BIS })
    .select("id")
    .single();
  if (fFehler) throw new Error(`PROJ-107 Folgezyklus: ${fFehler.message}`);
  folgeId = folge!.id;

  spaetKunde = await kontoMit("spaet", `${KENNUNG} Spaetbeitritt`);
  spaetAbo = await aboMit(spaetKunde, `${KENNUNG} Abo Spaet`, PREIS_FOLGE, SPAETER_BEGINN);

  treuKunde = await kontoMit("treu", `${KENNUNG} Dabei`);
  treuAbo = await aboMit(treuKunde, `${KENNUNG} Abo Dabei`, PREIS_LAUFEND, "2035-09-01");

  mittenKunde = await kontoMit("mitten", `${KENNUNG} Mitten`);
  await buchungMit(mittenKunde);

  folgeKunde = await kontoMit("folge", `${KENNUNG} Folge`);
  await buchungMit(folgeKunde);
});

test.afterAll(async () => {
  await raeumeLaufWeg();
  for (const id of buchungen) await svc.from("course_bookings").delete().eq("id", id);
  for (const id of konten) {
    await svc.from("subscriptions").delete().eq("customer_id", id);
    await svc.from("sepa_mandates").delete().eq("customer_id", id);
  }
  if (folgeId) await svc.from("billing_cycles").delete().eq("id", folgeId);
  if (zyklusId) await svc.from("billing_cycles").delete().eq("id", zyklusId);
  // Nachkontrolle: Eine liegengebliebene Zyklus-Zeile rechnet für **jedes**
  // Abo im Studio das Kündigungsfenster um.
  const { count } = await svc
    .from("billing_cycles")
    .select("id", { count: "exact", head: true })
    .in("id", [folgeId, zyklusId].filter(Boolean));
  if (count) throw new Error("PROJ-107: Die Zyklen dieser Prüfung blieben stehen");
  if (kursId) await svc.from("courses").delete().eq("id", kursId);
  for (const id of konten) await svc.auth.admin.deleteUser(id).catch(() => {});
});

// Nacheinander und mit Luft: Die Prüfungen bauen aufeinander auf — erst die
// beiden Bestätigungen, dann der Lauf, der sie beide einordnet.
test.describe.configure({ mode: "serial", timeout: 180_000 });

test.describe("PROJ-107: Der Zyklus entscheidet, wer in den Lauf kommt", () => {
  test("B5: Mitten im Zyklus bestätigt — der Dialog sagt, dass der volle Beitrag gilt", async ({
    page,
  }) => {
    await anmelden(page);
    const dialog = await bestaetige(page, `${KENNUNG} Mitten`, PREIS_MITTEN, "laufend");

    // Die Vorgabe ist der laufende Zyklus, und sie steht beim Preis.
    await expect(dialog.locator("#beitrag-ab")).toContainText(
      `Laufender Zyklus — bis ${alsTextKurz(ZYKLUS_BIS)}`
    );
    // Der Hinweis nennt die Entscheidung des Betreibers beim Namen: voller
    // Beitrag, keine Teilbeträge. Ohne ihn wäre die Wahl eine Falle.
    await expect(dialog.getByTestId("beitrag-ab-hinweis")).toContainText("Einstieg mitten im Zyklus");
    await expect(dialog.getByTestId("beitrag-ab-hinweis")).toContainText(alsTextKurz(ZYKLUS_BIS));

    await dialog.getByRole("button", { name: "Bestätigen" }).click();
    await page.waitForTimeout(2500);

    const abo = await aboAusBuchung(mittenKunde);
    expect(abo, "kein Abo entstanden").not.toBeNull();
    // Der Anker bleibt der Einstiegstag: Er ist das Beitrittsdatum, und über
    // das Geld entscheidet jetzt der Zyklus.
    expect(abo!.cycle_anchor_date).toBe(EINSTIEG);
    expect(abo!.price).toBe(PREIS_MITTEN);
  });

  test("B6: Mit „nächster Zyklus“ hängt das Abo am ersten Tag des Folgezyklus", async ({
    page,
  }) => {
    await anmelden(page);
    const dialog = await bestaetige(page, `${KENNUNG} Folge`, PREIS_FOLGE, "naechster");

    await expect(dialog.getByTestId("beitrag-ab-hinweis")).toContainText(
      `Der erste Einzug kommt im Zyklus ab ${alsTextKurz(FOLGE_VON)}`
    );
    await expect(dialog.getByTestId("beitrag-ab-hinweis")).toContainText(
      "Für die Zeit davor entsteht keine Forderung"
    );

    await dialog.getByRole("button", { name: "Bestätigen" }).click();
    await page.waitForTimeout(2500);

    const abo = await aboAusBuchung(folgeKunde);
    expect(abo, "kein Abo entstanden").not.toBeNull();
    // Nicht der Einstiegstag, sondern der erste Tag des Folgezyklus. Daran
    // hängt, dass der Lauf für den laufenden Zyklus es auslässt.
    expect(abo!.cycle_anchor_date).toBe(FOLGE_VON);
  });

  test("Der Lauf nimmt den Einstieg mitten im Zyklus mit — zum vollen Beitrag", async ({
    page,
  }) => {
    await anmelden(page);
    await page.goto("/admin/lastschriften");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(400);
    await page.locator("#due-date").fill(FAELLIG);
    await page.getByRole("button", { name: "Lauf erstellen" }).click();
    await page.waitForURL(/\/admin\/lastschriften\/[0-9a-f-]{36}/, { timeout: 45_000 });

    const mitten = await aboAusBuchung(mittenKunde);
    // B5: Der volle Beitrag, obwohl das Abo erst am 15. von 28 Tagen beginnt.
    // Vor PROJ-107 fiel dieses Abo heraus — der Vergleich lief gegen den
    // Fälligkeitstag, nicht gegen das Zyklusende.
    expect(await positionsbetrag(mitten!.id), "Einstieg mitten im Zyklus fehlt im Lauf").toBe(
      PREIS_MITTEN
    );
    // Gegenprobe: Das lange laufende Abo ist auch dabei. Ohne sie bewiese die
    // Zeile oben nicht, dass der Lauf überhaupt Abos aufnimmt.
    expect(await positionsbetrag(treuAbo), "Das laufende Abo fehlt im Lauf").toBe(PREIS_LAUFEND);
  });

  test("A1: Ein Beitritt im Folgezyklus steht unter „nicht aufgenommen“ — mit diesem Grund", async ({
    page,
  }) => {
    expect(await positionsbetrag(spaetAbo), "Zu früh eingezogen").toBeNull();

    await anmelden(page);
    const l = await lauf();
    expect(l, "kein Lauf zum Prüfen").not.toBeNull();
    await gehZu(page, `/admin/lastschriften/${l!.id}`);
    await page.waitForTimeout(800);

    const liste = page.getByTestId("ausgelassene-abos");
    await expect(liste).toBeVisible();
    const zeile = liste.locator("li", { hasText: `${KENNUNG} Spaetbeitritt` });
    await expect(zeile).toHaveCount(1);
    // Der ganze Satz, nicht nur ein Stück davon: Er nennt den Beitritt **und**
    // das Ende des Zyklus, und nur beides zusammen erklärt, warum das Abo
    // draussen bleibt.
    await expect(zeile).toContainText(
      `Beginnt erst am ${alsText(SPAETER_BEGINN)} — das ist ein späterer Zyklus; ` +
        `dieser läuft bis ${alsText(ZYKLUS_BIS)}.`
    );
  });

  test("B6: Das Abo mit „nächster Zyklus“ bleibt im laufenden draußen — und sagt warum", async ({
    page,
  }) => {
    const abo = await aboAusBuchung(folgeKunde);
    expect(await positionsbetrag(abo!.id), "Im laufenden Zyklus eingezogen").toBeNull();

    await anmelden(page);
    const l = await lauf();
    await gehZu(page, `/admin/lastschriften/${l!.id}`);
    await page.waitForTimeout(800);

    const zeile = page.getByTestId("ausgelassene-abos").locator("li", {
      hasText: `${KENNUNG} Folge`,
    });
    await expect(zeile).toHaveCount(1);
    await expect(zeile).toContainText(`Beginnt erst am ${alsText(FOLGE_VON)}`);
    await expect(zeile).toContainText("späterer Zyklus");
  });

  test("B2: Kündigt ein Kunde nach dem Entwurf, weist der Entwurf darauf hin", async ({ page }) => {
    // Die Lage: Der Entwurf für den neuen Zyklus steht schon, und der Kunde
    // kündigt danach — rechtzeitig, denn eine Frist davor gibt es nicht mehr.
    // Wirksam wird die Kündigung zum ersten Tag des neuen Zyklus, und das ist
    // genau der Fälligkeitstag dieses Entwurfs.
    //
    // Gesetzt wird das hier unmittelbar. Dass `self_schedule_subscription_change`
    // dieses Datum selbst richtig errechnet, prüft
    // tests/PROJ-107-kuendigung-am-zyklus-db.test.ts; diese Prüfung gilt dem
    // Hinweis im Entwurf, und für den zählt nur, was am Abo steht.
    const { error } = await svc
      .from("subscriptions")
      .update({ pending_status: "cancelled", pending_effective_date: FAELLIG })
      .eq("id", treuAbo);
    if (error) throw new Error(`PROJ-107 Kündigung setzen: ${error.message}`);

    // Die Position steht noch im Entwurf — das ist der Punkt der Bedingung.
    expect(await positionsbetrag(treuAbo), "Position verschwand von selbst").toBe(PREIS_LAUFEND);

    await anmelden(page);
    const l = await lauf();
    await gehZu(page, `/admin/lastschriften/${l!.id}`);
    await page.waitForTimeout(800);

    const zeile = page.getByRole("row", { name: new RegExp(`${KENNUNG} Dabei`) });
    const hinweis = zeile.getByTestId("aenderung-wirkt");
    await expect(hinweis).toBeVisible();
    await expect(hinweis).toContainText(`Gekündigt zum ${alsTextKurz(FAELLIG)}`);
    await expect(hinweis).toContainText("Entferne diese Position");
  });

  test("B2: Nach dem Entfernen ist der Hinweis weg — und die Position auch", async ({ page }) => {
    await anmelden(page);
    const l = await lauf();
    await gehZu(page, `/admin/lastschriften/${l!.id}`);
    await page.waitForTimeout(800);

    const zeile = page.getByRole("row", { name: new RegExp(`${KENNUNG} Dabei`) });
    await zeile.getByRole("button", { name: "Entfernen" }).click();
    await page.waitForTimeout(600);
    // Der Bestätigungsdialog des Entfernens (PROJ-47).
    const dialog = page.getByRole("alertdialog");
    if (await dialog.isVisible().catch(() => false)) {
      await dialog.getByRole("button", { name: /Entfernen|Ja/ }).click();
    }
    await page.waitForTimeout(2000);

    expect(await positionsbetrag(treuAbo), "Position blieb im Entwurf").toBeNull();
    await expect(page.getByTestId("aenderung-wirkt")).toHaveCount(0);
  });
});

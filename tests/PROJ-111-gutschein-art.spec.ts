import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";
import { zweiteStufeErledigen } from "./zweite-stufe";

/**
 * PROJ-111: Gutschein — Dauerrabatt oder nur die erste Abbuchung.
 *
 * Was hier geprüft wird, ist der Weg durch die Oberfläche: Die Art am
 * Gutschein anlegen und ändern, was der Kunde beim Buchen liest, was die
 * Verwaltung beim Bestätigen zusagt, und was danach an Kundenakte und Profil
 * steht.
 *
 * Das **Umstellen selbst** — Rechnung über den rabattierten Betrag, Abo danach
 * regulär, Merker abgeräumt — steht in
 * `PROJ-111-gutschein-erste-abbuchung-db.test.ts`: Es entscheidet sich in
 * `release_collection_run`, und dort kommt ein Browser nicht hin.
 *
 * Jeder Gutschein gilt nur beim **ersten** Abo eines Kunden (PROJ-15). Deshalb
 * bringt diese Suite drei eigene Konten mit und räumt sie wieder weg — ein
 * zweiter Durchlauf mit demselben Kunden hätte nichts mehr zu messen.
 */

try {
  ladeTestUmgebung();
} catch {
  // Schon geladen (CI setzt die Variablen direkt) — nicht schlimm.
}

const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const ADMIN = { email: "e2e8-admin@viennasalsastudio.test", password: "CorrectPassword123!" };
const PASSWORT = "CorrectPassword123!";

const KURS = "E2E111 Gutschein Kurs";
/** Fuer BUG-1: Zwei Anfragen brauchen zwei Kurse. */
const KURS_ZWEI = "E2E111 Zweiter Kurs";
const KURSPREIS = 65;
const EINSTIEG = "2027-01-04";

const marke = Date.now();
const CODE_ERSTE = `E2E111ERSTE${marke}`;
const CODE_DAUER = `E2E111DAUER${marke}`;
const CODE_BESTAND = `E2E111BESTAND${marke}`;
/**
 * Ein eigener Code für den Stapel.
 *
 * Nicht derselbe wie für den Einzelweg: Die Prüfung „Art nachträglich ändern“
 * stellt CODE_ERSTE auf Dauerrabatt um, und ein Stapel danach hätte einen
 * dauerhaften Gutschein vor sich. Genau so war diese Prüfung zuerst rot — und
 * zwar zu Recht: Die Oberfläche zeigte richtig, dass es nichts umzustellen gibt.
 */
const CODE_STAPEL = `E2E111STAPEL${marke}`;
const CODE_ZWEIFACH = `E2E111ZWEIFACH${marke}`;
const CODE_NEU = `E2E111NEU${marke}`;

/** Drei Kunden, drei Abläufe — jeder Gutschein gilt nur beim ersten Abo. */
const KUNDEN = {
  erste: { nachname: "Erste", mail: `proj111-erste-${marke}@viennasalsastudio.test`, id: "" },
  dauer: { nachname: "Dauerhaft", mail: `proj111-dauer-${marke}@viennasalsastudio.test`, id: "" },
  stapel: { nachname: "Stapel", mail: `proj111-stapel-${marke}@viennasalsastudio.test`, id: "" },
  zweifach: { nachname: "Zweifach", mail: `proj111-zweifach-${marke}@viennasalsastudio.test`, id: "" },
};
type Kundenschluessel = keyof typeof KUNDEN;

const name = (k: Kundenschluessel) => `E2E111 ${KUNDEN[k].nachname}`;

let kursId = "";
let kursZweiId = "";
let codeZweifachId = "";

const BUCHUNGSKNOPF = /Jetzt buchen|Buchen|Anfrage läuft|Auf der Warteliste|Du bist in diesem Kurs/;

/**
 * Nur der Betrag, ohne Währungszeichen.
 *
 * `style: "currency"` liefert in Node „€ 65,00“ und im Browser je nach
 * ICU-Fassung „65,00 €“ — dazwischen ein geschütztes Leerzeichen, das kein
 * Mensch sieht und jede Prüfung reißt. Geprüft wird deshalb die Zahl
 * (dasselbe Vorgehen wie in PROJ-47).
 */
function preis(betrag: number): string {
  return betrag.toLocaleString("de-AT", { minimumFractionDigits: 2 });
}

async function anmelden(page: Page, konto: { email: string; password: string }) {
  await gehZu(page, "/login");
  await page.waitForTimeout(1200);
  await page.getByLabel("E-Mail").fill(konto.email);
  await page.getByLabel("Passwort").fill(konto.password);
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Einloggen" }).click();
  await zweiteStufeErledigen(page, konto.email);
  await page.waitForURL(/\/(mein-bereich|profil|admin)$/, { timeout: 20000 });
}

async function alsKunde(page: Page, k: Kundenschluessel) {
  await anmelden(page, { email: KUNDEN[k].mail, password: PASSWORT });
}

async function oeffneBuchung(page: Page) {
  await gehZu(page, "/kurse");
  await page.waitForTimeout(1200);
  const mehr = page.getByRole("button", { name: /Mehr laden/ });
  for (let i = 0; i < 10 && (await mehr.count()) > 0; i++) {
    await mehr.click();
    await page.waitForTimeout(400);
  }
  await page
    .locator(".rounded-lg.border.bg-card")
    .filter({ has: page.getByText(KURS, { exact: true }) })
    .getByRole("button", { name: BUCHUNGSKNOPF })
    .click();
  await page.waitForTimeout(800);
}

/** Termin und Tarif wählen, damit das Gutscheinfeld erreichbar ist. */
async function fuelleAnfrage(page: Page) {
  await page.getByRole("dialog").getByRole("combobox").first().click();
  await page.waitForTimeout(400);
  await page.getByRole("option").first().click();
  await page.getByText("Nur diesen Kurs").click();
  await page.waitForTimeout(400);
}

async function sendeAnfrageMit(page: Page, code: string) {
  await page.locator("#booking-coupon").fill(code);
  await page.waitForTimeout(2000);
  await page.locator("#terms-accepted-booking").check();
  await page.getByRole("button", { name: "Rechtlich verbindlich buchen" }).click();
  await expect(
    page.getByText("Deine Buchung ist eingegangen").first(),
    "Die Anfrage wurde nicht angenommen — fehlt dem Testkunden das SEPA-Mandat?"
  ).toBeVisible({ timeout: 20000 });
}

/**
 * Das Profil und den Abschnitt „Mein Abo“ aufklappen.
 *
 * Die Abschnitte im Kundenbereich sind zugeklappt — ohne diesen Klick steht der
 * Hinweis nicht im Dokument, und der Test hielte das für einen fehlenden
 * Hinweis. Genau so war er zuerst rot (dieselbe Falle wie in PROJ-102).
 */
async function oeffneMeinAbo(page: Page) {
  await gehZu(page, "/profil");
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Mein Abo" }).click();
  await page.waitForTimeout(900);
}

/** Über die Kundenliste in die Akte — der Weg, den der Betreiber auch geht. */
async function oeffneKundenakte(page: Page, k: Kundenschluessel) {
  await gehZu(page, `/admin/kunden?q=${encodeURIComponent(name(k))}`);
  await page.waitForTimeout(1000);
  await page.getByRole("link", { name: name(k) }).first().click();
  await page.waitForURL(/\/admin\/kunden\/[0-9a-f-]+/, { timeout: 20000 });
  await page.waitForTimeout(800);
}

async function anfragezeile(page: Page, k: Kundenschluessel) {
  await gehZu(page, "/admin/buchungen");
  await page.waitForTimeout(1500);
  return page.locator("tr", { hasText: name(k) }).filter({ hasText: "Buchungsanfrage" });
}

async function raeumeAuf() {
  for (const kunde of Object.values(KUNDEN)) {
    if (!kunde.id) continue;
    await service.from("course_bookings").delete().eq("customer_id", kunde.id);
    await service.from("subscriptions").delete().eq("customer_id", kunde.id);
    await service.from("sepa_mandates").delete().eq("customer_id", kunde.id);
    await service.auth.admin.deleteUser(kunde.id);
  }
  await service.from("coupons").delete().ilike("code", "E2E111%");

  // Auch der Kurs. PROJ-15 laesst seinen stehen und nutzt ihn wieder — nach
  // der Lektion aus PROJ-107 (eine liegengebliebene Zeile verdarb
  // fuenfundzwanzig Pruefungen) raeumt diese Suite auch das weg. Erst die
  // Einstiegstermine, dann der Kurs: Ein Rest in der abhaengigen Tabelle
  // laesst das Loeschen scheitern, und zwar lautlos.
  const { data: alteKurse } = await service.from("courses").select("id").like("name", "E2E111%");
  for (const kurs of alteKurse ?? []) {
    await service.from("course_entry_dates").delete().eq("course_id", kurs.id);
    await service.from("course_costs").delete().eq("course_id", kurs.id);
    await service.from("courses").delete().eq("id", kurs.id);
  }
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({}, pruefinfo) => {
  pruefinfo.setTimeout(240_000);

  // Der erste Aufruf einer Seite baut sie erst: Auf Mobile Safari sprengte das
  // einmal die Wartefrist des ersten Tests (PROJ-112, 2026-12-09).
  const basis = String(pruefinfo.project.use.baseURL ?? "http://localhost:3100");
  try {
    await fetch(`${basis}/login`, { signal: AbortSignal.timeout(150_000) });
  } catch {
    // Nur zum Aufwärmen — ob die Antwort kommt, prüft der erste Test.
  }

  await raeumeAuf();

  // Kurs mit einem glatten Preis: 65 € minus 17 € sind 48 €, und 20 % sind 52 €.
  const { data: raum } = await service.from("rooms").select("id").limit(1).single();
  async function legeKursAn(name: string): Promise<string> {
    const { data: kurs, error } = await service
      .from("courses")
      .insert({ name, room_id: raum!.id, role_query_enabled: false, price: KURSPREIS })
      .select("id")
      .single();
    if (error || !kurs) throw new Error(`PROJ-111 Kurs ${name}: ${error?.message}`);
    const { error: tf } = await service
      .from("course_entry_dates")
      .insert({ course_id: kurs.id, entry_date: EINSTIEG });
    if (tf) throw new Error(`PROJ-111 Einstiegstermin ${name}: ${tf.message}`);
    return kurs.id;
  }
  kursId = await legeKursAn(KURS);
  kursZweiId = await legeKursAn(KURS_ZWEI);

  for (const schluessel of Object.keys(KUNDEN) as Kundenschluessel[]) {
    const kunde = KUNDEN[schluessel];
    const { data, error } = await service.auth.admin.createUser({
      email: kunde.mail,
      password: PASSWORT,
      email_confirm: true,
    });
    if (error || !data.user) throw new Error(`PROJ-111 Konto ${kunde.mail}: ${error?.message}`);
    kunde.id = data.user.id;

    // Name und Geburtsdatum gehören zum Testkunden, nicht zur Umgebung: Eine
    // Prüfung soll mitbringen, wonach sie sucht (PROJ-15, 2026-11-18).
    const { error: profilFehler } = await service
      .from("profiles")
      .update({
        first_name: "E2E111",
        last_name: kunde.nachname,
        birthdate: "1990-05-05",
        // PROJ-29: Wer nie gefragt wurde, muss die Herkunft im Buchungsdialog
        // angeben — sonst bleibt der Absendeknopf aus. Das ist eine fremde
        // Pflicht, kein Gegenstand dieser Pruefung, also bringt der Testkunde
        // sie mit, wie Mandat und Geburtsdatum auch.
        referral_source: "sonstiges",
      })
      .eq("id", kunde.id);
    if (profilFehler) throw new Error(`PROJ-111 Profil: ${profilFehler.message}`);

    // Ohne Mandat endet die Buchung vor der Anfrage.
    const { error: mandatFehler } = await service.from("sepa_mandates").insert({
      customer_id: kunde.id,
      iban: "AT611904300234573201",
      account_holder_name: name(schluessel),
      mandate_reference: `E2E111-${marke}-${kunde.nachname}`.slice(0, 35),
    });
    if (mandatFehler) throw new Error(`PROJ-111 Mandat: ${mandatFehler.message}`);
  }

  // Zwei Gutscheine für die Abläufe, einer als „Bestandscode“: ohne Angabe der
  // Art — genau so, wie jeder Code vor diesem Feature in der Tabelle steht.
  //
  // Drei **einzelne** Einfügungen, nicht eine Liste: PostgREST bildet bei einer
  // Liste die Vereinigung aller Spalten und schreibt für jede Zeile, die eine
  // davon nicht nennt, ausdrücklich NULL — der Vorgabewert der Spalte kommt
  // dann nicht zum Zug. Die Liste scheiterte deshalb mit „null value in column
  // discount_scope“. Einzeln eingefügt greift die Vorgabe, und genau das soll
  // der Bestandscode prüfen.
  const codes: Record<string, unknown>[] = [
    {
      code: CODE_ERSTE,
      discount_type: "fixed",
      discount_amount: 17,
      max_redemptions: 9,
      discount_scope: "first_charge",
    },
    {
      code: CODE_DAUER,
      discount_type: "percent",
      discount_amount: 20,
      max_redemptions: 9,
      discount_scope: "permanent",
    },
    {
      code: CODE_STAPEL,
      discount_type: "fixed",
      discount_amount: 17,
      max_redemptions: 9,
      discount_scope: "first_charge",
    },
    {
      code: CODE_ZWEIFACH,
      discount_type: "fixed",
      discount_amount: 17,
      max_redemptions: 9,
      discount_scope: "first_charge",
    },
    // Ohne Angabe der Art — so steht ein Code von vor PROJ-111 in der Tabelle.
    { code: CODE_BESTAND, discount_type: "fixed", discount_amount: 5, max_redemptions: 9 },
  ];
  for (const code of codes) {
    const { data: angelegt, error: codeFehler } = await service
      .from("coupons")
      .insert(code as never)
      .select("id")
      .single();
    if (codeFehler) throw new Error(`PROJ-111 Gutschein ${code.code}: ${codeFehler.message}`);
    if (code.code === CODE_ZWEIFACH) codeZweifachId = (angelegt as { id: string }).id;
  }
});

test.afterAll(async () => {
  await raeumeAuf();
  const { data: resteCodes } = await service.from("coupons").select("code").ilike("code", "E2E111%");
  const { data: resteKurse } = await service.from("courses").select("name").like("name", "E2E111%");
  const { data: resteAbos } = await service
    .from("subscriptions")
    .select("id")
    .in("customer_id", Object.values(KUNDEN).map((k) => k.id).filter(Boolean));
  const liegengeblieben = [
    ...(resteCodes ?? []).map((r) => `Gutschein ${r.code}`),
    ...(resteKurse ?? []).map((r) => `Kurs ${r.name}`),
    ...((resteAbos ?? []).length ? [`${resteAbos!.length} Abos`] : []),
  ];
  if (liegengeblieben.length > 0) {
    throw new Error(`PROJ-111: liegen geblieben: ${liegengeblieben.join(", ")}`);
  }
});

test.describe("PROJ-111: Die Art am Gutschein", () => {
  test("Das Formular bietet beide Arten an und hat „Dauerrabatt“ vorbelegt", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/gutscheine");
    await page.waitForTimeout(1000);

    const auswahl = page.locator("#coupon-scope");
    await expect(auswahl, "Ohne Vorbelegung wäre jede Aktion ein Glücksspiel").toHaveText(/Dauerrabatt/);

    await auswahl.click();
    await page.waitForTimeout(400);
    await expect(page.getByRole("option", { name: "Dauerrabatt" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Nur erste Abbuchung" })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("Ein neuer Code mit „nur erste Abbuchung“ steht so in der Liste", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/gutscheine");
    await page.waitForTimeout(1000);

    await page.locator("#coupon-code").fill(CODE_NEU);
    await page.locator("#coupon-amount").fill("10");
    await page.locator("#coupon-max").fill("3");
    await page.locator("#coupon-scope").click();
    await page.waitForTimeout(400);
    await page.getByRole("option", { name: "Nur erste Abbuchung" }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Gutschein anlegen" }).click();
    await page.waitForTimeout(2000);

    const zeile = page.locator("tr", { hasText: CODE_NEU });
    await expect(zeile).toBeVisible();
    await expect(zeile.getByRole("combobox")).toHaveText(/Nur erste Abbuchung/);

    // Und nach dem Neuladen steht es noch da — nicht nur im Bildschirmzustand.
    await gehZu(page, "/admin/gutscheine");
    await page.waitForTimeout(1200);
    await expect(page.locator("tr", { hasText: CODE_NEU }).getByRole("combobox")).toHaveText(
      /Nur erste Abbuchung/
    );
  });

  test("Ein Code von vor diesem Feature steht als Dauerrabatt da", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/gutscheine");
    await page.waitForTimeout(1200);

    // CODE_BESTAND wurde ohne Angabe der Art eingefügt — so hat jeder Code vor
    // PROJ-111 in der Tabelle gestanden, und so hat er auch gewirkt.
    await expect(page.locator("tr", { hasText: CODE_BESTAND }).getByRole("combobox")).toHaveText(
      /Dauerrabatt/
    );
  });

  test("Die Art lässt sich in der Liste umstellen, und das hält", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/gutscheine");
    await page.waitForTimeout(1200);

    const zeile = page.locator("tr", { hasText: CODE_BESTAND });
    await zeile.getByRole("combobox").click();
    await page.waitForTimeout(400);
    await page.getByRole("option", { name: "Nur erste Abbuchung" }).click();
    await page.waitForTimeout(2000);

    await gehZu(page, "/admin/gutscheine");
    await page.waitForTimeout(1200);
    await expect(page.locator("tr", { hasText: CODE_BESTAND }).getByRole("combobox")).toHaveText(
      /Nur erste Abbuchung/
    );
  });
});

test.describe("PROJ-111: Was der Kunde beim Buchen liest", () => {
  test("Ein dauerhafter Code sagt, dass er dauerhaft wirkt", async ({ page }) => {
    await alsKunde(page, "dauer");
    await oeffneBuchung(page);
    await fuelleAnfrage(page);

    await page.locator("#booking-coupon").fill(CODE_DAUER);
    await page.waitForTimeout(2500);
    const hinweis = page.getByTestId("gutschein-hinweis");
    await expect(hinweis).toContainText("dauerhaft");
    await expect(hinweis).toContainText("20%");
  });

  test("Ein Code „nur erste Abbuchung“ nennt beide Beträge", async ({ page }) => {
    await alsKunde(page, "erste");
    await oeffneBuchung(page);
    await fuelleAnfrage(page);

    await page.locator("#booking-coupon").fill(CODE_ERSTE);
    await page.waitForTimeout(2500);

    // Der Kern dieses Features aus Kundensicht: Die zweite Abbuchung darf
    // niemanden überraschen.
    const hinweis = page.getByTestId("gutschein-hinweis");
    await expect(hinweis, "Der rabattierte Betrag fehlt").toContainText(preis(48));
    await expect(hinweis, "Der reguläre Betrag fehlt").toContainText(preis(KURSPREIS));
    await expect(hinweis).toContainText("erste Abbuchung");
  });

  test("Ein ungültiger Code wird abgelehnt wie bisher", async ({ page }) => {
    await alsKunde(page, "erste");
    await oeffneBuchung(page);
    await fuelleAnfrage(page);

    await page.locator("#booking-coupon").fill(`E2E111GIBTESNICHT${marke}`);
    await page.waitForTimeout(2500);
    await expect(page.getByText(/Dieser Code ist nicht gültig/)).toBeVisible();
    await expect(page.getByTestId("gutschein-hinweis")).toHaveCount(0);
  });
});

test.describe("PROJ-111: Bestätigen und was danach am Abo steht", () => {
  test("Der Dialog nennt beide Beträge, und ein regulärer Preis nimmt den Merker weg", async ({
    page,
  }) => {
    await alsKunde(page, "erste");
    await oeffneBuchung(page);
    await fuelleAnfrage(page);
    await sendeAnfrageMit(page, CODE_ERSTE);

    await anmelden(page, ADMIN);
    const zeile = await anfragezeile(page, "erste");
    await expect(zeile).toBeVisible();
    await zeile.getByRole("button", { name: "Bestätigen" }).click();
    await page.waitForTimeout(1500);

    await expect(page.locator("#sub-price"), "Der Preis soll rabattiert vorgeschlagen sein").toHaveValue(
      "48"
    );
    const art = page.getByTestId("gutschein-art");
    await expect(art).toContainText(preis(48));
    await expect(art).toContainText(preis(KURSPREIS));
    await expect(art).toContainText("erste Abbuchung");
    // Kein Termin: Wann die zweite Abbuchung kommt, hängt am Zyklus und am Lauf.
    await expect(art).not.toContainText(/\d{2}\.\d{2}\.\d{4}/);

    // Überschreibt die Verwaltung den Vorschlag mit genau dem regulären Betrag,
    // gibt es nichts umzustellen — und das soll sofort dastehen, nicht erst
    // nach dem Bestätigen.
    await page.locator("#sub-price").fill(String(KURSPREIS));
    await page.waitForTimeout(700);
    await expect(art, "Wer den Vorschlag überschreibt, soll die Folge sofort sehen").toContainText(
      "kein Merker"
    );

    // Zurück auf den rabattierten Preis — bestätigt wird, was zugesagt war.
    await page.locator("#sub-price").fill("48");
    await page.waitForTimeout(700);
    await expect(art).toContainText(preis(KURSPREIS));

    await page.getByRole("dialog").getByRole("button", { name: "Bestätigen" }).click();
    await page.waitForTimeout(2500);
  });

  test("Nach dem Bestätigen steht der Merker in der Kundenakte", async ({ page }) => {
    await anmelden(page, ADMIN);
    await oeffneKundenakte(page, "erste");

    const merker = page.getByTestId("intro-rabatt");
    await expect(merker, "Ohne diesen Satz sieht der Preis wie ein Dauerpreis aus").toBeVisible();
    await expect(merker).toContainText(preis(KURSPREIS));
  });

  test("Die Art des Gutscheins nachträglich zu ändern lässt das Abo in Ruhe", async ({ page }) => {
    await anmelden(page, ADMIN);
    await gehZu(page, "/admin/gutscheine");
    await page.waitForTimeout(1200);
    const zeile = page.locator("tr", { hasText: CODE_ERSTE });
    await zeile.getByRole("combobox").click();
    await page.waitForTimeout(400);
    await page.getByRole("option", { name: "Dauerrabatt" }).click();
    await page.waitForTimeout(2000);

    // Eine Änderung wirkt nur nach vorn: Wer eingelöst hat, behält Preis und
    // Merker (dieselbe Linie wie bei den Kurskosten in PROJ-110).
    await oeffneKundenakte(page, "erste");
    const merker = page.getByTestId("intro-rabatt");
    await expect(merker).toBeVisible();
    await expect(merker).toContainText(preis(KURSPREIS));
  });

  test("Der Kunde sieht denselben Satz in seinem Bereich, ohne Datum", async ({ page }) => {
    await alsKunde(page, "erste");
    await oeffneMeinAbo(page);

    const merker = page.getByTestId("intro-rabatt");
    await expect(merker).toBeVisible();
    await expect(merker).toContainText(preis(48));
    await expect(merker).toContainText(preis(KURSPREIS));
    await expect(merker).not.toContainText(/\d{2}\.\d{2}\.\d{4}/);
  });

  test("Ein dauerhafter Gutschein sagt im Dialog „Dauerrabatt“ und legt keinen Merker an", async ({
    page,
  }) => {
    await alsKunde(page, "dauer");
    await oeffneBuchung(page);
    await fuelleAnfrage(page);
    await sendeAnfrageMit(page, CODE_DAUER);

    await anmelden(page, ADMIN);
    const zeile = await anfragezeile(page, "dauer");
    await zeile.getByRole("button", { name: "Bestätigen" }).click();
    await page.waitForTimeout(1500);

    await expect(page.locator("#sub-price")).toHaveValue("52");
    await expect(page.getByTestId("gutschein-art")).toContainText("Dauerrabatt");

    await page.getByRole("dialog").getByRole("button", { name: "Bestätigen" }).click();
    await page.waitForTimeout(2500);

    await oeffneKundenakte(page, "dauer");
    await expect(
      page.getByTestId("intro-rabatt"),
      "Ein Dauerrabatt ist kein Merker — sonst endete er doch"
    ).toHaveCount(0);
  });

  test("Der Stapel legt denselben Merker an wie der Einzelweg", async ({ page }) => {
    await alsKunde(page, "stapel");
    await oeffneBuchung(page);
    await fuelleAnfrage(page);
    await sendeAnfrageMit(page, CODE_STAPEL);

    await anmelden(page, ADMIN);
    const zeile = await anfragezeile(page, "stapel");
    await zeile.getByRole("checkbox").check();
    await page.waitForTimeout(500);
    await page
      .getByRole("group", { name: "Stapelaktionen" })
      .getByRole("button", { name: "Bestätigen" })
      .click();
    await page.waitForTimeout(1500);

    // Die Vorschau sagt, was entsteht — ein Stapel darf nicht verschweigen,
    // was er anlegt.
    const vorschau = page.getByRole("dialog");
    await expect(vorschau).toContainText("Nur die erste Abbuchung rabattiert");
    await expect(vorschau).toContainText(preis(KURSPREIS));

    await vorschau.getByRole("button", { name: "Bestätigen" }).click();
    await page.waitForTimeout(3000);

    await oeffneKundenakte(page, "stapel");
    await expect(page.getByTestId("intro-rabatt")).toBeVisible();
    await expect(page.getByTestId("intro-rabatt")).toContainText(preis(KURSPREIS));
  });
  test("BUG-1: Zwei Anfragen mit demselben Code — beide Abos fallen zurück", async ({ page }) => {
    // Die Datenbank laesst zwei offene Anfragen mit demselben Code zu, solange
    // der Kunde kein Abo hat. Beim zweiten Bestaetigen loest der Gutschein
    // nicht mehr ein — der Preis im Feld ist aber der rabattierte.
    //
    // Erst hing der Merker an der Einloesung. Dann sagte der Dialog beim
    // zweiten Mal dasselbe zu wie beim ersten und das Abo blieb trotzdem fuer
    // immer beim rabattierten Preis (QA 2026-12-10, gemessen). Seitdem folgt
    // der Merker dem angehefteten Gutschein: Wer einen Rabatt gewaehrt, beendet
    // ihn auch.
    //
    // Die zwei Anfragen entstehen hier direkt in der Datenbank. Der Weg dorthin
    // ist nicht der Gegenstand — er wird oben durch die Oberflaeche gegangen —,
    // und zwei vollstaendige Buchungsablaeufe kosteten zwei Minuten fuer nichts.
    for (const kurs of [kursId, kursZweiId]) {
      const { error } = await service.from("course_bookings").insert({
        customer_id: KUNDEN.zweifach.id,
        course_id: kurs,
        type: "regular",
        status: "open",
        chosen_date: EINSTIEG,
        desired_plan: "single_course",
        price: KURSPREIS,
        coupon_id: codeZweifachId,
        terms_accepted_at: new Date().toISOString(),
        terms_version: "2026-12",
      });
      if (error) throw new Error(`Anfrage fuer BUG-1: ${error.message}`);
    }

    await anmelden(page, ADMIN);

    for (const runde of [1, 2]) {
      await gehZu(page, "/admin/buchungen");
      await page.waitForTimeout(2000);
      const zeile = page
        .locator("tr", { hasText: name("zweifach") })
        .filter({ hasText: "Buchungsanfrage" })
        .first();
      await zeile.getByRole("button", { name: "Bestätigen" }).click();
      await page.waitForTimeout(1500);

      // Beide Male dieselbe Zusage — und beide Male muss sie stimmen.
      await expect(
        page.locator("#sub-price"),
        `Runde ${runde}: Preis nicht rabattiert vorgeschlagen`
      ).toHaveValue("48");
      await expect(
        page.getByTestId("gutschein-art"),
        `Runde ${runde}: der Dialog nennt den regulären Preis nicht`
      ).toContainText(preis(KURSPREIS));

      await page.getByRole("dialog").getByRole("button", { name: "Bestätigen" }).click();
      await page.waitForTimeout(2500);
    }

    await oeffneKundenakte(page, "zweifach");
    await expect(
      page.getByTestId("intro-rabatt"),
      "Ein Abo blieb ohne Merker — und damit für immer beim rabattierten Preis"
    ).toHaveCount(2);

    // Eingelöst wird der Code trotzdem nur einmal. Das war nie der Fehler und
    // soll es auch nicht werden.
    const { data: stand } = await service
      .from("coupons")
      .select("redemption_count")
      .eq("id", codeZweifachId)
      .single();
    expect(stand?.redemption_count, "Der Code darf nur einmal zählen").toBe(1);
  });
});

import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { gehZu } from "./navigation";
import { ladeTestUmgebung } from "./env";

try {
  ladeTestUmgebung();
} catch {
  // Schon geladen — unkritisch.
}

const URL_DB = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const PASSWORT = "EmailWechsel2026";

let service: SupabaseClient;

/**
 * PROJ-113: Die eigene E-Mail-Adresse im Profil ändern.
 *
 * WAS HIER NICHT GEPRÜFT WERDEN KANN, UND WARUM NICHT. Der erfolgreiche Weg —
 * anfordern, zwei Mails, beide bestätigen, neue Adresse gilt — ist gegen die
 * Testdatenbank nicht erreichbar. Am 2026-12-16 nachgemessen, beides direkt
 * gegen das Testprojekt:
 *
 * 1. Eine Adresse auf `.test` lehnt der Anmeldedienst für eine vom Kunden
 *    angestoßene Änderung ab (`email_address_invalid`, Status 400) — und zwar
 *    schon wegen der **bisherigen** Adresse des Kontos. Testkonten tragen diese
 *    Endung aber mit Absicht: Dorthin stellt niemand zu, und
 *    `isTestAccountEmail` hält die Hinweise an die Verwaltung davon fern.
 * 2. Mit einer zustellbaren Adresse greift sofort `over_email_send_rate_limit`
 *    (Status 429). Das Testprojekt hat keinen eigenen Mailserver hinterlegt,
 *    und ohne den erlaubt der Dienst zwei Auth-Mails je Stunde. Eine Änderung
 *    kostet zwei.
 *
 * Geprüft wird deshalb alles, was die Anwendung selbst beiträgt: die
 * Adressprüfung, die Passwortprüfung, dass der Dienst wirklich gefragt wird,
 * dass seine Antwort an der richtigen Stelle landet — und vor allem, dass in
 * **keinem** abgelehnten Fall etwas halb Angefordertes am Konto zurückbleibt.
 * Was dem Dienst gehört, prüft der Dienst.
 *
 * Diese Lücke schließt sich von selbst, sobald das Testprojekt einen eigenen
 * Mailserver bekommt; dann gehört hier eine Prüfung des ganzen Weges her.
 */
async function kontoAnlegen(mail: string): Promise<string> {
  await kontoLoeschen(mail);
  const { data, error } = await service.auth.admin.createUser({
    email: mail,
    password: PASSWORT,
    email_confirm: true,
  });
  if (error) throw error;
  return data.user.id;
}

async function kontoLoeschen(mail: string): Promise<void> {
  const { data: alle } = await service.auth.admin.listUsers({ perPage: 400 });
  const konto = alle.users.find((u) => u.email === mail);
  if (konto) await service.auth.admin.deleteUser(konto.id);
}

/** Was am Konto wirklich steht — die Oberfläche allein belegt es nicht. */
async function kontoStand(id: string): Promise<{ adresse: string | null; angefordert: string | null }> {
  const { data, error } = await service.auth.admin.getUserById(id);
  if (error) throw error;
  return {
    adresse: data.user?.email ?? null,
    // GoTrue liefert für „nichts angefordert" je nach Fassung `null`, `undefined`
    // oder eine leere Zeichenkette. Alle drei heißen dasselbe.
    angefordert: data.user?.new_email ? data.user.new_email : null,
  };
}

async function anmelden(page: Page, mail: string, passwort: string): Promise<void> {
  await gehZu(page, "/login");
  // Erst hydrieren lassen — siehe docs/troubleshooting-tests.md.
  await page.waitForTimeout(1200);
  await page.getByLabel(/e-?mail/i).fill(mail);
  await page.getByLabel(/^Passwort$/).fill(passwort);
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Einloggen" }).click();
  await page.waitForURL(/\/(mein-bereich|profil)$/, { timeout: 20000 });
}

/**
 * Den Abschnitt aufklappen und zurückgeben.
 *
 * Angesprochen wird über den Titelanfang: Der aufgeklappte Bereich trägt Titel
 * *und* Hinweis als Beschriftung, ein `name: "E-Mail-Adresse"` passte also auf
 * nichts (PROJ-73 hat denselben Umstand).
 */
async function abschnittOeffnen(page: Page, titel: RegExp) {
  const kopf = page.getByRole("button", { name: titel }).first();
  await expect(kopf).toBeVisible({ timeout: 20000 });
  // Nur aufklappen, wenn er zu ist: Ein zweiter Klick schlösse ihn wieder.
  if ((await kopf.getAttribute("aria-expanded")) !== "true") {
    await kopf.click();
  }
  return page.getByRole("region", { name: titel });
}

async function formularAusfuellen(
  page: Page,
  neueAdresse: string,
  passwort: string,
  titel: RegExp = /^E-Mail-Adresse/,
  knopf = "Adresse ändern"
) {
  const abschnitt = await abschnittOeffnen(page, titel);

  // Auf das Feld warten, nicht auf eine Zeitspanne: Unter Last steht das
  // Formular später, und ein Klick auf einen Knopf, den es noch nicht gibt,
  // geht ins Leere (Lehre aus dem Volllauf vom 2026-10-19).
  const adressfeld = abschnitt.locator('input[name="email"]');
  await expect(adressfeld).toBeVisible({ timeout: 20000 });
  await adressfeld.fill(neueAdresse);
  await abschnitt.locator('input[name="currentPassword"]').fill(passwort);

  const senden = abschnitt.getByRole("button", { name: knopf });
  await expect(senden).toBeEnabled({ timeout: 20000 });
  await senden.click();
  return abschnitt;
}

test.beforeAll(async () => {
  service = createClient(URL_DB, SERVICE, { auth: { persistSession: false } });
});

test.describe("PROJ-113: Die E-Mail-Adresse selbst ändern", () => {
  test("Der Abschnitt nennt die Adresse, mit der man sich anmeldet", async ({ page }) => {
    const mail = "qa-proj113-ansicht@viennasalsastudio.test";
    await kontoAnlegen(mail);

    await anmelden(page, mail, PASSWORT);
    await gehZu(page, "/profil");
    await page.waitForTimeout(1200);

    const abschnitt = await abschnittOeffnen(page, /^E-Mail-Adresse/);
    await expect(abschnitt.getByTestId("email-aktuell")).toContainText(mail);
    // Nichts angefordert, also steht der Hinweis dazu auch nicht da.
    await expect(abschnitt.getByTestId("email-angefordert")).toHaveCount(0);

    await kontoLoeschen(mail);
  });

  test("Die Anfrage geht wirklich an den Anmeldedienst — und seine Antwort steht am Feld", async ({
    page,
  }) => {
    const mail = "qa-proj113-antwort@viennasalsastudio.test";
    const id = await kontoAnlegen(mail);

    await anmelden(page, mail, PASSWORT);
    await gehZu(page, "/profil");
    await page.waitForTimeout(1200);

    // Eingaben, an denen die Anwendung nichts auszusetzen hat: gültige Adresse,
    // richtiges Passwort. Was hier noch abgelehnt wird, lehnt der Dienst ab.
    const abschnitt = await formularAusfuellen(
      page,
      "qa-proj113-antwort-neu@viennasalsastudio.test",
      PASSWORT
    );

    // WELCHE der beiden Antworten kommt, steht nicht fest: Ist das
    // Stundenkontingent für Auth-Mails noch offen, prüft der Dienst die Adresse
    // und lehnt die `.test`-Endung ab; ist es aufgebraucht, antwortet er schon
    // davor mit dem Limit. Im Lauf vom 2026-12-16 kam erst das eine, beim
    // nächsten Mal das andere. Eine Prüfung, die sich auf eine der beiden
    // festlegt, wäre deshalb mal grün und mal rot — und das ist nie ein Befund
    // über den Code (siehe die Lehre aus dem Volllauf vom 2026-10-19).
    //
    // Zugesichert ist dagegen beides hier: Die Antwort des Dienstes **steht**
    // da, und sie steht nicht als Erfolg da.
    const fehler = abschnitt.getByTestId("email-fehler");
    await expect(fehler).toBeVisible({ timeout: 20000 });
    await expect(fehler).toHaveText(
      /Ungültige E-Mail-Adresse|zu viele E-Mails|konnte nicht geändert werden/
    );
    await expect(abschnitt.getByTestId("email-bestaetigung-unterwegs")).toHaveCount(0);

    // Der Punkt dieser Prüfung: Am Konto bleibt nichts halb Angefordertes
    // zurück. Ein Kunde, der eine Fehlermeldung sieht, darf nicht nebenher eine
    // offene Adressänderung haben, von der ihm niemand erzählt hat.
    const stand = await kontoStand(id);
    expect(stand.adresse).toBe(mail);
    expect(stand.angefordert).toBeNull();

    // Und die bisherige Adresse trägt weiterhin durch die Anmeldung.
    const pruef = createClient(URL_DB, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    });
    const { error } = await pruef.auth.signInWithPassword({ email: mail, password: PASSWORT });
    expect(error).toBeNull();

    await kontoLoeschen(mail);
  });

  test("Ein falsches Passwort fordert gar nichts an", async ({ page }) => {
    const mail = "qa-proj113-falsch@viennasalsastudio.test";
    const id = await kontoAnlegen(mail);

    await anmelden(page, mail, PASSWORT);
    await gehZu(page, "/profil");
    await page.waitForTimeout(1200);

    await formularAusfuellen(page, "qa-proj113-falsch-neu@viennasalsastudio.test", "FalschesPasswort2026");
    await expect(page.getByText("Das aktuelle Passwort stimmt nicht.")).toBeVisible({
      timeout: 20000,
    });

    // Die Meldung allein belegt nichts: Am Konto darf nichts angefordert sein.
    const stand = await kontoStand(id);
    expect(stand.adresse).toBe(mail);
    expect(stand.angefordert).toBeNull();

    await kontoLoeschen(mail);
  });

  test("Die eigene Adresse wird abgewiesen, ohne dass eine Mail hinausgeht", async ({ page }) => {
    const mail = "qa-proj113-gleich@viennasalsastudio.test";
    const id = await kontoAnlegen(mail);

    await anmelden(page, mail, PASSWORT);
    await gehZu(page, "/profil");
    await page.waitForTimeout(1200);

    // In anderer Schreibweise — es ist dieselbe Adresse, und der Kunde soll
    // nicht auf eine Umstellung warten, die keine ist.
    await formularAusfuellen(page, mail.toUpperCase(), PASSWORT);
    await expect(page.getByText("Das ist bereits deine Adresse.")).toBeVisible({ timeout: 20000 });

    const stand = await kontoStand(id);
    expect(stand.angefordert).toBeNull();

    await kontoLoeschen(mail);
  });

  test("Auf Englisch ist der Abschnitt englisch", async ({ page }) => {
    const mail = "qa-proj113-englisch@viennasalsastudio.test";
    await kontoAnlegen(mail);

    await anmelden(page, mail, PASSWORT);
    await gehZu(page, "/en/profil");
    await page.waitForTimeout(1200);

    // Bewusst ohne Absenden: Diese Prüfung gilt dem Text, und jede Anforderung
    // kostet zwei Mails aus dem Stundenkontingent (siehe Kopf).
    const abschnitt = await abschnittOeffnen(page, /^Email address/);
    await expect(abschnitt.getByText("Current address")).toBeVisible();
    await expect(abschnitt.getByText("New email address")).toBeVisible();
    await expect(abschnitt.getByRole("button", { name: "Change address" })).toBeVisible();
    // Kein deutsches Wort im englischen Abschnitt.
    await expect(abschnitt.getByText(/Adresse ändern|Aktuelle Adresse/)).toHaveCount(0);

    await kontoLoeschen(mail);
  });
});

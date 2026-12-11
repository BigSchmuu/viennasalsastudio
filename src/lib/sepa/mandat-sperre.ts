/**
 * Keine Lastschrift gegen ein widerrufenes Mandat (PROJ-105).
 *
 * Eine Position trägt IBAN und Mandatsreferenz **vom Anlegen des Laufs**. Wird
 * das Mandat danach widerrufen, stand die Lastschrift trotzdem in der Datei:
 * Beim Erzeugen wurden die Mandate nur noch wegen des Unterschriftsdatums
 * gelesen, `revoked_at` kam in der Abfrage nicht vor.
 *
 * Am 2026-11-17 ist genau das beinahe passiert. Es hat nur deshalb nicht
 * stattgefunden, weil der Betreiber den Entwurf verworfen hat.
 *
 * Ein Einzug nach Widerruf ist eine nicht autorisierte Lastschrift — der Kunde
 * kann sie 13 Monate lang zurückholen, und recht hat er dabei.
 *
 * Die Regel steht hier als reine Funktion, damit sie an einer Stelle ist und
 * ohne Datenbank geprüft werden kann: Sie sperrt sowohl das Erzeugen der Datei
 * als auch das Bestätigen des Uploads.
 */

export type ZuPruefendePosition = {
  mandate_reference: string;
  account_holder_name: string;
};

export type MandatsStand = {
  mandate_reference: string;
  revoked_at: string | null;
};

/**
 * Die Kontoinhaber der Positionen, deren Mandat widerrufen ist — alphabetisch
 * und ohne Wiederholung, damit die Meldung lesbar bleibt.
 *
 * Positionen, deren Mandatsreferenz in `mandate` gar nicht vorkommt, gelten
 * hier **nicht** als widerrufen — ein Widerruf ist etwas, das jemand erklärt
 * hat, und das steht in einer Zeile. Dieser Fall hat seit dem 2026-12-11 seine
 * eigene Prüfung: `ohneMandatszeileInhaber`.
 */
export function widerrufeneInhaber(
  positionen: ZuPruefendePosition[],
  mandate: MandatsStand[]
): string[] {
  const widerrufen = new Set(
    mandate.filter((m) => m.revoked_at !== null).map((m) => m.mandate_reference)
  );
  const inhaber = new Set(
    positionen
      .filter((p) => widerrufen.has(p.mandate_reference))
      .map((p) => p.account_holder_name)
  );
  return [...inhaber].sort((a, b) => a.localeCompare(b, "de"));
}

/**
 * Die Meldung dazu.
 *
 * Sie nennt den Weg zurück, und zwar den **richtigen**: Position entfernen und
 * neu eintragen. Hat der Kunde inzwischen neue Bankdaten hinterlegt, greift
 * dabei das aktuelle Mandat; hat er keine, lehnt das Eintragen ab und der
 * Betrag gehört auf die Barzahlungsliste. Ohne diesen Satz würde der Betreiber
 * den ganzen Entwurf verwerfen — und damit Kündigungsdaten verwaisen lassen.
 */
export function widerrufeneMeldung(inhaber: string[]): string {
  const wer = inhaber.join(", ");
  const einer = inhaber.length === 1;
  return (
    `Für ${einer ? "diese Position" : "diese Positionen"} wurde das SEPA-Mandat widerrufen: ${wer}. ` +
    `Gegen einen Widerruf darf nicht abgebucht werden. Entferne ${einer ? "die Position" : "die Positionen"} ` +
    `und trage ${einer ? "sie" : "sie"} neu ein — dann greift das aktuelle Mandat, oder das Eintragen lehnt ab ` +
    `und der Betrag gehört auf die Barzahlungsliste.`
  );
}

/**
 * Die Kontoinhaber der Positionen, zu deren Mandatsreferenz es **gar keine**
 * Zeile gibt (PROJ-105, entschieden am 2026-12-11).
 *
 * Bis hierher lief so eine Position durch, und die Bankdatei bekam statt des
 * Unterschriftsdatums den Fälligkeitstag eingesetzt
 * (`signedDateByReference.get(...) ?? run.due_date`). Das ist keine Kleinigkeit:
 * Die Datei behauptet dann ein Datum, an dem niemand etwas unterschrieben hat.
 * Welche Zustimmung die Lastschrift trägt, ist genau die Frage, auf die es bei
 * einer Rückholung ankommt.
 *
 * **Kein heutiger Weg der Anwendung erzeugt diesen Zustand.** `mandate.ts`
 * legt Mandate nur an und setzt `revoked_at`; gelöscht wird nie, weil SEPA die
 * Aufbewahrung verlangt, und die Referenz wird nach dem Anlegen nirgends
 * geändert. Am 2026-11-20 war daraus geschlossen worden, der Fall könne in
 * Produktion nicht entstehen, und er bliebe ungeprüft.
 *
 * **Am 2026-12-11 nachgemessen:** In der Testdatenbank haben 4 von 25 Positionen
 * keine Mandatszeile — und alle vier gehoeren Kunden der PROJ-7-Fixtures. Deren
 * `beforeAll` loescht die Mandate seiner beiden Kunden mit dem Dienstschluessel,
 * waehrend aeltere Laeufe noch Positionen dieser Kunden halten. Der Schluss vom
 * 2026-11-20 stimmt also: Kein Weg der Anwendung erzeugt den Zustand.
 *
 * **Gesperrt wird er trotzdem**, aus zwei Gruenden. Erstens haelt ihn nichts
 * fern: Es gibt keinen Fremdschluessel von `mandate_reference` der Position auf
 * `sepa_mandates` und kann keinen geben, weil die Referenz absichtlich eine
 * Momentaufnahme ist. Dass eine Loeschung des Kunden den Zustand heute nicht
 * erzeugt, liegt allein daran, dass `sepa_collection_items.customer_id` ohne
 * `on delete`-Zusatz auf `profiles` zeigt und die Loeschung verweigert, waehrend
 * `sepa_mandates.customer_id` mit `on delete cascade` daran haengt — ein Zufall
 * zweier Spaltendefinitionen, keine ausgesprochene Regel. Zweitens war das
 * Verhalten davor still **und** falsch: Die Datei nannte ein Unterschriftsdatum,
 * das niemand gegeben hat.
 *
 * Eigene Meldung und nicht die des Widerrufs: Die Ursache ist eine andere, und
 * der Weg zurück ist derselbe — aber ein Betreiber, dem „widerrufen“ gemeldet
 * wird, sucht beim Kunden nach einer Erklärung, die es nicht gibt.
 */
export function ohneMandatszeileInhaber(
  positionen: ZuPruefendePosition[],
  mandate: MandatsStand[]
): string[] {
  const bekannt = new Set(mandate.map((m) => m.mandate_reference));
  const inhaber = new Set(
    positionen.filter((p) => !bekannt.has(p.mandate_reference)).map((p) => p.account_holder_name)
  );
  return [...inhaber].sort((a, b) => a.localeCompare(b, "de"));
}

/**
 * Die Meldung dazu.
 *
 * Sie sagt, was fehlt, und nicht „widerrufen“ — sonst sucht der Betreiber beim
 * Kunden nach einer Kündigung, die niemand ausgesprochen hat. Der Weg zurück ist
 * derselbe wie beim Widerruf: entfernen und neu eintragen, dann greift das
 * aktuelle Mandat.
 */
export function ohneMandatszeileMeldung(inhaber: string[]): string {
  const wer = inhaber.join(", ");
  const einer = inhaber.length === 1;
  return (
    `Zu ${einer ? "dieser Position" : "diesen Positionen"} gibt es kein hinterlegtes SEPA-Mandat ` +
    `mehr: ${wer}. Die Datei würde ein Unterschriftsdatum nennen, das niemand gegeben hat. ` +
    `Entferne ${einer ? "die Position" : "die Positionen"} und trage sie neu ein — ` +
    `dann greift das aktuelle Mandat, oder das Eintragen lehnt ab und der Betrag gehört auf die ` +
    `Barzahlungsliste.`
  );
}

/**
 * Beide Sperren auf einmal — oder `null`, wenn nichts im Weg steht.
 *
 * An einer Stelle, weil beide Aufrufer (Datei erzeugen, Upload bestätigen)
 * dieselben beiden Fragen stellen müssen. Und in **einer** Antwort, damit der
 * Betreiber nicht zweimal auf denselben Knopf drückt, um die zweite Hälfte des
 * Problems zu erfahren.
 *
 * Die beiden Mengen überschneiden sich nicht: Wer widerrufen hat, hat eine
 * Zeile. Steht nur ein Widerruf im Weg, lautet die Meldung Wort für Wort wie
 * vorher.
 */
export function sperrgrund(
  positionen: ZuPruefendePosition[],
  mandate: MandatsStand[]
): string | null {
  const teile: string[] = [];
  const widerrufen = widerrufeneInhaber(positionen, mandate);
  if (widerrufen.length > 0) teile.push(widerrufeneMeldung(widerrufen));
  const ohneZeile = ohneMandatszeileInhaber(positionen, mandate);
  if (ohneZeile.length > 0) teile.push(ohneMandatszeileMeldung(ohneZeile));
  return teile.length > 0 ? teile.join(" ") : null;
}

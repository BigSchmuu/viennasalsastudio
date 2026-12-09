/**
 * PROJ-110: Was ein Kurs in einem Zeitraum gekostet hat.
 *
 * Miete und Honorar stehen je Termin am Kurs — der Saal ist stundenweise
 * gemietet. Welche Termine wirklich stattfanden, sagt occurrencesBetween
 * (Kurszeitraum, Pausen, Ferien); hier wird nur noch der Satz dazu gesucht,
 * der an diesem Tag galt.
 *
 * Termine ohne hinterlegten Satz werden gezaehlt, nicht mit 0 verrechnet. Ein
 * Kurs ohne Kosten sieht sonst hochprofitabel aus, und das ist die
 * gefaehrlichste Luege, die diese Seite erzaehlen koennte.
 */

export type Kostensatz = {
  gueltigAb: string;
  gueltigBis: string | null;
  miete: number;
  honorar: number;
};

export type Kurskosten = {
  miete: number;
  honorar: number;
  termine: number;
  /** Termine, fuer die kein Satz hinterlegt ist. */
  termineOhneSatz: number;
};

/**
 * Der Satz, der an einem Tag gilt — oder null.
 *
 * Generisch, damit die Oberflaeche ihre eigenen Felder (die Kennung des
 * Satzes) behaelt und nicht ein zweites Mal suchen muss.
 */
export function satzAm<T extends Kostensatz>(saetze: T[], datum: string): T | null {
  for (const satz of saetze) {
    if (datum < satz.gueltigAb) continue;
    if (satz.gueltigBis !== null && datum > satz.gueltigBis) continue;
    return satz;
  }
  return null;
}

export function kostenFuerTermine(
  saetze: Kostensatz[],
  termine: string[]
): Kurskosten {
  let miete = 0;
  let honorar = 0;
  let ohneSatz = 0;

  for (const termin of termine) {
    const satz = satzAm(saetze, termin);
    if (!satz) {
      ohneSatz += 1;
      continue;
    }
    miete += satz.miete;
    honorar += satz.honorar;
  }

  return { miete, honorar, termine: termine.length, termineOhneSatz: ohneSatz };
}

/**
 * PROJ-110: Welche Ausgaben in einen Zeitraum fallen.
 *
 * Ein monatlicher Posten ist eine Regel, keine Zeile: Er wird nicht vom
 * Nachtlauf angelegt, sondern hier gerechnet. Dadurch kann kein Monat
 * vergessen werden, und ein geaenderter Betrag verfaelscht die Vergangenheit
 * nicht (dafuer wird der Posten beendet und ein neuer angelegt).
 *
 * Gerechnet wird in Zeichenketten der Form JJJJ-MM-TT. Das ist Absicht: Date
 * zieht eine Zeitzone ein, und bei einem Faelligkeitstag am Monatsersten
 * entscheidet die Zeitzone sonst darueber, ob ein Posten noch in den Vormonat
 * faellt.
 */

export type Ausgabenart = "einmalig" | "monatlich";

export type Ausgabenposten = {
  id: string;
  kategorieId: string;
  betrag: number;
  art: Ausgabenart;
  /** Nur bei einmalig. */
  faelligAm: string | null;
  /** Nur bei monatlich. */
  gueltigAb: string | null;
  gueltigBis: string | null;
  /** Nur bei monatlich, 1 bis 28. */
  faelligTag: number | null;
};

/** Die Monate, die ein Zeitraum beruehrt, als JJJJ-MM. */
export function beruehrteMonate(von: string, bis: string): string[] {
  if (von > bis) return [];
  const monate: string[] = [];
  let jahr = Number(von.slice(0, 4));
  let monat = Number(von.slice(5, 7));
  const letzter = bis.slice(0, 7);
  // Eine Obergrenze, damit ein verdrehter Aufruf nicht endlos laeuft.
  for (let i = 0; i < 1200; i++) {
    const marke = `${jahr}-${String(monat).padStart(2, "0")}`;
    monate.push(marke);
    if (marke >= letzter) break;
    monat += 1;
    if (monat > 12) {
      monat = 1;
      jahr += 1;
    }
  }
  return monate;
}

/**
 * Die Tage, an denen ein Posten im Zeitraum faellig wird. Leer heisst: zaehlt
 * in diesem Zeitraum nicht.
 */
export function faelligkeitenImZeitraum(
  posten: Ausgabenposten,
  von: string,
  bis: string
): string[] {
  if (posten.art === "einmalig") {
    const tag = posten.faelligAm;
    return tag && tag >= von && tag <= bis ? [tag] : [];
  }

  const ab = posten.gueltigAb;
  const tag = posten.faelligTag;
  if (!ab || !tag) return [];

  return beruehrteMonate(von, bis)
    .map((monat) => `${monat}-${String(tag).padStart(2, "0")}`)
    .filter(
      (datum) =>
        datum >= von &&
        datum <= bis &&
        datum >= ab &&
        (posten.gueltigBis === null || datum <= posten.gueltigBis)
    );
}

/** Summe je Kategorie. Kategorien ohne Ausgabe im Zeitraum fehlen in der Karte. */
export function ausgabenJeKategorie(
  posten: Ausgabenposten[],
  von: string,
  bis: string
): Map<string, number> {
  const summen = new Map<string, number>();
  for (const p of posten) {
    const anzahl = faelligkeitenImZeitraum(p, von, bis).length;
    if (anzahl === 0) continue;
    summen.set(p.kategorieId, (summen.get(p.kategorieId) ?? 0) + p.betrag * anzahl);
  }
  return summen;
}

export function ausgabenSumme(
  posten: Ausgabenposten[],
  von: string,
  bis: string
): number {
  let summe = 0;
  for (const wert of ausgabenJeKategorie(posten, von, bis).values()) summe += wert;
  return summe;
}

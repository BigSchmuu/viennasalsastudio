/**
 * Reicht der Vorlauf der eingetragenen Zyklen? (PROJ-107 Stufe 3)
 *
 * Zyklen trägt der Betreiber von Hand ein. Fehlt der nächste, fällt das heute
 * erst auf, wenn ihn etwas braucht — und dann greift ein Rückfallweg, nicht
 * eine Fehlermeldung. Deshalb ein Hinweis, sobald der letzte eingetragene
 * Zyklus näher als vier Wochen rückt (entschieden am 2026-12-11).
 *
 * Die Schwelle ist die Länge eines Zyklus: Wer vier Wochen vorher gewarnt
 * wird, hat genau einen Zyklus Zeit, die Schließungen nachzusehen, bevor das
 * Datum gebraucht wird.
 *
 * Drei Lagen statt einer, weil sie Verschiedenes bedeuten und der Hinweis
 * nicht für alle derselbe Satz sein darf:
 *
 * - `keiner` — es ist überhaupt kein Zyklus eingetragen. Der Kaltstart: jede
 *   Rechnung läuft am einzelnen Abo, nicht am gemeinsamen Zyklus.
 * - `luecke` — der letzte Zyklus ist **vorbei**, für heute gibt es keinen.
 *   Kündigungen rechnen vom letzten Zyklus weiter (Migration 20261211170000),
 *   ein Lastschriftlauf fällt auf die alte Vier-Wochen-Regel zurück.
 * - `knapp` — der Zyklus läuft noch, aber nicht mehr lange.
 *
 * `null` heisst: genug Vorlauf, kein Hinweis. Eine Warnung, die immer steht,
 * wird nicht gelesen.
 */

/** Ab wann gewarnt wird. Vier Wochen — die Länge eines Zyklus. */
export const VORLAUF_SCHWELLE_TAGE = 28;

const TAG_MS = 86_400_000;

function tageZwischen(von: string, bis: string): number {
  return Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / TAG_MS);
}

export type Vorlauf =
  | { art: "keiner" }
  | { art: "luecke"; ende: string; tage: number }
  | { art: "knapp"; ende: string; tage: number };

/**
 * @param letztesEnde Der letzte Tag des jüngsten eingetragenen Zyklus, oder
 *   `null`, wenn keiner eingetragen ist.
 * @param heute Der Wiener Kalendertag — nicht der des Servers.
 */
export function vorlauf(letztesEnde: string | null, heute: string): Vorlauf | null {
  if (letztesEnde === null) return { art: "keiner" };

  const tage = tageZwischen(heute, letztesEnde);
  // Vorbei: Der Hinweis nennt dann, wie lange schon — „noch -3 Tage Vorlauf"
  // wäre ein Satz, den niemand ernst nimmt.
  if (tage < 0) return { art: "luecke", ende: letztesEnde, tage: -tage };
  if (tage < VORLAUF_SCHWELLE_TAGE) return { art: "knapp", ende: letztesEnde, tage };
  return null;
}

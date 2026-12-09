/**
 * PROJ-111: Ein Gutschein senkt den Beitrag entweder dauerhaft oder nur für die
 * erste Abbuchung. Die Art steht am Gutschein, weil er das Werbemittel ist: Was
 * er verspricht, muss vor der Weitergabe feststehen und nicht erst beim
 * Bestätigen der Anfrage entschieden werden.
 */

export const rabattartWerte = ["permanent", "first_charge"] as const;
export type Rabattart = (typeof rabattartWerte)[number];

/**
 * Bestandscodes sind dauerhaft — so haben sie seit PROJ-15 immer gewirkt. Diese
 * Vorgabe steht auch in der Datenbank (`default 'permanent'`), damit beide
 * Seiten dieselbe Antwort geben.
 */
export const RABATTART_VORGABE: Rabattart = "permanent";

export function istRabattart(wert: unknown): wert is Rabattart {
  return typeof wert === "string" && (rabattartWerte as readonly string[]).includes(wert);
}

/** Aus einem Datenbankwert eine Art machen — Unbekanntes gilt als dauerhaft. */
export function zuRabattart(wert: unknown): Rabattart {
  return istRabattart(wert) ? wert : RABATTART_VORGABE;
}

const LABELS: Record<Rabattart, string> = {
  permanent: "Dauerrabatt",
  first_charge: "Nur erste Abbuchung",
};

export function rabattartLabel(art: Rabattart): string {
  return LABELS[art];
}

/**
 * Derselbe Cent-Spielraum wie in PROJ-102: Zwei Preise gelten als gleich, wenn
 * sie sich um weniger als einen halben Cent unterscheiden. Ohne das würde eine
 * Rundung aus der Rabattrechnung einen Merker erzeugen, der nichts umstellt.
 */
const CENT = 0.005;

export type IntroMerker = { introPreis: number; regulaerPreis: number };

/**
 * Der Merker am Abo: „dieser Preis gilt nur bis zur ersten Abbuchung, danach
 * der reguläre“. Er entsteht nur, wenn es wirklich etwas umzustellen gibt.
 *
 * Kein Merker, wenn
 * - der Gutschein dauerhaft gilt (oder keiner eingelöst wurde),
 * - der reguläre Preis unbekannt ist — dann gibt es kein Ziel,
 * - der eingetragene Preis dem regulären entspricht: Die Verwaltung hat den
 *   Vorschlag überschrieben, es ist nichts umzustellen (Edge Case im Spec),
 * - der eingetragene Preis über dem regulären liegt: Ein Merker würde den
 *   Beitrag später senken, und das hat niemand zugesagt.
 */
export function introMerker({
  art,
  preis,
  regulaerPreis,
}: {
  art: Rabattart | null;
  preis: number;
  regulaerPreis: number | null;
}): IntroMerker | null {
  if (art !== "first_charge") return null;
  if (regulaerPreis === null || !Number.isFinite(regulaerPreis)) return null;
  if (!Number.isFinite(preis)) return null;
  if (regulaerPreis - preis <= CENT) return null;
  return { introPreis: preis, regulaerPreis };
}

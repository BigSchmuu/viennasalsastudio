/**
 * Welche Schließungen stecken in diesem Zyklus? (PROJ-107 Stufe 3)
 *
 * Wer ein Zyklusende später ansetzt, tut es fast immer wegen einer
 * Schließwoche. Die stand bisher auf einer anderen Seite — die Zyklen-Liste
 * zeigte 42 Tage und verriet nicht, warum. Entschieden am 2026-12-11: als
 * Lesehilfe anzeigen, bearbeitet wird weiterhin in der Ferien-Verwaltung.
 *
 * Überschneidung, nicht Enthaltensein: Eine Schließung von Weihnachten bis
 * Dreikönig liegt in **zwei** Zyklen, und beide haben etwas damit zu tun.
 */

export type Schliessung = { name: string; von: string; bis: string };

export function schliessungenImZyklus(
  von: string,
  bis: string,
  schliessungen: Schliessung[]
): Schliessung[] {
  return schliessungen
    .filter((s) => s.von <= bis && s.bis >= von)
    .sort((a, b) => a.von.localeCompare(b.von));
}

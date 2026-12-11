/**
 * Kommt dieses Kündigungsfenster aus dem gemeinsamen Zyklus? (PROJ-107)
 *
 * `abo_kuendigungsfenster` antwortet auf vier Wegen, und die ersten zwei sind
 * fachlich derselbe Fall:
 *
 * | Weg | zyklusschluss | frist | wirksam_zum | frist_abgelaufen |
 * | --- | --- | --- | --- | --- |
 * | **Eingetragener Zyklus** | letzter abgedeckter Tag | = zyklusschluss | schluss + 1 | `false` |
 * | **Fortgerechnet** (Lücke) | 28 Tage weiter, gedeckelt | = zyklusschluss | schluss + 1 | `false` |
 * | **Kaltstart, rechtzeitig** | erster *nicht* abgedeckter Tag | Sonntag ≤ schluss | = zyklusschluss | `false` |
 * | **Kaltstart, zu spät** | wie oben | wie oben | nächste Fälligkeit danach | `true` |
 *
 * Die ersten beiden Zeilen sind nicht zu unterscheiden, und das ist Absicht.
 * Ein fortgerechneter Zyklus ist derselbe gemeinsame Rhythmus, nur noch nicht
 * eingetragen: dasselbe Datum für alle Kunden, und derselbe Satz im Profil —
 * keine Frist, wirksam zum Ende des laufenden Zeitraums. Entschieden vom
 * Betreiber am 2026-12-11 („es soll immer über den eingetragenen Zyklus
 * beantwortet werden“), umgesetzt in Migration 20261211170000.
 *
 * Der **Kaltstart** ist der einzige Weg, der etwas anderes bedeutet: die alte
 * Rechnung aus PROJ-96, am Beitrittstag des *einzelnen* Abos und mit Frist.
 * Zwei Kunden bekommen dort zwei verschiedene Daten — genau das, was dieses
 * Vorhaben abgeschafft hat. Er greift nur noch, wenn überhaupt kein Zyklus
 * eingetragen ist, der vor heute endet. In der Produktion ist er ab dem
 * 11.01.2027 unerreichbar (der erste echte Zyklus liegt dann für immer in der
 * Vergangenheit); in der Testdatenbank, die keine Zyklusreihe führt, ist er
 * der Normalfall.
 *
 * Der Unterschied muss beim Kunden ankommen: Am gemeinsamen Zyklus gibt es
 * **keine Frist** vor dem Ende, im Kaltstart gibt es sie. Zwei verschiedene
 * Sätze, und einer davon ist jeweils falsch.
 *
 * **Warum gerechnet und nicht gefragt.** Bis zum 2026-12-11 fragte die
 * Profilseite `billing_cycles` selbst. Das konnte nicht funktionieren: Auf
 * jener Tabelle liest nur die Verwaltung, und zwar mit Absicht — eine Leseregel
 * für Kunden wäre eine Auskunft über den Zahlungsrhythmus des Studios, die
 * niemand braucht (Migration 20261117140000). Die Abfrage kam leer zurück, ohne
 * Fehler, und die Seite fiel still auf den Fristsatz zurück. Genau dort stand
 * der Kommentar, eine Ableitung wäre „eine Behauptung über SQL, die beim
 * nächsten Umbau still falsch wird" — richtig gedacht, nur war die Alternative
 * von Anfang an wirkungslos.
 *
 * **Warum die Ableitung trägt.** Sie ist nicht geraten, sondern deckungsgleich:
 *
 * - Zyklusweg (eingetragen oder fortgerechnet): `wirksam_zum = schluss + 1`,
 *   also grösser, und `false`.
 * - Kaltstart, rechtzeitig: `wirksam_zum = zyklusschluss`, also **nicht** grösser.
 * - Kaltstart, zu spät: grösser, aber `frist_abgelaufen` ist `true`.
 *
 * Jeder Fall hat damit eine eigene Signatur, und zwar ohne Randfall: Dass
 * `frist = zyklusschluss` auch im Kaltstart vorkommt (wenn der Schluss auf einen
 * Sonntag fällt), fängt diese Prüfung ab — der naheliegende Vergleich
 * `frist === zyklusschluss` täte es nicht und läge an jedem siebten Datum
 * daneben.
 *
 * Seit dem 2026-12-11 trennt die Ableitung damit nicht mehr „eingetragen" von
 * „gerechnet", sondern den gemeinsamen Zyklus vom Kaltstart — und das ist
 * genau die Frage, an der der Satz im Profil hängt.
 */
export type Kuendigungsfenster = {
  zyklusschluss: string;
  frist: string;
  wirksam_zum: string;
  frist_abgelaufen: boolean;
};

export function amGemeinsamenZyklus(fenster: Kuendigungsfenster): boolean {
  return !fenster.frist_abgelaufen && fenster.wirksam_zum > fenster.zyklusschluss;
}

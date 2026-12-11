/**
 * Kommt dieses Kündigungsfenster aus einem eingetragenen Zyklus? (PROJ-107)
 *
 * `abo_kuendigungsfenster` antwortet auf zwei Wegen, und dieselben vier Felder
 * bedeuten auf beiden etwas anderes:
 *
 * | Weg | zyklusschluss | frist | wirksam_zum | frist_abgelaufen |
 * | --- | --- | --- | --- | --- |
 * | **Mit Zyklus** | letzter abgedeckter Tag | = zyklusschluss | schluss + 1 | `false` |
 * | **Ohne, rechtzeitig** | erster *nicht* abgedeckter Tag | Sonntag ≤ schluss | = zyklusschluss | `false` |
 * | **Ohne, zu spät** | wie oben | wie oben | nächste Fälligkeit danach | `true` |
 *
 * Der Unterschied muss beim Kunden ankommen: Mit Zyklus gibt es **keine
 * Frist** vor dem Zyklusende, ohne Zyklus gibt es sie. Zwei verschiedene Sätze,
 * und einer davon ist jeweils falsch.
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
 * - Mit Zyklus: `wirksam_zum = schluss + 1`, also grösser, und `false`.
 * - Ohne, rechtzeitig: `wirksam_zum = zyklusschluss`, also **nicht** grösser.
 * - Ohne, zu spät: grösser, aber `frist_abgelaufen` ist `true`.
 *
 * Jeder Weg hat damit eine eigene Signatur, und zwar ohne Randfall: Dass
 * `frist = zyklusschluss` auch ohne Zyklus vorkommt (wenn der Schluss auf einen
 * Sonntag fällt), fängt diese Prüfung ab — der naheliegende Vergleich
 * `frist === zyklusschluss` täte es nicht und läge an jedem siebten Datum
 * daneben.
 *
 * Trotzdem bleibt es eine Abhängigkeit von zwei SQL-Zweigen. Sie gehört
 * aufgelöst, indem die Funktion selbst sagt, welchen Weg sie ging — siehe die
 * offene Frage in features/PROJ-107-gemeinsame-zyklen.md.
 */
export type Kuendigungsfenster = {
  zyklusschluss: string;
  frist: string;
  wirksam_zum: string;
  frist_abgelaufen: boolean;
};

export function ausEingetragenemZyklus(fenster: Kuendigungsfenster): boolean {
  return !fenster.frist_abgelaufen && fenster.wirksam_zum > fenster.zyklusschluss;
}

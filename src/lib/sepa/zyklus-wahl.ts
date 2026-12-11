import type { Zyklus } from "@/lib/sepa/ausgelassen";

/**
 * Die Wahl „Beitrag ab dem laufenden oder ab dem nächsten Zyklus" (PROJ-107).
 *
 * Der Betreiber trifft sie beim Anlegen eines Abos. Hier steht nur die
 * Rechnung dahinter: In welchen Zyklus fällt der Einstiegstag, welcher kommt
 * danach, und liegt der Einstieg überhaupt mitten im Zyklus.
 *
 * Absichtlich eine reine Funktion und kein Datenbankzugriff: Dieselbe Frage
 * stellt der Bildschirm (um die Wahl anzubieten) und der Server (um sie
 * umzusetzen). Stünde sie zweimal, könnte der Dialog etwas anderes zusagen,
 * als danach eingetragen wird — genau der Fehler, der in PROJ-111 als BUG-1
 * teuer war.
 */
export type Beitragswahl = {
  /** Der Zyklus, in den der Einstiegstag fällt. */
  laufend: Zyklus;
  /** Der Zyklus danach — `null`, wenn noch keiner eingetragen ist. */
  naechster: Zyklus | null;
  /** Der Einstieg liegt nach dem ersten Tag seines Zyklus. */
  mittenDrin: boolean;
};

/**
 * `null` heißt: Für diesen Tag ist kein Zyklus eingetragen.
 *
 * Dann gibt es nichts zu wählen — es gilt die Vier-Wochen-Rechnung aus
 * PROJ-70, und der Beitrag hängt wie bisher am Einstiegstag. Der Aufrufer muss
 * das sagen und darf nicht raten.
 */
export function beitragswahl(zyklen: Zyklus[], einstieg: string): Beitragswahl | null {
  const laufend = zyklen.find((z) => z.von <= einstieg && einstieg <= z.bis);
  if (!laufend) return null;

  // Der früheste, der nach dem laufenden beginnt. Nicht „der nächste in der
  // Liste": Die Liste kann Lücken haben, und lückenlos ist in PROJ-107
  // ausdrücklich Vorbelegung und nicht Verbot.
  const spaeter = zyklen.filter((z) => z.von > laufend.bis);
  spaeter.sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : 0));

  return {
    laufend,
    naechster: spaeter[0] ?? null,
    mittenDrin: einstieg > laufend.von,
  };
}

/**
 * Der Tag, an dem der Beitrag hängt — das Ankerdatum des Abos.
 *
 * Bei „laufender Zyklus" ist es der Einstiegstag selbst: Das Abo zahlt den
 * vollen Beitrag für diesen Zyklus, und der Einstieg bleibt als Datum
 * erhalten. Bei „nächster Zyklus" ist es dessen erster Tag.
 */
export function ankerdatum(
  wahl: Beitragswahl,
  einstieg: string,
  ab: "laufend" | "naechster"
): string | null {
  if (ab === "laufend") return einstieg;
  return wahl.naechster?.von ?? null;
}

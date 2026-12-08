import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type ServiceClient = SupabaseClient<Database>;

export type NachziehErgebnis = { barzyklen: number };

/**
 * Das Barzahler-Archiv nachziehen (PROJ-109).
 *
 * Seit die Barzahler im gemeinsamen Zyklus laufen, wird nicht mehr von Hand
 * abgeschlossen — der Zyklus endet an seinem Datum. Die Abschrift der Liste
 * muss aber trotzdem entstehen, sonst fehlt dem Archiv ein Zeitraum und mit
 * ihm die Antwort auf „wer stand damals auf der Liste".
 *
 * Nachlaufend und nicht beim ersten Laden der Seite: **Die Anzeige rechnet, das
 * Archiv schreibt.** Fällt dieser Schritt aus, fehlt eine Archivzeile; die
 * Vermerke auf der Kursseite bleiben richtig, weil sie aus Zahltagen und
 * Zeiträumen gerechnet werden. Hinge es umgekehrt, zeigte ein ausgefallener
 * Lauf der Lehrkraft Unwahrheiten an.
 *
 * Die Funktion in der Datenbank ist idempotent und holt beliebig viele
 * versäumte Tage nach — ein Zyklus mit Abschrift wird übersprungen. Zweimal
 * laufen kostet also nichts, und wochenlang nicht laufen kostet nur Zeit.
 */
export async function zieheBarzyklenNach(service: ServiceClient): Promise<NachziehErgebnis> {
  const { data, error } = await service.rpc("barzyklen_nachziehen");

  if (error) {
    // Geworfen, nicht geschluckt: `fuehreSchrittAus` sammelt den Fehler, der
    // Lauf endet mit 500 und der Betreiber sieht in der Cron-Übersicht, dass
    // etwas fehlt. Ein stilles 0 sähe aus wie „es war nichts nachzuziehen".
    console.error("Barzahler-Zyklen nicht nachgezogen", error);
    throw new Error(`Barzahler-Zyklen nicht nachgezogen: ${error.message}`);
  }

  return { barzyklen: Number(data ?? 0) };
}

import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { Vorlauf } from "@/lib/zyklen/vorlauf";
// Nicht formatShortDate: Das lässt die Jahreszahl weg, und Zyklen laufen über
// den Jahreswechsel. Bei Zeiträumen, für die Geld fließt, steht das Jahr dabei.
import { formatDate } from "@/lib/formatting";

/**
 * Der Hinweis auf die eingetragenen Zyklen (PROJ-107 Stufe 3).
 *
 * Steht an zwei Stellen — im Dashboard, das der Betreiber täglich sieht, und
 * auf der Zyklen-Seite, wo die Abhilfe liegt. Ein Satz, eine Stelle: Zwei
 * Fassungen desselben Hinweises würden auseinanderlaufen, und bei Geld ist
 * das keine Kleinigkeit.
 *
 * `null` ergibt nichts. Eine Warnung, die immer steht, wird nicht gelesen.
 */
export function VorlaufHinweis({
  vorlauf,
  mitLink = false,
}: {
  vorlauf: Vorlauf | null;
  mitLink?: boolean;
}) {
  if (!vorlauf) return null;

  return (
    <Alert
      variant={vorlauf.art === "knapp" ? "default" : "destructive"}
      data-testid="zyklen-vorlauf-warnung"
      data-art={vorlauf.art}
    >
      <AlertDescription>
        {vorlauf.art === "keiner" && (
          <>
            Es ist kein Zahlungszyklus eingetragen. Solange das so ist, rechnet jede Abrechnung am
            einzelnen Abo: der Lastschriftlauf vier Wochen ab dem letzten Einzug, die Kündigung ab
            dem Beitrittstag. Ein gemeinsamer Zeitraum für alle entsteht erst mit dem ersten
            eingetragenen Zyklus.
          </>
        )}

        {vorlauf.art === "luecke" && (
          <>
            Der letzte eingetragene Zyklus endete am {formatDate(vorlauf.ende)} — vor{" "}
            {vorlauf.tage} {vorlauf.tage === 1 ? "Tag" : "Tagen"}. Für heute ist keiner eingetragen:
            Eine Kündigung rechnet dann vom letzten Zyklus in Vier-Wochen-Schritten weiter, und ein
            Lastschriftlauf fällt auf die alte Vier-Wochen-Regel zurück. Trage den nächsten Zyklus
            nach.
          </>
        )}

        {vorlauf.art === "knapp" && (
          <>
            Der letzte eingetragene Zyklus endet{" "}
            {vorlauf.tage === 0 ? (
              <>heute ({formatDate(vorlauf.ende)})</>
            ) : (
              <>
                am {formatDate(vorlauf.ende)} — das sind nur {vorlauf.tage}{" "}
                {vorlauf.tage === 1 ? "Tag" : "Tage"} Vorlauf
              </>
            )}
            . Trage den nächsten ein, bevor er beginnt: Für einen Fälligkeitstag ohne Zyklus gilt
            die alte Vier-Wochen-Regel.
          </>
        )}

        {mitLink && (
          <Link
            href="/admin/zyklen"
            className="mt-2 block font-medium underline"
            data-testid="zyklen-vorlauf-link"
          >
            Zyklen verwalten
          </Link>
        )}
      </AlertDescription>
    </Alert>
  );
}

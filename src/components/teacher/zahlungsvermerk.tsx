import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { vermerk, vermerkText, type Zahlungsstand } from "@/lib/barzahlungen/vermerk";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

/**
 * Der Zahlungsvermerk am Namen (PROJ-109).
 *
 * Die Farbgebung ist die eigentliche Entscheidung dieser Komponente, und sie
 * hat einen Grund: Der Betreiber hat sich gegen ein Massen-Nachtragen des
 * Stammsatzes entschieden — die Liste wächst von selbst. Solange das so ist,
 * hat die Mehrheit noch **keinen** Eintrag. Wäre „nichts erfasst" rot, wäre die
 * halbe Liste rot, und die echten Rückstände verschwänden darin.
 *
 * Also drei Stufen statt zwei:
 *
 * - **bezahlt** — unauffällig. Erledigtes braucht keine Aufmerksamkeit.
 * - **nichts erfasst** — gedämpft, ein milder Hinweis.
 * - **offen** — sichtbar, in Mango (der zweiten Markenfarbe).
 * - **zwei Zyklen** — als einziges in der Warnfarbe. Das ist der Fall, den der
 *   Betreiber sehen wollte, bevor daraus zwei Monate werden.
 */
export function Zahlungsvermerk({ stand }: { stand: Zahlungsstand }) {
  const v = vermerk(stand);

  // Der Rest aus dem vorigen Zyklus steht **daneben**, nie im Betrag
  // (Festlegung aus PROJ-98): Eine Zahl aus zwei Zyklen ist beim Kassieren
  // nicht mehr auseinanderzunehmen. Beim Zwei-Zyklen-Vermerk entfällt er, dort
  // sagt der Text schon, dass zwei Zyklen gemeint sind.
  const zeigeVorher = v.art !== "zwei-zyklen" && v.offenVorher > 0;

  return (
    // Ein div, kein span: Badge rendert selbst ein div, und ein Blockelement
    // in einem Textelement ist ungültiges Markup (tests/markup-verschachtelung).
    <div className="flex flex-wrap items-center gap-1">
      <Badge
        variant="outline"
        className={cn(
          "text-[10px] px-1.5 py-0 font-normal whitespace-nowrap",
          v.art === "bezahlt" && "text-muted-foreground",
          v.art === "nichts-erfasst" && "text-muted-foreground border-dashed",
          v.art === "offen" && "border-amber-400 bg-amber-50 text-amber-800",
          v.art === "zwei-zyklen" && "border-red-400 bg-red-50 font-medium text-red-700"
        )}
      >
        {vermerkText(v)}
      </Badge>
      {zeigeVorher && (
        <Badge
          variant="outline"
          className="text-[10px] px-1.5 py-0 font-normal whitespace-nowrap border-amber-400 text-amber-800"
          title="Offener Rest aus dem vorigen Zyklus — nicht im Betrag oben enthalten"
        >
          vorher: {EUR.format(v.offenVorher)}
        </Badge>
      )}
    </div>
  );
}

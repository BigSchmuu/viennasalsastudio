"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { from: string; to: string; isCustom: boolean };

/**
 * Der Zeitraumfilter (PROJ-17).
 *
 * Der Schlüssel ist die ganze Behebung von BUG-2: „Laufender Monat" und
 * „Anwenden" wechseln nur die Adresse, die Komponente bleibt dabei montiert —
 * und der einmal aus den Props gesetzte Entwurf blieb auf den alten Daten
 * stehen. Wer danach „Anwenden" drückte, sprang ungewollt in den Zeitraum
 * zurück, den er gerade verlassen hatte. Mit dem Schlüssel legt React die
 * Felder beim Zeitraumwechsel neu an, und sie zeigen, was die Seite zeigt.
 * (QA-Befund zu PROJ-110; der Fehler steckte seit PROJ-17 in allen fünf
 * Seiten mit diesem Filter.)
 */
export function PeriodFilter({ from, to, isCustom }: Props) {
  return <Felder key={`${from}|${to}`} from={from} to={to} isCustom={isCustom} />;
}

function Felder({ from, to, isCustom }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [error, setError] = useState<string | null>(null);

  function applyRange() {
    if (draftFrom > draftTo) {
      setError("Das Enddatum muss nach dem Startdatum liegen.");
      return;
    }
    setError(null);
    router.push(`${pathname}?from=${draftFrom}&to=${draftTo}`);
  }

  function resetToCurrentMonth() {
    setError(null);
    router.push(pathname);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="period-from" className="text-xs">
            Von
          </Label>
          <Input
            id="period-from"
            type="date"
            value={draftFrom}
            onChange={(e) => setDraftFrom(e.target.value)}
            className="w-40"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="period-to" className="text-xs">
            Bis
          </Label>
          <Input
            id="period-to"
            type="date"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
            className="w-40"
          />
        </div>
        <Button type="button" size="sm" onClick={applyRange}>
          Anwenden
        </Button>
        {isCustom && (
          <Button type="button" size="sm" variant="outline" onClick={resetToCurrentMonth}>
            Laufender Monat
          </Button>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { trageBarzahlerAus } from "@/lib/actions/teacher/barzahlung";
import { austragenFrage, austragenMeldung } from "@/lib/barzahlungen/austragen";
import type { Zahlungsstand } from "@/lib/barzahlungen/vermerk";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * „Hört auf" — ein Barzahler verlässt den Kurs (PROJ-109).
 *
 * Die ursprüngliche Beschwerde war, dass Barzahler in der Teilnehmerliste
 * stehen bleiben, wenn der neue Zyklus beginnt. Hier ist der Ausgang.
 *
 * **Zwei Klicks bis zur Rückfrage, und das ist Absicht.** Diese Seite wird am
 * Kursabend auf dem Telefon bedient, zwischen zwanzig Häkchen. Ein Knopf
 * direkt an der Zeile wäre eine Fehlberührung von einem beendeten Kursplatz und
 * einer verschickten Wartelisten-Zusage entfernt — und die lässt sich nicht
 * zurücknehmen. Das Menü dazwischen kostet eine Berührung und macht einen
 * Fehlgriff folgenlos.
 *
 * Der Wortlaut steht in `lib/barzahlungen/austragen.ts`, nicht hier: Sätze, von
 * denen eine Entscheidung abhängt, gehören an eine Stelle, die geprüft werden
 * kann.
 */
export function HoertAuf({
  courseId,
  kundeName,
  stand,
  onAusgetragen,
  onFehler,
}: {
  courseId: string;
  kundeName: string;
  /** Der Zahlungsstand dieses Menschen — daraus entsteht die Rückfrage. */
  stand: Zahlungsstand;
  /** Lief es durch: die Meldung, und die Zeile verlässt die Liste. */
  onAusgetragen: (meldung: string) => void;
  onFehler: (text: string) => void;
}) {
  const [offen, setOffen] = useState(false);
  const [laeuft, setLaeuft] = useState<"kurs" | "ganz" | null>(null);

  const frage = austragenFrage(kundeName, stand);

  async function austragen(ganz: boolean) {
    setLaeuft(ganz ? "ganz" : "kurs");
    try {
      const ergebnis = await trageBarzahlerAus(courseId, stand.aboId, ganz);
      if ("error" in ergebnis) {
        onFehler(ergebnis.error);
        return;
      }
      onAusgetragen(austragenMeldung(kundeName, ergebnis));
      setOffen(false);
    } finally {
      setLaeuft(null);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0"
            aria-label={`Weitere Aktionen für ${kundeName}`}
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => setOffen(true)}>Hört auf …</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={offen} onOpenChange={(next) => laeuft === null && setOffen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{frage.titel}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-left">
                <ul className="list-disc space-y-1 pl-5">
                  {frage.gemeinsam.map((satz) => (
                    <li key={satz}>{satz}</li>
                  ))}
                </ul>
                {frage.warnung && (
                  // Ein Hinweis, keine Sperre: Wer bezahlt hat, darf die
                  // restlichen Wochen kommen. Die Lehrkraft entscheidet.
                  <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
                    {frage.warnung}
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Je Weg seine Folgen, direkt über seiner Schaltfläche — sonst müsste
              die Lehrkraft raten, welcher Satz zu welchem Knopf gehört. */}
          <div className="space-y-3">
            {frage.optionen.map((option) => (
              <div key={option.wert} className="rounded-md border p-3">
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {option.folgen.map((satz) => (
                    <li key={satz}>{satz}</li>
                  ))}
                </ul>
                <Button
                  className="mt-3 w-full min-h-11"
                  variant={option.wert === "ganz" ? "destructive" : "default"}
                  disabled={laeuft !== null}
                  onClick={() => void austragen(option.wert === "ganz")}
                >
                  {laeuft === option.wert ? "Trägt aus …" : option.schaltflaeche}
                </Button>
              </div>
            ))}
          </div>

          <AlertDialogFooter>
            <Button variant="outline" disabled={laeuft !== null} onClick={() => setOffen(false)}>
              Abbrechen
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

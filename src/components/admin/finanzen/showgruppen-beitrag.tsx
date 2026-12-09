"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { showgruppenBeitragSpeichern } from "@/lib/actions/admin/finanzen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

/**
 * Der Beitrag der Showgruppe (PROJ-110).
 *
 * Der Betrag wird **beim Abhaken festgeschrieben**: Stünde die Höhe nur hier,
 * würde eine Beitragserhöhung rückwirkend jeden alten Zyklus verändern.
 *
 * Deshalb gibt es das Nachtragen als eigene Entscheidung und nicht als
 * Nebenwirkung des Speicherns: Haken aus der Zeit vor diesem Feature haben
 * keinen Betrag, und ob der heutige Beitrag für sie der richtige ist, weiß nur
 * der Betreiber.
 */
export function ShowgruppenBeitrag({
  beitrag,
  hakenOhneBetrag,
}: {
  beitrag: number | null;
  /** Gesetzte Haken ohne festgehaltenen Betrag; null = nicht lesbar. */
  hakenOhneBetrag: number | null;
}) {
  const [fehler, setFehler] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState(false);
  const [laeuft, starte] = useTransition();

  function speichern(formData: FormData) {
    setFehler(null);
    setGespeichert(false);
    starte(async () => {
      const ergebnis = await showgruppenBeitragSpeichern(formData);
      if ("error" in ergebnis) {
        setFehler(ergebnis.error);
        return;
      }
      setGespeichert(true);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg">Beitrag der Showgruppe</CardTitle>
        <CardDescription>
          Dieser Betrag wird festgehalten, sobald ein Haken gesetzt wird — eine spätere Erhöhung
          ändert keinen alten Zyklus. Im{" "}
          <Link href="/admin/finanzen" className="underline">
            Finanzüberblick
          </Link>{" "}
          zählen die Beiträge zur Barzahlung.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {fehler && (
          <Alert variant="destructive">
            <AlertDescription>{fehler}</AlertDescription>
          </Alert>
        )}
        {gespeichert && !fehler && (
          <Alert>
            <AlertDescription>Der Beitrag ist gespeichert.</AlertDescription>
          </Alert>
        )}

        {beitrag === null && (
          <Alert>
            <AlertDescription>
              Es ist noch kein Beitrag hinterlegt. Solange er fehlt, zählt <strong>kein</strong>{" "}
              Haken als Einnahme — im Finanzüberblick steht die Showgruppe dann bei null.
            </AlertDescription>
          </Alert>
        )}

        <form action={speichern} className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label htmlFor="showgruppe-beitrag">Beitrag je Zyklus (€)</Label>
              <Input
                id="showgruppe-beitrag"
                name="fee"
                type="number"
                step="0.01"
                min="0.01"
                defaultValue={beitrag ?? ""}
                required
              />
            </div>
            <Button type="submit" disabled={laeuft}>
              Speichern
            </Button>
          </div>

          {hakenOhneBetrag !== null && hakenOhneBetrag > 0 && (
            <label className="flex items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
              <input
                type="checkbox"
                name="nachtragen"
                className="mt-0.5 size-4 shrink-0"
                disabled={laeuft}
              />
              <span>
                Diesen Betrag bei{" "}
                {hakenOhneBetrag === 1 ? "einem Haken" : `${hakenOhneBetrag} Haken`} ohne
                festgehaltenen Betrag nachtragen.{" "}
                <span className="text-muted-foreground">
                  Die Haken aus der Zeit vor dieser Einstellung zählen sonst nicht mit — der
                  laufende Zyklus erscheint dann nur zur Hälfte.
                </span>
              </span>
            </label>
          )}
          {hakenOhneBetrag === 0 && beitrag !== null && (
            <p className="text-xs text-muted-foreground">
              Alle gesetzten Haken haben einen Betrag festgehalten. Der aktuelle Beitrag ist{" "}
              {EUR.format(beitrag)}.
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

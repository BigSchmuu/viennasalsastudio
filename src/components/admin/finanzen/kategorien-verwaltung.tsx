"use client";

import { useState, useTransition } from "react";
import {
  kategorieAnlegen,
  kategorieStilllegen,
  kategorieUmbenennen,
} from "@/lib/actions/admin/finanzen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type KategorieZeile = {
  id: string;
  name: string;
  /** 'miete' oder 'honorar' — die beiden gerechneten Kategorien. */
  role: string | null;
  active: boolean;
};

/**
 * Die Ausgabenkategorien (PROJ-110).
 *
 * Stilllegen statt Löschen: Eine benutzte Kategorie zu entfernen würde alten
 * Ausgaben ihre Zuordnung nehmen. Die Datenbank lässt das Löschen gar nicht zu
 * — es gibt keine DELETE-Richtlinie.
 *
 * „Miete" und „Honorar" lassen sich umbenennen, aber nicht stilllegen: In sie
 * fließen die gerechneten Kurskosten, und ohne sie fehlte in der
 * Aufschlüsselung der größte Teil der Ausgaben. Erkannt werden sie an ihrer
 * Rolle, nicht am Namen — ein Umbenennen in „Saalmiete" ändert nichts.
 */
export function KategorienVerwaltung({ kategorien }: { kategorien: KategorieZeile[] }) {
  const [fehler, setFehler] = useState<string | null>(null);
  const [umbenennen, setUmbenennen] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();

  function anlegen(formData: FormData) {
    setFehler(null);
    starte(async () => {
      const ergebnis = await kategorieAnlegen(formData);
      if ("error" in ergebnis) setFehler(ergebnis.error);
    });
  }

  function speichern(id: string, formData: FormData) {
    setFehler(null);
    starte(async () => {
      const ergebnis = await kategorieUmbenennen(id, formData);
      if ("error" in ergebnis) {
        setFehler(ergebnis.error);
        return;
      }
      setUmbenennen(null);
    });
  }

  function umschalten(id: string, aktiv: boolean) {
    setFehler(null);
    starte(async () => {
      const ergebnis = await kategorieStilllegen(id, aktiv);
      if ("error" in ergebnis) setFehler(ergebnis.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-lg">Kategorien</CardTitle>
        <CardDescription>
          Die Auswahl beim Eintragen. Eine Kategorie, die nicht mehr gebraucht wird, wird
          stillgelegt — gelöscht werden kann sie nicht, sonst verlören alte Ausgaben ihre
          Zuordnung. In den Zeiträumen von damals erscheint sie weiter.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {fehler && (
          <Alert variant="destructive">
            <AlertDescription>{fehler}</AlertDescription>
          </Alert>
        )}

        <ul className="divide-y rounded-md border">
          {kategorien.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              {umbenennen === k.id ? (
                <form
                  action={(formData) => speichern(k.id, formData)}
                  className="flex flex-1 flex-wrap items-center gap-2"
                >
                  <Input
                    name="name"
                    defaultValue={k.name}
                    aria-label={`Neuer Name für ${k.name}`}
                    className="max-w-xs"
                    required
                  />
                  <Button type="submit" size="sm" className="min-h-11" disabled={laeuft}>
                    Speichern
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    onClick={() => setUmbenennen(null)}
                    disabled={laeuft}
                  >
                    Abbrechen
                  </Button>
                </form>
              ) : (
                <>
                  {/* Zwei divs, keine spans: Badge rendert selbst ein div, und
                      ein Blockelement in einem Textelement ist ungueltiges
                      Markup (tests/markup-verschachtelung). */}
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={k.active ? "font-medium" : "font-medium text-muted-foreground"}>
                      {k.name}
                    </span>
                    {k.role && <Badge variant="secondary">gerechnet</Badge>}
                    {!k.active && <Badge variant="outline">stillgelegt</Badge>}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-11"
                      onClick={() => {
                        setFehler(null);
                        setUmbenennen(k.id);
                      }}
                    >
                      Umbenennen
                    </Button>
                    {k.role === null && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-11"
                        onClick={() => umschalten(k.id, !k.active)}
                        disabled={laeuft}
                      >
                        {k.active ? "Stilllegen" : "Wieder aufnehmen"}
                      </Button>
                    )}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>

        <form action={anlegen} className="flex flex-wrap items-end gap-2">
          <div className="min-w-[14rem] flex-1">
            <Label htmlFor="kategorie-name">Neue Kategorie</Label>
            <Input id="kategorie-name" name="name" placeholder="z. B. Musik" required />
          </div>
          <Button type="submit" disabled={laeuft}>
            Anlegen
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

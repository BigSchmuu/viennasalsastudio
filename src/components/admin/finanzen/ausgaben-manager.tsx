"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ausgabeAnlegen,
  ausgabeSpeichern,
  ausgabeLoeschen,
} from "@/lib/actions/admin/finanzen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatDate } from "@/lib/formatting";
import type { Ausgabenart } from "@/lib/finanzen/ausgaben";
import { KategorienVerwaltung, type KategorieZeile } from "./kategorien-verwaltung";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

const AUSWAHL_KLASSE =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export type AusgabeZeile = {
  id: string;
  kategorieId: string;
  kategorieName: string;
  betrag: number;
  art: Ausgabenart;
  faelligAm: string | null;
  gueltigAb: string | null;
  gueltigBis: string | null;
  faelligTag: number | null;
  notiz: string | null;
};

/**
 * Ausgaben pflegen (PROJ-110).
 *
 * Einmalige und monatliche Posten stehen in **einer** Liste: Es ist dieselbe
 * Sache in zwei Fälligkeitsformen. Zwei Listen hießen zwei Formulare und zwei
 * Stellen, an denen etwas fehlen kann.
 *
 * Ein monatlicher Posten ist eine Regel mit Gültigkeit, keine Reihe von
 * Zeilen. Nichts entsteht von selbst, und kein Monat kann vergessen werden —
 * gerechnet wird er beim Ansehen.
 */
export function AusgabenManager({
  posten,
  kategorien,
  heute,
}: {
  posten: AusgabeZeile[];
  kategorien: KategorieZeile[];
  heute: string;
}) {
  const [offen, setOffen] = useState<AusgabeZeile | "neu" | null>(null);
  const [art, setArt] = useState<Ausgabenart>("einmalig");
  const [zuEntfernen, setZuEntfernen] = useState<AusgabeZeile | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();

  const bearbeitet = offen === "neu" ? null : offen;
  // Stillgelegte Kategorien verschwinden aus der Auswahl, bleiben aber an den
  // alten Ausgaben — und damit auch im Formular, das eine davon bearbeitet.
  const auswahl = kategorien.filter(
    (k) => k.active || k.id === bearbeitet?.kategorieId
  );

  function oeffnen(zeile: AusgabeZeile | "neu") {
    setFehler(null);
    setArt(zeile === "neu" ? "einmalig" : zeile.art);
    setOffen(zeile);
  }

  function speichern(formData: FormData) {
    setFehler(null);
    starte(async () => {
      const ergebnis = bearbeitet
        ? await ausgabeSpeichern(bearbeitet.id, formData)
        : await ausgabeAnlegen(formData);
      if ("error" in ergebnis) {
        setFehler(ergebnis.error);
        return;
      }
      setOffen(null);
    });
  }

  function entfernen(zeile: AusgabeZeile) {
    setFehler(null);
    starte(async () => {
      const ergebnis = await ausgabeLoeschen(zeile.id);
      setZuEntfernen(null);
      if ("error" in ergebnis) setFehler(ergebnis.error);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl font-bold">Ausgaben</h2>
        <p className="text-sm text-muted-foreground">
          Einzelposten neben den Kurskosten. Miete und Honorar der Kurse werden nicht hier
          eingetragen, sondern aus den Terminen gerechnet —{" "}
          <Link href="/admin/finanzen/kurskosten" className="underline">
            Kurskosten
          </Link>
          . Was in einem Zeitraum zusammenkommt, zeigt der{" "}
          <Link href="/admin/finanzen" className="underline">
            Finanzüberblick
          </Link>
          .
        </p>
      </div>

      {fehler && (
        <Alert variant="destructive">
          <AlertDescription>{fehler}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end">
        <Button onClick={() => oeffnen("neu")} disabled={kategorien.length === 0}>
          Ausgabe eintragen
        </Button>
      </div>

      {posten.length === 0 ? (
        <p className="rounded-card border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          Noch keine Ausgabe eingetragen. Was regelmäßig anfällt — Büromiete, Versicherung,
          Werbung — trägst du einmal als monatlichen Posten ein; eine einzelne Anschaffung als
          einmalige Ausgabe.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kategorie</TableHead>
              <TableHead className="text-right">Betrag</TableHead>
              <TableHead>Fälligkeit</TableHead>
              <TableHead>Notiz</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {posten.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.kategorieName}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {EUR.format(p.betrag)}
                  {p.art === "monatlich" && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      je Monat
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-sm">
                  {p.art === "monatlich" ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">monatlich</Badge>
                      <span className="tabular-nums">
                        am {p.faelligTag}., ab {p.gueltigAb ? formatDate(p.gueltigAb) : "—"}
                        {p.gueltigBis ? ` bis ${formatDate(p.gueltigBis)}` : ""}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline">einmalig</Badge>
                      <span className="tabular-nums">
                        {p.faelligAm ? formatDate(p.faelligAm) : "—"}
                      </span>
                    </div>
                  )}
                </TableCell>
                <TableCell className="max-w-[16rem] text-sm text-muted-foreground">
                  {p.notiz ?? "—"}
                </TableCell>
                <TableCell className="space-x-1 text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    onClick={() => oeffnen(p)}
                  >
                    Bearbeiten
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    onClick={() => {
                      setFehler(null);
                      setZuEntfernen(p);
                    }}
                  >
                    Entfernen
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <KategorienVerwaltung kategorien={kategorien} />

      <Dialog open={offen !== null} onOpenChange={(o) => !o && setOffen(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{bearbeitet ? "Ausgabe bearbeiten" : "Ausgabe eintragen"}</DialogTitle>
            <DialogDescription>
              Ein einmaliger Posten zählt an seinem Datum. Ein monatlicher zählt in jedem Monat
              seiner Gültigkeit — einmal eingetragen, nie vergessen.
            </DialogDescription>
          </DialogHeader>

          <form action={speichern} className="space-y-4">
            {/* Der Wert eines Formularfelds steht nur im DOM, wenn das Feld
                wirklich da ist: Die Art steuert die sichtbaren Felder und muss
                deshalb selbst als Feld mitgehen. */}
            <input type="hidden" name="kind" value={art} />

            <div>
              <Label htmlFor="ausgabe-kategorie">Kategorie</Label>
              <select
                id="ausgabe-kategorie"
                name="category_id"
                defaultValue={bearbeitet?.kategorieId ?? ""}
                className={AUSWAHL_KLASSE}
                required
              >
                <option value="" disabled>
                  Bitte wählen
                </option>
                {auswahl.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                    {k.active ? "" : " (stillgelegt)"}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ausgabe-betrag">Betrag (€)</Label>
                <Input
                  id="ausgabe-betrag"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  defaultValue={bearbeitet?.betrag ?? ""}
                  required
                />
              </div>
              <div>
                <Label htmlFor="ausgabe-art">Fälligkeit</Label>
                <select
                  id="ausgabe-art"
                  value={art}
                  onChange={(e) => setArt(e.target.value as Ausgabenart)}
                  className={AUSWAHL_KLASSE}
                >
                  <option value="einmalig">einmalig</option>
                  <option value="monatlich">monatlich</option>
                </select>
              </div>
            </div>

            {art === "einmalig" ? (
              <div>
                <Label htmlFor="ausgabe-datum">Datum</Label>
                <Input
                  id="ausgabe-datum"
                  name="due_on"
                  type="date"
                  defaultValue={bearbeitet?.faelligAm ?? heute}
                  required
                />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label htmlFor="ausgabe-ab">gültig ab</Label>
                  <Input
                    id="ausgabe-ab"
                    name="valid_from"
                    type="date"
                    defaultValue={bearbeitet?.gueltigAb ?? heute}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="ausgabe-bis">gültig bis (optional)</Label>
                  <Input
                    id="ausgabe-bis"
                    name="valid_to"
                    type="date"
                    defaultValue={bearbeitet?.gueltigBis ?? ""}
                  />
                </div>
                <div>
                  <Label htmlFor="ausgabe-tag">Fälligkeitstag</Label>
                  <Input
                    id="ausgabe-tag"
                    name="due_day"
                    type="number"
                    min="1"
                    max="28"
                    defaultValue={bearbeitet?.faelligTag ?? 1}
                    required
                  />
                  <p className="mt-1 text-xs text-muted-foreground">1 bis 28</p>
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="ausgabe-notiz">Notiz (optional)</Label>
              <Input
                id="ausgabe-notiz"
                name="note"
                defaultValue={bearbeitet?.notiz ?? ""}
                placeholder="z. B. Saalmiete Büro"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOffen(null)} disabled={laeuft}>
                Abbrechen
              </Button>
              <Button type="submit" disabled={laeuft}>
                Speichern
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={zuEntfernen !== null} onOpenChange={(o) => !o && setZuEntfernen(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ausgabe entfernen?</AlertDialogTitle>
            <AlertDialogDescription>
              {zuEntfernen?.art === "monatlich"
                ? "Der Posten verschwindet aus allen Zeiträumen — auch aus den vergangenen. Soll er nur ab jetzt nicht mehr zählen, setze stattdessen ein „gültig bis“."
                : "Der Posten verschwindet aus dem Zeitraum, in dem er gezählt hat."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={laeuft}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => zuEntfernen && entfernen(zuEntfernen)}
              disabled={laeuft}
            >
              Entfernen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

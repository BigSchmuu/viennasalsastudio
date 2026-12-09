"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { kurskostenSpeichern, kurskostenLoeschen } from "@/lib/actions/admin/finanzen";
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
import { formatDate } from "@/lib/formatting";
import { Kurshinweis, kursangabenText } from "@/components/admin/kurshinweis";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

export type SatzZeile = {
  id: string;
  gueltigAb: string;
  gueltigBis: string | null;
  miete: number;
  honorar: number;
};

export type KurszeileKosten = {
  kursId: string;
  name: string;
  /** Kursbeginn — der Vorschlag fuer das erste „gueltig ab". */
  laeuftVon: string | null;
  beendet: boolean;
  /** PROJ-112: die Unterscheidungsangaben — `null`, wo nichts bekannt ist. */
  wochentag: number | null;
  beginn: string | null;
  raum: string | null;
  /**
   * Der Kurs ist gelöscht; von ihm ist nur der Name an der Kostenzeile
   * geblieben (PROJ-110, BUG-3).
   */
  geloescht?: boolean;
  /** Absteigend nach „gültig ab“. */
  saetze: SatzZeile[];
  /** Der Satz, der heute gilt — null, wenn keiner hinterlegt ist. */
  aktuell: SatzZeile | null;
};

/**
 * Miete und Honorar je Kurs pflegen (PROJ-110).
 *
 * Beide Beträge gelten **je Termin**, nicht je Woche und nicht je Monat — der
 * Saal ist stundenweise gemietet. Ein Kurs mit zwei Terminen in der Woche
 * kostet deshalb doppelt, und das muss beim Eintragen klar sein.
 *
 * Eine Änderung überschreibt nichts: Sie legt einen neuen Satz an und beendet
 * den vorigen am Tag davor. Deshalb bleibt ein vergangener Monat richtig, auch
 * wenn das Honorar heute ein anderes ist.
 *
 * Wird ein Kurs gelöscht, bleiben seine Sätze stehen und halten den Kursnamen
 * fest (QA-Befund BUG-3). Sie stehen unten in der Liste als Aufzeichnung —
 * gerechnet werden sie nicht mehr, denn die Termine sind mit dem Kurs
 * verschwunden. Diese Zeile sagt das, statt es zu verschweigen.
 */
export function KurskostenManager({
  kurse,
  heute,
}: {
  kurse: KurszeileKosten[];
  heute: string;
}) {
  const [offen, setOffen] = useState<KurszeileKosten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();

  const ohneSatz = kurse.filter((k) => k.aktuell === null && !k.beendet && !k.geloescht).length;
  const geloeschte = kurse.filter((k) => k.geloescht).length;

  function speichern(formData: FormData) {
    setFehler(null);
    starte(async () => {
      const ergebnis = await kurskostenSpeichern(formData);
      if ("error" in ergebnis) {
        setFehler(ergebnis.error);
        return;
      }
      setOffen(null);
    });
  }

  function entfernen(satzId: string) {
    setFehler(null);
    starte(async () => {
      const ergebnis = await kurskostenLoeschen(satzId);
      if ("error" in ergebnis) setFehler(ergebnis.error);
    });
  }

  // Der gerade geöffnete Kurs, frisch aus der Liste: Nach dem Speichern kommen
  // die neuen Sätze als Eigenschaft herein, und der Dialog soll sie zeigen und
  // nicht den Stand von vorhin.
  //
  // Ist die Zeile ganz verschwunden, schließt der Dialog. Das passiert bei
  // einem gelöschten Kurs, dessen letzte Aufzeichnung gerade entfernt wurde —
  // ein Dialog mit einem Satz, den es nicht mehr gibt, wäre eine Behauptung.
  const dialogKurs = offen ? (kurse.find((k) => k.kursId === offen.kursId) ?? null) : null;
  // PROJ-112: Auch im Dialog muss stehen, welcher Kurs gemeint ist.
  const dialogAngaben = dialogKurs ? kursangabenText(dialogKurs) : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl font-bold">Kurskosten</h2>
        <p className="text-sm text-muted-foreground">
          Miete und Honorar <strong>je Termin</strong>. Wie viele Termine ein Kurs in einem
          Zeitraum hatte, rechnet der{" "}
          <Link href="/admin/finanzen" className="underline">
            Finanzüberblick
          </Link>{" "}
          selbst aus — Ferien, Ausfalltage und das Kursende zählen sich dabei von allein heraus.
        </p>
      </div>

      {fehler && (
        <Alert variant="destructive">
          <AlertDescription>{fehler}</AlertDescription>
        </Alert>
      )}

      {ohneSatz > 0 && (
        <Alert>
          <AlertDescription>
            {ohneSatz === 1
              ? "Für einen laufenden Kurs sind noch keine Kosten hinterlegt. Er steht oben in der Liste."
              : `Für ${ohneSatz} laufende Kurse sind noch keine Kosten hinterlegt. Sie stehen oben in der Liste.`}{" "}
            Solange sie fehlen, zeigt der Überblick diese Kurse als „keine Kosten hinterlegt“ —
            und nicht als Kurs, der nichts kostet.
          </AlertDescription>
        </Alert>
      )}

      {geloeschte > 0 && (
        <Alert>
          <AlertDescription>
            {geloeschte === 1
              ? "Zu einem gelöschten Kurs liegen noch Kostensätze."
              : `Zu ${geloeschte} gelöschten Kursen liegen noch Kostensätze.`}{" "}
            Sie stehen unten in der Liste und bleiben als Aufzeichnung. In die Summen des
            Überblicks gehen sie nicht mehr ein: Die Termine sind mit dem Kurs verschwunden,
            und ohne Termine gibt es keine Kosten je Termin. Soll der Betrag weiter in der
            Summe stehen, trage ihn als{" "}
            <Link href="/admin/finanzen/ausgaben" className="underline">
              Ausgabe
            </Link>{" "}
            ein.
          </AlertDescription>
        </Alert>
      )}

      {kurse.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Es gibt noch keine Kurse. Lege zuerst einen Kurs an.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kurs</TableHead>
              <TableHead className="text-right">Miete je Termin</TableHead>
              <TableHead className="text-right">Honorar je Termin</TableHead>
              <TableHead>gültig ab</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {kurse.map((kurs) => (
              <TableRow key={kurs.kursId}>
                <TableCell className="font-medium">
                  <div className="flex flex-wrap items-start gap-2">
                    {/* Ohne Kurs kein Link: Es gibt kein Ziel mehr (PROJ-112). */}
                    <Kurshinweis
                      kursId={kurs.geloescht ? null : kurs.kursId}
                      name={kurs.name}
                      wochentag={kurs.wochentag}
                      beginn={kurs.beginn}
                      raum={kurs.raum}
                    />
                    {kurs.beendet && (
                      <Badge variant="outline" className="mt-1">
                        beendet
                      </Badge>
                    )}
                    {kurs.geloescht && (
                      <Badge variant="outline" className="mt-1">
                        Kurs gelöscht
                      </Badge>
                    )}
                  </div>
                </TableCell>
                {kurs.aktuell ? (
                  <>
                    <TableCell className="text-right tabular-nums">
                      {EUR.format(kurs.aktuell.miete)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {EUR.format(kurs.aktuell.honorar)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatDate(kurs.aktuell.gueltigAb)}
                      {kurs.saetze.length > 1 && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          ({kurs.saetze.length} Sätze)
                        </span>
                      )}
                    </TableCell>
                  </>
                ) : (
                  <TableCell colSpan={3} className="text-sm text-muted-foreground">
                    keine Kosten hinterlegt
                  </TableCell>
                )}
                <TableCell className="text-right">
                  {/* min-h-11 = 44 px, die Projektnorm für Tippflächen. */}
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    onClick={() => {
                      setFehler(null);
                      setOffen(kurs);
                    }}
                  >
                    {kurs.geloescht ? "Sätze ansehen" : kurs.aktuell ? "Ändern" : "Eintragen"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogKurs !== null} onOpenChange={(o) => !o && setOffen(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Kosten für {dialogKurs?.name}</DialogTitle>
            {dialogAngaben && (
              <p className="text-xs text-muted-foreground">{dialogAngaben}</p>
            )}
            <DialogDescription>
              {dialogKurs?.geloescht
                ? "Diesen Kurs gibt es nicht mehr. Die Sätze bleiben als Aufzeichnung dessen, was vereinbart war — in die Summen des Überblicks gehen sie nicht mehr ein."
                : "Beide Beträge gelten je Termin. Ein neuer Satz beendet den vorigen am Tag davor — die Zeiträume davor bleiben, wie sie gerechnet wurden."}
            </DialogDescription>
          </DialogHeader>

          {dialogKurs && !dialogKurs.geloescht && (
            <form action={speichern} className="space-y-4">
              <input type="hidden" name="course_id" value={dialogKurs.kursId} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="kosten-miete">Miete je Termin (€)</Label>
                  <Input
                    id="kosten-miete"
                    name="rent"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={dialogKurs.aktuell?.miete ?? ""}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="kosten-honorar">Honorar je Termin (€)</Label>
                  <Input
                    id="kosten-honorar"
                    name="fee"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={dialogKurs.aktuell?.honorar ?? ""}
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="kosten-ab">gültig ab</Label>
                <Input
                  id="kosten-ab"
                  name="valid_from"
                  type="date"
                  /* Ein Vorschlag, der stimmen muss: Beim ersten Satz ist es
                     der Kursbeginn — die Kosten fielen ab der ersten Stunde
                     an, nicht ab heute. Bei einer Aenderung ist es heute. */
                  defaultValue={dialogKurs.aktuell ? heute : (dialogKurs.laeuftVon ?? heute)}
                  required
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Für einen Satz, der schon länger gilt, trage das Datum ein, ab dem er galt.
                  Sonst zeigt der Überblick für die Zeit davor „keine Kosten hinterlegt“.
                </p>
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
          )}

          {dialogKurs && dialogKurs.saetze.length > 0 && (
            <div className="border-t pt-4">
              <p className="mb-2 text-sm font-medium">Hinterlegte Sätze</p>
              <ul className="space-y-2 text-sm">
                {dialogKurs.saetze.map((satz) => (
                  <li key={satz.id} className="flex items-center justify-between gap-3">
                    <span className="tabular-nums">
                      {formatDate(satz.gueltigAb)} –{" "}
                      {satz.gueltigBis ? formatDate(satz.gueltigBis) : "offen"}:{" "}
                      {EUR.format(satz.miete)} Miete, {EUR.format(satz.honorar)} Honorar
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="min-h-11 shrink-0"
                      onClick={() => entfernen(satz.id)}
                      disabled={laeuft}
                    >
                      Entfernen
                    </Button>
                  </li>
                ))}
              </ul>
              {dialogKurs.geloescht && (
                <div className="mt-3 flex justify-end">
                  <Button type="button" variant="ghost" onClick={() => setOffen(null)}>
                    Schließen
                  </Button>
                </div>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                {dialogKurs.geloescht
                  ? "Entfernen löscht die Aufzeichnung endgültig. An den Summen ändert das nichts — dort stand sie schon nicht mehr."
                  : "Einen Satz zu entfernen ändert die Vergangenheit: Die Termine in seinem Zeitraum gelten danach als „keine Kosten hinterlegt“."}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

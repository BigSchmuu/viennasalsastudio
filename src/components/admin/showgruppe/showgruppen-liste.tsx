"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { MoreHorizontal } from "lucide-react";
import { showGroupDancerSchema, type ShowGroupDancerInput } from "@/lib/validations/admin";
import {
  taenzerAnlegen,
  taenzerSpeichern,
  austrittSetzen,
  taenzerLoeschen,
  beitragUmschalten,
} from "@/lib/actions/admin/showgruppe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

export type ZyklusSpalte = {
  id: string;
  startsOn: string;
  endsOn: string;
  /** Der Zyklus, in dem heute liegt — die Spalte, die zählt. */
  laufend: boolean;
};

export type TaenzerZeile = {
  id: string;
  name: string;
  note: string | null;
  joinedOn: string | null;
  /** Gesetzt heißt ausgetreten. Die Zeile bleibt, die Haken bleiben. */
  leftOn: string | null;
  bezahlteZyklen: string[];
};

function kurz(iso: string): string {
  const [jahr, monat, tag] = iso.split("-");
  return `${tag}.${monat}.${jahr}`;
}

function schluessel(taenzerId: string, zyklusId: string): string {
  return `${taenzerId}:${zyklusId}`;
}

export function ShowgruppenListe({
  zeilen,
  spalten,
}: {
  zeilen: TaenzerZeile[];
  spalten: ZyklusSpalte[];
}) {
  const [bearbeiten, setBearbeiten] = useState<TaenzerZeile | null | "neu">(null);
  const [loeschZiel, setLoeschZiel] = useState<TaenzerZeile | null>(null);
  const [loeschFehler, setLoeschFehler] = useState<string | null>(null);
  const [laeuft, startUebergang] = useTransition();

  // Die Wahrheit kommt aus den Daten des Servers, nicht aus einem eigenen
  // Zustand: `useOptimistic` zeigt den Haken sofort, fällt aber auf die
  // Serverantwort zurück, sobald sie da ist. Ein `useState(prop)` wäre hier
  // die bekannte Falle — nach `revalidatePath` bliebe er auf dem alten Wert
  // stehen.
  const ausDaten = new Set<string>();
  for (const zeile of zeilen) {
    for (const zyklusId of zeile.bezahlteZyklen) {
      ausDaten.add(schluessel(zeile.id, zyklusId));
    }
  }
  const [haken, hakenVormerken] = useOptimistic(
    ausDaten,
    (aktuell: Set<string>, aenderung: { key: string; bezahlt: boolean }) => {
      const kopie = new Set(aktuell);
      if (aenderung.bezahlt) {
        kopie.add(aenderung.key);
      } else {
        kopie.delete(aenderung.key);
      }
      return kopie;
    },
  );

  const aktive = zeilen.filter((z) => z.leftOn === null);
  const ehemalige = zeilen.filter((z) => z.leftOn !== null);

  function umschalten(zeile: TaenzerZeile, spalte: ZyklusSpalte, bezahlt: boolean) {
    startUebergang(async () => {
      hakenVormerken({ key: schluessel(zeile.id, spalte.id), bezahlt });
      const ergebnis = await beitragUmschalten(zeile.id, spalte.id, bezahlt);
      if ("error" in ergebnis) {
        toast.error(ergebnis.error);
      }
    });
  }

  function austragen(zeile: TaenzerZeile, ausgetreten: boolean) {
    startUebergang(async () => {
      const ergebnis = await austrittSetzen(zeile.id, ausgetreten);
      if ("error" in ergebnis) {
        toast.error(ergebnis.error);
        return;
      }
      toast.success(
        ausgetreten
          ? `${zeile.name} ist als ausgetreten eingetragen.`
          : `${zeile.name} ist zurück in der Gruppe.`,
      );
    });
  }

  async function loeschen() {
    if (!loeschZiel) return;
    const ergebnis = await taenzerLoeschen(loeschZiel.id);
    if ("error" in ergebnis) {
      setLoeschFehler(ergebnis.error);
      return;
    }
    setLoeschZiel(null);
    setLoeschFehler(null);
  }

  function zeileZeichnen(zeile: TaenzerZeile, ehemalig: boolean) {
    return (
      <TableRow key={zeile.id} className={ehemalig ? "text-muted-foreground" : undefined}>
        <TableCell className="font-medium">
          <span>{zeile.name}</span>
          {zeile.note && (
            <span className="block text-xs font-normal text-muted-foreground">{zeile.note}</span>
          )}
          {ehemalig && zeile.leftOn && (
            <span className="block text-xs font-normal text-muted-foreground">
              ausgetreten am {kurz(zeile.leftOn)}
            </span>
          )}
        </TableCell>

        {spalten.map((spalte) => {
          const gesetzt = haken.has(schluessel(zeile.id, spalte.id));
          return (
            <TableCell key={spalte.id} className="text-center">
              <Checkbox
                checked={gesetzt}
                onCheckedChange={(wert) => umschalten(zeile, spalte, wert === true)}
                aria-label={`${zeile.name}, Zyklus ab ${kurz(spalte.startsOn)}`}
              />
            </TableCell>
          );
        })}

        <TableCell className="text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Aktionen für ${zeile.name}`}>
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setBearbeiten(zeile)}>Bearbeiten</DropdownMenuItem>
              {ehemalig ? (
                <DropdownMenuItem onSelect={() => austragen(zeile, false)}>
                  Zurück in die Gruppe
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => austragen(zeile, true)}>
                  Als ausgetreten eintragen
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="text-destructive"
                onSelect={() => {
                  setLoeschFehler(null);
                  setLoeschZiel(zeile);
                }}
              >
                Löschen
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-semibold">Showgruppe</h2>
          <p className="text-sm text-muted-foreground">
            Namen eintragen, Beitrag je Zahlungszyklus abhaken. Diese Liste rechnet nichts und
            bucht nichts ab — sie merkt sich, was du abgehakt hast.
          </p>
        </div>
        <Button onClick={() => setBearbeiten("neu")}>Neuer Tänzer</Button>
      </div>

      {/*
        Der Haken erscheint sofort, geschrieben ist er erst eine Anfrage
        später. Ohne diesen Satz sieht gespeichert aus, was noch unterwegs
        ist — und wer in diesem Moment die Seite schließt, verliert den
        Haken, ohne es zu merken. Beim Bauen ist genau das passiert: Eine
        Prüfung hat nach dem Klick sofort neu geladen und damit die laufende
        Schreibanfrage abgebrochen.
      */}
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
        {laeuft ? "Wird gespeichert …" : ""}
      </p>

      {spalten.length === 0 && (
        <Alert>
          <AlertDescription>
            Es gibt noch keinen Zahlungszyklus — und damit keine Spalte zum Abhaken. Namen kannst
            du schon eintragen.{" "}
            <Link href="/admin/zyklen" className="underline">
              Zahlungszyklus anlegen
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {zeilen.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Noch niemand auf der Liste. Trage den ersten Tänzer ein.
        </p>
      ) : (
        <div className="space-y-8">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-40">Tänzer</TableHead>
                  {spalten.map((spalte) => (
                    <TableHead key={spalte.id} className="text-center whitespace-nowrap">
                      <span className={spalte.laufend ? "font-semibold text-foreground" : undefined}>
                        {kurz(spalte.startsOn)}
                      </span>
                      <span className="block text-xs font-normal text-muted-foreground">
                        bis {kurz(spalte.endsOn)}
                      </span>
                      {spalte.laufend && (
                        <Badge variant="secondary" className="mt-1 font-normal">
                          laufend
                        </Badge>
                      )}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {aktive.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={spalten.length + 2} className="text-center text-sm text-muted-foreground">
                      Niemand in der laufenden Gruppe — alle Einträge stehen unter „Ausgetreten“.
                    </TableCell>
                  </TableRow>
                ) : (
                  aktive.map((zeile) => zeileZeichnen(zeile, false))
                )}

                {aktive.length > 0 && spalten.length > 0 && (
                  <TableRow className="border-t-2">
                    <TableCell className="text-xs text-muted-foreground">
                      bezahlt von {aktive.length}
                    </TableCell>
                    {spalten.map((spalte) => {
                      const anzahl = aktive.filter((z) => haken.has(schluessel(z.id, spalte.id))).length;
                      const vollstaendig = anzahl === aktive.length;
                      return (
                        <TableCell
                          key={spalte.id}
                          className={`text-center text-xs tabular-nums ${
                            vollstaendig ? "text-muted-foreground" : "font-medium"
                          }`}
                        >
                          {anzahl} von {aktive.length}
                        </TableCell>
                      );
                    })}
                    <TableCell />
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {ehemalige.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Ausgetreten</h3>
              <p className="text-sm text-muted-foreground">
                Nicht mehr in der Gruppe. Die Zeilen bleiben, damit die bezahlten Beiträge
                nachweisbar sind.
              </p>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-40">Tänzer</TableHead>
                      {spalten.map((spalte) => (
                        <TableHead key={spalte.id} className="text-center whitespace-nowrap">
                          {kurz(spalte.startsOn)}
                        </TableHead>
                      ))}
                      <TableHead className="text-right">Aktionen</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>{ehemalige.map((zeile) => zeileZeichnen(zeile, true))}</TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>
      )}

      <TaenzerDialog
        ziel={bearbeiten}
        schliessen={() => setBearbeiten(null)}
      />

      <AlertDialog
        open={loeschZiel !== null}
        onOpenChange={(offen) => {
          if (!offen) {
            setLoeschZiel(null);
            setLoeschFehler(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{loeschZiel?.name} löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Die Zeile verschwindet aus der Liste. Das geht nur, solange kein Zyklus abgehakt ist
              — wer schon bezahlt hat, wird ausgetragen statt gelöscht.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {loeschFehler && (
            <Alert variant="destructive">
              <AlertDescription>{loeschFehler}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={(ereignis) => {
                ereignis.preventDefault();
                void loeschen();
              }}
            >
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TaenzerDialog({
  ziel,
  schliessen,
}: {
  ziel: TaenzerZeile | null | "neu";
  schliessen: () => void;
}) {
  const neu = ziel === "neu";
  const zeile = neu ? null : ziel;

  const form = useForm<ShowGroupDancerInput>({
    resolver: zodResolver(showGroupDancerSchema),
    values: {
      name: zeile?.name ?? "",
      note: zeile?.note ?? "",
    },
  });

  const [fehler, setFehler] = useState<string | null>(null);

  async function absenden(werte: ShowGroupDancerInput) {
    const daten = new FormData();
    daten.set("name", werte.name);
    daten.set("note", werte.note ?? "");

    const ergebnis = zeile
      ? await taenzerSpeichern(zeile.id, daten)
      : await taenzerAnlegen(daten);

    if ("error" in ergebnis) {
      setFehler(ergebnis.error);
      return;
    }

    toast.success(zeile ? "Gespeichert." : `${werte.name} steht auf der Liste.`);
    setFehler(null);
    form.reset({ name: "", note: "" });
    schliessen();
  }

  return (
    <Dialog
      open={ziel !== null}
      onOpenChange={(offen) => {
        if (!offen) {
          setFehler(null);
          schliessen();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{neu ? "Neuer Tänzer" : "Tänzer bearbeiten"}</DialogTitle>
          <DialogDescription>
            Der Name muss zu keinem Kundenkonto gehören — die Showgruppe ist eine eigene Liste.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(absenden)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input {...field} autoComplete="off" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notiz (freiwillig)</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={2} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {fehler && (
              <Alert variant="destructive">
                <AlertDescription>{fehler}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {neu ? "Eintragen" : "Speichern"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

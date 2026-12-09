import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Kurshinweis } from "@/components/admin/kurshinweis";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

export type KursErgebnis = {
  kursId: string;
  name: string;
  /** PROJ-112: die Unterscheidungsangaben — `null`, wo nichts bekannt ist. */
  wochentag: number | null;
  beginn: string | null;
  raum: string | null;
  termine: number;
  termineOhneSatz: number;
  hatSaetze: boolean;
  einnahmen: number;
  miete: number;
  honorar: number;
};

/**
 * Welcher Kurs sich trägt (PROJ-110).
 *
 * Sortiert nach Ergebnis, das schlechteste oben: Das ist die Zeile, zu der es
 * etwas zu entscheiden gibt. Davor stehen die Kurse, bei denen für einen Termin
 * der Satz fehlt — ihr Ergebnis bleibt leer, weil es ohne die Kosten zu gut
 * wäre und den Kurs ausgerechnet dorthin stellen würde, wo der Betreiber nach
 * seinen besten sucht (QA-Befund BUG-1 zu PROJ-110).
 *
 * Zwei Zeilen stehen unter den Kursen, weil ihr Geld zu keinem Kurs gehört:
 * „nicht kursbezogen" (Tickets, Showgruppe) und „nicht zugeordnet"
 * (Flatrate- oder Pass-Beiträge ohne eingetragenen Kurs). Beide fehlen damit
 * nirgends — die Summe der Tabelle bleibt die Gesamtsumme.
 */
export function Kursliste({
  kurse,
  nichtKursbezogen,
  nichtZugeordnet,
  einzelposten,
}: {
  kurse: KursErgebnis[];
  nichtKursbezogen: number;
  nichtZugeordnet: number;
  /** Eingetragene Ausgaben — sie hängen an keinem Kurs. */
  einzelposten: number;
}) {
  const ergebnis = (k: KursErgebnis) => k.einnahmen - k.miete - k.honorar;
  // Fehlt für einen Termin der Satz, fehlen seine Kosten in der Zeile — ein
  // Ergebnis daraus wäre zu gut und würde den Kurs empfehlen, über den gerade
  // nichts bekannt ist. Solche Zeilen zeigen deshalb kein Ergebnis.
  const unvollstaendig = (k: KursErgebnis) => k.termineOhneSatz > 0;
  const sortiert = [...kurse].sort(
    (a, b) =>
      Number(unvollstaendig(b)) - Number(unvollstaendig(a)) ||
      (unvollstaendig(a) ? 0 : ergebnis(a) - ergebnis(b)) ||
      a.name.localeCompare(b.name, "de")
  );
  const termineOhneSatz = kurse.reduce((s, k) => s + k.termineOhneSatz, 0);

  const summeEinnahmen =
    kurse.reduce((s, k) => s + k.einnahmen, 0) + nichtKursbezogen + nichtZugeordnet;
  const summeMiete = kurse.reduce((s, k) => s + k.miete, 0);
  const summeHonorar = kurse.reduce((s, k) => s + k.honorar, 0);
  const summeErgebnis = summeEinnahmen - summeMiete - summeHonorar - einzelposten;

  return (
    <Card role="region" aria-labelledby="finanz-kursliste-titel">
      <CardHeader>
        <CardTitle id="finanz-kursliste-titel" className="font-heading text-lg">
          Je Kurs
        </CardTitle>
        <CardDescription>
          Nur Kurse mit Terminen oder Einnahmen im Zeitraum. Ein Flatrate- oder Pass-Beitrag
          wird gleichmäßig auf die Kurse verteilt, die am Tag des Zahlungseingangs belegt waren
          — das schlechteste Ergebnis steht oben. Kurse, bei denen Kosten fehlen, stehen noch
          davor: zu ihnen lässt sich kein Ergebnis sagen.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {kurse.length === 0 && nichtKursbezogen === 0 && nichtZugeordnet === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            In diesem Zeitraum gab es keinen Kurstermin und keine Einnahme.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kurs</TableHead>
                  <TableHead className="text-right">Termine</TableHead>
                  <TableHead className="text-right">Einnahmen</TableHead>
                  <TableHead className="text-right">Miete</TableHead>
                  <TableHead className="text-right">Honorar</TableHead>
                  <TableHead className="text-right">Ergebnis</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortiert.map((k) => (
                  <TableRow key={k.kursId}>
                    <TableCell className="font-medium">
                      <div className="flex flex-wrap items-start gap-2">
                        <Kurshinweis
                          kursId={k.kursId}
                          name={k.name}
                          wochentag={k.wochentag}
                          beginn={k.beginn}
                          raum={k.raum}
                        />
                        {k.termine > 0 && !k.hatSaetze && (
                          <Link href="/admin/finanzen/kurskosten" className="mt-1">
                            <Badge variant="outline" className="border-mango/60">
                              keine Kosten hinterlegt
                            </Badge>
                          </Link>
                        )}
                      </div>
                      {k.hatSaetze && k.termineOhneSatz > 0 && (
                        <span className="block text-xs text-muted-foreground">
                          {k.termineOhneSatz} von {k.termine} Terminen ohne Satz
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{k.termine}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {EUR.format(k.einnahmen)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {k.hatSaetze ? EUR.format(k.miete) : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {k.hatSaetze ? EUR.format(k.honorar) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {unvollstaendig(k) ? "—" : EUR.format(ergebnis(k))}
                    </TableCell>
                  </TableRow>
                ))}

                {nichtZugeordnet !== 0 && (
                  <TableRow>
                    <TableCell className="font-medium">
                      nicht zugeordnet
                      <span className="block text-xs text-muted-foreground">
                        Flatrate oder Pass ohne eingetragenen Kurs
                      </span>
                    </TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {EUR.format(nichtZugeordnet)}
                    </TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {EUR.format(nichtZugeordnet)}
                    </TableCell>
                  </TableRow>
                )}

                {nichtKursbezogen !== 0 && (
                  <TableRow>
                    <TableCell className="font-medium">
                      nicht kursbezogen
                      <span className="block text-xs text-muted-foreground">
                        Tickets, Showgruppe, Rechnungen ohne Abo
                      </span>
                    </TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {EUR.format(nichtKursbezogen)}
                    </TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {EUR.format(nichtKursbezogen)}
                    </TableCell>
                  </TableRow>
                )}

                {einzelposten !== 0 && (
                  <TableRow>
                    <TableCell className="font-medium">
                      Einzelposten
                      <span className="block text-xs text-muted-foreground">
                        eingetragene Ausgaben, keinem Kurs zugeordnet
                      </span>
                    </TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right">—</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {EUR.format(-einzelposten)}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Summe</TableCell>
                  <TableCell />
                  <TableCell className="text-right font-semibold tabular-nums">
                    {EUR.format(summeEinnahmen)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {EUR.format(summeMiete)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {EUR.format(summeHonorar)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {EUR.format(summeErgebnis)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
            {einzelposten !== 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Die Summenzeile rechnet die Einzelposten ({EUR.format(einzelposten)}) mit ins
                Ergebnis. In den Spalten Miete und Honorar stehen sie nicht — diese beiden sind
                aus den Kursterminen gerechnet.
              </p>
            )}
            {termineOhneSatz > 0 && (
              <div className="mt-3 rounded-md border border-mango/40 bg-mango/10 px-3 py-2 text-xs">
                <strong>
                  {termineOhneSatz === 1
                    ? "Bei einem Termin fehlen die Kosten"
                    : `Bei ${termineOhneSatz} Terminen fehlen die Kosten`}
                </strong>{" "}
                — zu diesen Kursen steht deshalb kein Ergebnis, und die Summenzeile ist um den
                fehlenden Betrag zu gut.{" "}
                <Link href="/admin/finanzen/kurskosten" className="underline">
                  Kurskosten nachtragen
                </Link>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

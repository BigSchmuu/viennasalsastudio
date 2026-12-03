"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { erstelleGutschrift, storniereRechnung } from "@/lib/actions/admin/invoices";
import { StornoDialog, GutschriftDialog } from "@/components/admin/invoices/beleg-dialoge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { SortableHeader } from "@/components/admin/sortable-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CUSTOM_RANGE, rangeFromSelection, recentMonths, recentYears, selectionFromRange } from "@/lib/invoices";
import { KundenLink } from "@/components/admin/customers/kunden-link";

/** Rechnung, Storno oder Gutschrift — seit PROJ-46 steht in dieser Liste beides. */
export type BelegArt = "rechnung" | "storno" | "gutschrift";

export type InvoiceRow = {
  id: string;
  customerId: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  description: string;
  grossAmount: number;
  bounced: boolean;
  art: BelegArt;
  /** Bei Storno und Gutschrift: die Nummer der Rechnung, auf die sie sich beziehen. */
  bezugsnummer: string | null;
  /** Bei Rechnungen: was davon bereits gutgeschrieben oder storniert ist. */
  gutgeschrieben: number;
};

const ART_BESCHRIFTUNG: Record<BelegArt, string> = {
  rechnung: "Rechnung",
  storno: "Storno",
  gutschrift: "Gutschrift",
};

/**
 * Was von einer Rechnung noch nicht aufgehoben ist. Maßgeblich prüft das die
 * Datenbank; hier dient es dazu, gar nicht erst Schaltflächen anzubieten, die
 * zu einer Absage führen würden.
 */
function restbetrag(invoice: InvoiceRow): number {
  return invoice.grossAmount - invoice.gutgeschrieben;
}

function formatEUR(amount: number): string {
  return amount.toLocaleString("de-AT", { style: "currency", currency: "EUR" });
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function InvoiceList({
  invoices,
  initialQuery,
  initialFrom,
  initialTo,
}: {
  invoices: InvoiceRow[];
  initialQuery: string;
  initialFrom: string;
  initialTo: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);

  // Computed once per mount — the option list must not shift under the user
  // while the picker is open. Three years of whole years plus two years of
  // months: enough for "last year's figures" without a scroll marathon.
  const [years] = useState(() => recentYears(3));
  const [months] = useState(() => recentMonths(24));

  // Welche Rechnung gerade aufgehoben wird, und wodurch. Ein Zustand für beide
  // Dialoge, weil immer nur einer offen sein kann.
  const [beleg, setBeleg] = useState<{ zeile: InvoiceRow; art: "storno" | "gutschrift" } | null>(
    null
  );

  // Derived, not stored: editing Von/Bis by hand immediately re-reads what the
  // dates actually say instead of leaving a label that no longer matches.
  const selection = selectionFromRange(from, to);

  // A recognised period can sit outside the offered lists — a month from four
  // years ago, say. Without adding it the picker would render blank while the
  // dates below it are perfectly valid, which reads as broken (BUG-1).
  const isListed =
    selection.kind === "custom" ||
    years.some((y) => y.value === selection.value) ||
    months.some((m) => m.value === selection.value);
  const extraOption = isListed ? null : { value: selection.value, label: selection.label };

  function pickPeriod(value: string) {
    const range = rangeFromSelection(value);
    if (!range) return;
    setFrom(range.from);
    setTo(range.to);
  }

  function applyFilters() {
    // Preserve any active sort — filtering shouldn't reset it.
    const params = new URLSearchParams();
    const sort = searchParams.get("sort");
    const dir = searchParams.get("dir");
    if (sort) params.set("sort", sort);
    if (dir) params.set("dir", dir);
    if (query.trim()) params.set("q", query.trim());
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    router.push(`/admin/rechnungen${params.toString() ? `?${params.toString()}` : ""}`);
  }

  function resetFilters() {
    setQuery("");
    setFrom("");
    setTo("");
    router.push("/admin/rechnungen");
  }

  const exportParams = new URLSearchParams();
  if (initialQuery) exportParams.set("q", initialQuery);
  if (initialFrom) exportParams.set("from", initialFrom);
  if (initialTo) exportParams.set("to", initialTo);
  const exportHref = `/api/admin/rechnungen/export${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;
  // Dasselbe Suchfeld, derselbe Zeitraum: Zahlen-Export und Belegarchiv sollen
  // bei gleicher Einstellung dieselben Belege enthalten (PROJ-64).
  const archivHref = `/admin/rechnungen/archiv${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  const filtersActive =
    initialQuery !== "" || initialFrom !== "" || initialTo !== "" || searchParams.has("sort");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="invoice-search">Kunde</Label>
          <Input
            id="invoice-search"
            placeholder="Name suchen…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-48"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="invoice-month">Zeitraum</Label>
          <Select value={selection.value} onValueChange={pickPeriod}>
            <SelectTrigger id="invoice-month" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={CUSTOM_RANGE}>Eigener Zeitraum</SelectItem>
              {extraOption && (
                <SelectItem value={extraOption.value}>{extraOption.label}</SelectItem>
              )}
              {years.map((y) => (
                <SelectItem key={y.value} value={y.value}>
                  {y.label}
                </SelectItem>
              ))}
              {months.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="invoice-from">Von</Label>
          <Input id="invoice-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="invoice-to">Bis</Label>
          <Input id="invoice-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Button type="button" size="sm" onClick={applyFilters}>
          Filtern
        </Button>
        {filtersActive && (
          <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
            Filter zurücksetzen
          </Button>
        )}
        <Button variant="outline" size="sm" className="ml-auto" asChild>
          <a href={exportHref}>CSV exportieren</a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href={archivHref}>Belege zum Aufbewahren</Link>
        </Button>
      </div>

      {invoices.length === 0 ? (
        <p className="text-sm text-muted-foreground py-16 text-center">Keine Rechnungen gefunden.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nummer</TableHead>
              <TableHead>Art</TableHead>
              <SortableHeader label="Datum" sortKey="invoice_date" />
              <SortableHeader label="Kunde" sortKey="customer_name" />
              <SortableHeader label="Betrag" sortKey="gross_amount" />
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((invoice) => (
              <TableRow key={invoice.id}>
                <TableCell className="font-medium">
                  <Link href={`/rechnungen/${invoice.id}`} className="hover:underline">
                    {invoice.invoiceNumber}
                  </Link>
                </TableCell>
                <TableCell>
                  {invoice.art === "rechnung" ? (
                    <span className="text-muted-foreground">Rechnung</span>
                  ) : (
                    <div>
                      <Badge variant="secondary">{ART_BESCHRIFTUNG[invoice.art]}</Badge>
                      {invoice.bezugsnummer && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          zu {invoice.bezugsnummer}
                        </p>
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell>{formatDate(invoice.invoiceDate)}</TableCell>
                <TableCell>
                  <KundenLink kundeId={invoice.customerId}>
                    {invoice.customerName}
                  </KundenLink>
                </TableCell>
                <TableCell>{formatEUR(invoice.grossAmount)}</TableCell>
                <TableCell>
                  {invoice.art === "rechnung" &&
                  invoice.grossAmount > 0 &&
                  invoice.gutgeschrieben >= invoice.grossAmount ? (
                    // Eine vollstaendig aufgehobene Rechnung ist weder bezahlt
                    // noch offen — sie gilt nicht mehr.
                    <Badge variant="outline">Aufgehoben</Badge>
                  ) : (
                    <Badge variant={invoice.bounced ? "destructive" : "default"}>
                      {invoice.bounced ? "Rücklastschrift" : "Bezahlt"}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {/* Nur Rechnungen lassen sich aufheben, und nur solange noch
                      etwas offen ist. Ein Storno des Stornos gibt es nicht. */}
                  {invoice.art === "rechnung" && restbetrag(invoice) > 0 && (
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setBeleg({ zeile: invoice, art: "gutschrift" })}
                      >
                        Gutschrift
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setBeleg({ zeile: invoice, art: "storno" })}
                      >
                        Stornieren
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <StornoDialog
        offen={beleg?.art === "storno"}
        onOffenChange={(offen) => !offen && setBeleg(null)}
        rechnungsnummer={beleg?.zeile.invoiceNumber ?? ""}
        betrag={beleg ? restbetrag(beleg.zeile) : 0}
        onBestaetigen={async (grund, bereitsErstattet) => {
          const ergebnis = await storniereRechnung(beleg!.zeile.id, grund, bereitsErstattet);
          if ("success" in ergebnis) {
            toast.success(
              bereitsErstattet ? "Rechnung storniert, kein Guthaben" : "Rechnung storniert"
            );
            router.refresh();
          }
          return ergebnis;
        }}
      />

      <GutschriftDialog
        offen={beleg?.art === "gutschrift"}
        onOffenChange={(offen) => !offen && setBeleg(null)}
        rechnungsnummer={beleg?.zeile.invoiceNumber ?? ""}
        restbetrag={beleg ? restbetrag(beleg.zeile) : 0}
        onBestaetigen={async (betrag, grund, bereitsErstattet) => {
          const ergebnis = await erstelleGutschrift(
            beleg!.zeile.id,
            betrag,
            grund,
            bereitsErstattet
          );
          if ("success" in ergebnis) {
            toast.success(
              bereitsErstattet ? "Gutschrift erstellt, kein Guthaben" : "Gutschrift erstellt"
            );
            router.refresh();
          }
          return ergebnis;
        }}
      />
    </div>
  );
}

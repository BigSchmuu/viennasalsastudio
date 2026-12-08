"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setBounceFee, setSettled, sendPaymentReminder } from "@/lib/actions/admin/open-items";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { KundenLink } from "@/components/admin/customers/kunden-link";

export type OpenItemRow = {
  id: string;
  customerId: string;
  customerName: string;
  invoiceNumber: string;
  bouncedAt: string;
  grossAmount: number;
  bounceFee: number;
  /** PROJ-46: was von dieser Rechnung bereits gutgeschrieben wurde. */
  gutgeschrieben: number;
  remindedAt: string | null;
  settledAt: string | null;
  /** PROJ-110: bezahlt oder abgeschrieben. null bei Haken von vor PROJ-110. */
  settledKind: "bezahlt" | "abgeschrieben" | null;
  hasEmail: boolean;
};

function formatEUR(amount: number): string {
  return amount.toLocaleString("de-AT", { style: "currency", currency: "EUR" });
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Days since the bounce — counted from the bounce, not the invoice date: that
 * is when the money actually failed to arrive. */
function daysOpen(bouncedAt: string): number {
  const diff = Date.now() - new Date(bouncedAt).getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

export function OpenItemsList({ items, showSettled }: { items: OpenItemRow[]; showSettled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function run(id: string, action: () => Promise<{ error?: string } | { success: true }>) {
    setError(null);
    setBusyId(id);
    startTransition(async () => {
      const result = await action();
      setBusyId(null);
      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  async function saveFee(id: string, value: string) {
    const formData = new FormData();
    formData.set("invoice_id", id);
    formData.set("bounce_fee", value);
    return setBounceFee(formData);
  }

  const open = items.filter((i) => !i.settledAt);
  // The tile answers "how much is missing" — the fee was really paid to the
  // bank, so leaving it out would understate the gap.
  // Was tatsächlich noch aussteht: die Rechnung abzüglich dessen, was bereits
  // gutgeschrieben wurde, plus die Rücklastschriftgebühr. Ein Vollstorno hakt
  // den Posten ohnehin ab; hier geht es um die Teilgutschrift.
  const offenerBetrag = (i: OpenItemRow) => i.grossAmount - i.gutgeschrieben;
  const totalOwed = open.reduce((sum, i) => sum + offenerBetrag(i) + i.bounceFee, 0);

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="rounded-lg border bg-card p-4">
        <p className="text-sm text-muted-foreground">Offene Posten</p>
        <p className="text-3xl font-bold tabular-nums">{formatEUR(totalOwed)}</p>
        <p className="text-sm text-muted-foreground">
          {open.length === 1 ? "1 offener Posten" : `${open.length} offene Posten`}
          {open.length > 0 && " — Rechnungsbeträge inklusive Rücklastschrift-Gebühren"}
        </p>
      </div>

      <Button variant="outline" size="sm" asChild>
        <Link href={showSettled ? "/admin/offene-posten" : "/admin/offene-posten?erledigte=1"}>
          {showSettled ? "Nur offene anzeigen" : "Auch erledigte anzeigen"}
        </Link>
      </Button>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-16 text-center">
          Keine offenen Posten. Alle Lastschriften sind eingegangen.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kunde</TableHead>
              <TableHead>Rechnung</TableHead>
              <TableHead>Rückgebucht</TableHead>
              <TableHead className="text-right">Rechnungsbetrag</TableHead>
              <TableHead className="text-right">Gebühr</TableHead>
              <TableHead className="text-right">Gesamt</TableHead>
              <TableHead>Erinnert</TableHead>
              <TableHead className="text-right">Aktion</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id} className={item.settledAt ? "opacity-60" : undefined}>
                <TableCell>
                  <KundenLink kundeId={item.customerId}>
                    {item.customerName}
                  </KundenLink>
                  {item.settledAt && (
                    <Badge variant="secondary" className="ml-2">
                      Erledigt
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Link href={`/rechnungen/${item.id}`} className="hover:underline">
                    {item.invoiceNumber}
                  </Link>
                </TableCell>
                <TableCell>
                  {formatDate(item.bouncedAt)}
                  <span className="block text-xs text-muted-foreground">
                    {daysOpen(item.bouncedAt) === 1 ? "seit 1 Tag" : `seit ${daysOpen(item.bouncedAt)} Tagen`}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatEUR(offenerBetrag(item))}
                  {item.gutgeschrieben > 0 && (
                    <p className="text-xs font-normal text-muted-foreground">
                      von {formatEUR(item.grossAmount)}, {formatEUR(item.gutgeschrieben)}{" "}
                      gutgeschrieben
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Input
                    aria-label={`Gebühr für Rechnung ${item.invoiceNumber}`}
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={item.bounceFee.toFixed(2)}
                    disabled={pending || Boolean(item.settledAt)}
                    // Saved on blur rather than on every keystroke: the admin
                    // types a few characters, and one write per character would
                    // be pointless traffic and a flickering list.
                    onBlur={(e) => {
                      const next = e.target.value;
                      if (Number(next) === item.bounceFee) return;
                      run(item.id, () => saveFee(item.id, next));
                    }}
                    className="w-24 text-right tabular-nums ml-auto"
                  />
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatEUR(offenerBetrag(item) + item.bounceFee)}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {item.remindedAt ? formatDate(item.remindedAt) : "—"}
                </TableCell>
                <TableCell className="text-right space-x-2 whitespace-nowrap">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending || !item.hasEmail || Boolean(item.settledAt)}
                    title={item.hasEmail ? undefined : "Kunde hat keine E-Mail-Adresse hinterlegt"}
                    onClick={() => run(item.id, () => sendPaymentReminder(item.id))}
                  >
                    {busyId === item.id && pending ? "Wird gesendet…" : "Erinnerung senden"}
                  </Button>
                  {item.settledAt ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => run(item.id, () => setSettled(item.id, null))}
                    >
                      Wieder öffnen
                    </Button>
                  ) : (
                    <>
                      {/* PROJ-110: Zwei Knöpfe, weil nur einer davon Geld
                          bedeutet. Ein gemeinsames „Erledigt" würde den
                          Finanzüberblick raten lassen. */}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => run(item.id, () => setSettled(item.id, "bezahlt"))}
                      >
                        Bezahlt
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() =>
                          run(item.id, () => setSettled(item.id, "abgeschrieben"))
                        }
                      >
                        Abgeschrieben
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

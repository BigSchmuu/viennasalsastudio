"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X, FileText, Cake } from "lucide-react";
import { markAttendance } from "@/lib/actions/teacher/attendance";
import { ladeStaffel } from "@/lib/actions/teacher/staffel-laden";
import { attendanceSourceLabel } from "@/lib/constants/attendance";
import { danceRoleLabel } from "@/lib/constants/booking";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { SessionNoteEditor } from "@/components/teacher/session-note-editor";
import { EinmalGaesteListe } from "@/components/teacher/einmal-gaeste-liste";
import {
  eincheckStand,
  eincheckText,
  einmalGaesteAm,
  gueltigerTermin,
  teileZeilen,
} from "@/lib/teacher/einmal-gaeste";
import {
  standJeKunde,
  teileNachZahlungsart,
  type Zahlungsstand,
  type Zyklusfenster,
} from "@/lib/barzahlungen/vermerk";
import { Zahlungsvermerk } from "@/components/teacher/zahlungsvermerk";
import { HoertAuf } from "@/components/teacher/hoert-auf";
import { KundenLink } from "@/components/admin/customers/kunden-link";

export type MatrixCell = {
  status: "present" | "absent" | null;
  source: string;
  selfCheckedIn: boolean;
} | null;

export type MatrixColumn = {
  date: string;
  isToday: boolean;
  initialNote: string;
};

export type MatrixRow = {
  customerId: string;
  fullName: string;
  cells: Record<string, MatrixCell>;
  hasBirthdayToday: boolean;
};

export type DanceRole = "leader" | "follower" | "both";

export type EligibleCustomer = {
  id: string;
  name: string;
  hasBirthdayToday: boolean;
};

function formatColumnDate(date: string): string {
  return new Date(date).toLocaleDateString("de-AT", { weekday: "short", day: "2-digit", month: "2-digit" });
}

function formatDialogDate(date: string): string {
  return new Date(date).toLocaleDateString("de-AT", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function AttendanceMatrix({
  courseId,
  plan,
  staffelIndex,
  columns: initialColumns,
  rows: initialRows,
  eligibleCustomers,
  isAdmin,
  roleQueryEnabled,
  roleByCustomer,
  heute,
  staende,
  fenster,
  standFehler,
}: {
  courseId: string;
  /**
   * PROJ-72: Alle Staffeln des Kurses, nur die Termine. Daraus weiß die
   * Oberfläche, ob es vor und nach der gezeigten noch etwas gibt — ohne dass
   * die Seite alle Anwesenheiten lädt.
   */
  plan: string[][];
  /** Welche Staffel gezeigt wird; -1, wenn es keine gibt. */
  staffelIndex: number;
  columns: MatrixColumn[];
  rows: MatrixRow[];
  eligibleCustomers: EligibleCustomer[];
  isAdmin: boolean;
  roleQueryEnabled: boolean;
  roleByCustomer: Record<string, DanceRole>;
  /**
   * Der heutige Tag in Wien — vom Server, nicht aus der Uhr des Browsers
   * (PROJ-74). Danach entscheidet sich, welcher Termin vorausgewählt ist.
   */
  heute: string;
  /**
   * PROJ-109: Je Abo dieses Kurses — zahlt bar ja/nein und der Stand in den
   * beiden letzten gemeinsamen Zyklen. Daraus entstehen die zwei Blöcke und
   * die Vermerke.
   */
  staende: Zahlungsstand[];
  /** Die Zeiträume, in denen gerechnet wurde. `bis: null` heißt: kein Zyklus eingetragen. */
  fenster: Zyklusfenster;
  /**
   * Das Laden der Zahlungsstände ist gescheitert. Dann **keine** Vermerke und
   * **keine** Blöcke: Eine Liste ohne Vermerke sieht aus wie „alle haben
   * bezahlt", und das wäre die gefährlichere Lüge als ein Fehlertext.
   */
  standFehler: boolean;
}) {
  const router = useRouter();
  const [columns, setColumns] = useState(initialColumns);
  const [rows, setRows] = useState(initialRows);
  const [error, setError] = useState<string | null>(null);
  // PROJ-109: Was das Austragen bewirkt hat. Eigener Zustand und nicht der
  // Fehlerkasten: Es ist eine Erfolgsmeldung, und sie nennt Folgen, die sich
  // nicht zurücknehmen lassen.
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [noteDate, setNoteDate] = useState<string | null>(null);
  const [noteFilled, setNoteFilled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(initialColumns.map((c) => [c.date, c.initialNote.trim().length > 0]))
  );
  const [unsavedIds, setUnsavedIds] = useState<Set<string>>(new Set());
  const [loadingMore, setLoadingMore] = useState<"frueher" | "spaeter" | null>(null);
  // Von welcher Staffel bis zu welcher ist geladen. Beides wächst nach außen,
  // damit ein zweiter Klick die nächste holt und nicht dieselbe.
  const [vonStaffel, setVonStaffel] = useState(staffelIndex);
  const [bisStaffel, setBisStaffel] = useState(staffelIndex);
  // PROJ-74: Für welchen Termin die Liste der Einmal-Gäste gilt.
  const [gewaehlterTermin, setGewaehlterTermin] = useState<string | null>(() =>
    gueltigerTermin(null, initialColumns.map((c) => c.date), heute)
  );

  async function handleMark(customerId: string, date: string, status: "present" | "absent") {
    const key = `${customerId}:${date}`;
    setSavingKey(key);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("course_id", courseId);
      formData.set("customer_id", customerId);
      formData.set("occurrence_date", date);
      formData.set("status", status);
      const result = await markAttendance(formData);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setRows((prev) =>
        prev.map((r) =>
          r.customerId === customerId
            ? { ...r, cells: { ...r.cells, [date]: { status, source: r.cells[date]?.source ?? "manuell", selfCheckedIn: false } } }
            : r
        )
      );
      setUnsavedIds((prev) => {
        if (!prev.has(customerId)) return prev;
        const next = new Set(prev);
        next.delete(customerId);
        return next;
      });
    } finally {
      setSavingKey(null);
    }
  }

  function handleAddCustomer(customer: EligibleCustomer) {
    setAddOpen(false);
    setRows((prev) => [
      ...prev,
      { customerId: customer.id, fullName: customer.name, cells: {}, hasBirthdayToday: customer.hasBirthdayToday },
    ]);
    setUnsavedIds((prev) => new Set(prev).add(customer.id));
  }

  /**
   * Eine Staffel nachladen — frühere nach vorn, spätere nach hinten.
   *
   * Die Termine kommen aus dem Staffelplan, nicht aus einer zweiten Rechnung
   * hier: Sonst zeigte die Oberfläche eine andere Einteilung als die Seite.
   */
  async function ladeNach(richtung: "frueher" | "spaeter") {
    const index = richtung === "frueher" ? vonStaffel - 1 : bisStaffel + 1;
    const termine = plan[index];
    if (!termine || termine.length === 0) return;

    setLoadingMore(richtung);
    setError(null);
    try {
      const ergebnis = await ladeStaffel(courseId, termine);
      if ("error" in ergebnis) {
        setError(ergebnis.error);
        return;
      }

      const neueSpalten: MatrixColumn[] = ergebnis.dates.map((d) => ({
        date: d.date,
        isToday: false,
        initialNote: d.note,
      }));

      setColumns((prev) =>
        richtung === "frueher" ? [...neueSpalten, ...prev] : [...prev, ...neueSpalten]
      );
      setNoteFilled((prev) => ({
        ...Object.fromEntries(neueSpalten.map((c) => [c.date, c.initialNote.trim().length > 0])),
        ...prev,
      }));
      setRows((prev) => {
        const byId = new Map(prev.map((r) => [r.customerId, r]));
        for (const { date, roster } of ergebnis.dates) {
          for (const r of roster) {
            const existing = byId.get(r.customer_id) ?? {
              customerId: r.customer_id,
              fullName: r.full_name || "Unbenannter Kunde",
              cells: {},
              // Nachgeladene Termine bringen keine Geburtsdaten mit; betrifft
              // nur jemanden, der in einer früheren Staffel da war und in der
              // laufenden nicht — dann fehlt auf seiner Zeile das Törtchen.
              hasBirthdayToday: false,
            };
            byId.set(r.customer_id, {
              ...existing,
              cells: {
                ...existing.cells,
                [date]: { status: r.status, source: r.source, selfCheckedIn: r.self_checked_in },
              },
            });
          }
        }
        return Array.from(byId.values());
      });

      if (richtung === "frueher") setVonStaffel(index);
      else setBisStaffel(index);
    } finally {
      setLoadingMore(null);
    }
  }

  const listedIds = new Set(rows.map((r) => r.customerId));
  const addableCustomers = eligibleCustomers.filter((c) => !listedIds.has(c.id));
  // PROJ-74: Probestunden, Drop-Ins und Gäste stehen in ihrer eigenen Liste —
  // die Matrix zeigt nur, wer wiederkommt. Die Regel dazu steht in
  // lib/teacher/einmal-gaeste.ts.
  const { kursteilnehmer } = teileZeilen(rows);
  const sortedRows = [...kursteilnehmer].sort((a, b) => a.fullName.localeCompare(b.fullName, "de"));

  // PROJ-109: Die zwei Blöcke. Je Kunde ein Stand — ein Mensch kann seit
  // PROJ-88 mehrere Abos haben, die Liste hat je Name eine Zeile.
  const staendeNachKunde = standJeKunde(standFehler ? [] : staende);
  const aufteilung = teileNachZahlungsart(sortedRows, staendeNachKunde);
  /**
   * Beschriftet wird nur, wenn es etwas zu trennen gibt.
   *
   * Hat der Kurs ausschließlich Lastschriftkunden, sieht die Liste aus wie
   * bisher — eine Überschrift „Lastschrift" über allen und eine leere
   * „Barzahler" wären zwei Zeilen Lärm für eine Information, die niemand
   * braucht. Umgekehrt ist „Barzahler" auch dann die Mühe wert, wenn alle bar
   * zahlen: Dann weiß die Lehrkraft, dass sie bei allen kassiert.
   */
  const zeigeBloecke = aufteilung.barzahler.length > 0;
  const bloecke: { titel: string; hinweis?: string; zeilen: MatrixRow[]; bar: boolean }[] =
    zeigeBloecke
      ? [
          { titel: "Lastschrift", zeilen: aufteilung.lastschrift, bar: false },
          { titel: "Barzahler", zeilen: aufteilung.barzahler, bar: true },
          {
            // Wer kein laufendes Abo hat, zahlt weder per Lastschrift noch bar
            // — ihn in einen der Blöcke zu stecken, wäre eine Behauptung über
            // sein Geld. Er bleibt in der Liste, weil seine Anwesenheit zählt.
            titel: "Ohne laufendes Abo",
            hinweis: "Zahlungsart unbekannt — kein aktives Abo für diesen Kurs.",
            zeilen: aufteilung.ohneAbo,
            bar: false,
          },
        ].filter((b) => b.zeilen.length > 0)
      : [{ titel: "", zeilen: sortedRows, bar: false }];

  /**
   * Ein ausgetragener Mensch verlässt die Liste sofort.
   *
   * Dazu `router.refresh()`: Sein Kursplatz ist beendet, vielleicht ist jemand
   * von der Warteliste nachgerückt, und die Barzahler-Liste darunter hat sich
   * geändert. Das Entfernen hier ist nur, damit die Zeile nicht noch einen
   * Augenblick dasteht, nachdem die Meldung sagt, dass sie weg ist.
   */
  function handleAusgetragen(customerId: string, meldung: string) {
    setRows((prev) => prev.filter((r) => r.customerId !== customerId));
    setError(null);
    setHinweis(meldung);
    router.refresh();
  }
  const activeColumn = columns.find((c) => c.date === noteDate) ?? null;
  const einmalGaeste = gewaehlterTermin ? einmalGaesteAm(rows, gewaehlterTermin) : [];
  // PROJ-89: „Sind alle da?“ — gerechnet im Browser aus den Zeilen, die schon
  // hier liegen. Nach einem Häkchen stimmt die Zahl damit sofort; ein zweiter
  // Abruf wäre langsamer und könnte abweichen.
  const stand = gewaehlterTermin ? eincheckStand(rows, gewaehlterTermin) : null;

  // Nach dem Blättern kann der gewählte Termin aus der Tabelle verschwunden
  // sein. Eine Liste, die dann auf ihm stehen bleibt, behauptet etwas über
  // einen Abend, den niemand sieht.
  // `columns` ist Zustand, nicht bei jedem Rendern neu — der Effekt läuft also
  // beim Blättern und sonst nicht.
  useEffect(() => {
    setGewaehlterTermin((bisher) =>
      gueltigerTermin(
        bisher,
        columns.map((c) => c.date),
        heute
      )
    );
  }, [columns, heute]);

  // Die Übersicht beschreibt den Kurs, nicht den einzelnen Abend — deshalb über
  // die Kursteilnehmer, nicht über die Gäste von heute.
  const roleSummary = { leader: 0, follower: 0, both: 0, none: 0 };
  for (const row of kursteilnehmer) {
    const role = roleByCustomer[row.customerId];
    if (role === "leader") roleSummary.leader += 1;
    else if (role === "follower") roleSummary.follower += 1;
    else if (role === "both") roleSummary.both += 1;
    else roleSummary.none += 1;
  }

  if (columns.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        Für diesen Kurs liegt noch kein stattgefundener Termin vor.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {hinweis && (
        <Alert aria-live="polite">
          <AlertDescription>{hinweis}</AlertDescription>
        </Alert>
      )}

      {/* PROJ-109: Lieber ein Fehlertext als eine Liste ohne Vermerke — die
          sähe aus, als hätten alle bezahlt. */}
      {standFehler && (
        <Alert variant="destructive">
          <AlertDescription>
            Der Zahlungsstand konnte nicht geladen werden. Die Liste zeigt deshalb keine
            Barzahler-Vermerke — bitte die Seite neu laden.
          </AlertDescription>
        </Alert>
      )}

      {/* PROJ-109, Edge Case „Zyklus ohne Zeile": Die Seite rät nicht. Sie sagt,
          woran gerechnet wurde, und wer es ändern kann, kommt von hier aus
          hin. Für eine Lehrkraft ist der Weg dorthin gesperrt — dann steht hier
          der Satz ohne Link, statt sie in eine verschlossene Tür zu schicken. */}
      {!standFehler && zeigeBloecke && fenster.bis === null && (
        <Alert>
          <AlertDescription>
            Für heute ist kein Zahlungszyklus eingetragen. Die Vermerke zeigen den Stand seit
            dem letzten Abschluss.
            {isAdmin && (
              <>
                {" "}
                <Link href="/admin/zyklen" className="underline">
                  Zyklen verwalten
                </Link>
              </>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* PROJ-72: Gezeigt wird die laufende Staffel. Was davor und danach liegt,
          holt der Lehrer auf Klick — in beide Richtungen, solange der
          Staffelplan noch etwas hergibt. */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void ladeNach("frueher")}
          disabled={loadingMore !== null || vonStaffel <= 0}
        >
          {loadingMore === "frueher" ? "Lädt…" : "← Frühere Termine"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void ladeNach("spaeter")}
          disabled={loadingMore !== null || bisStaffel >= plan.length - 1}
        >
          {loadingMore === "spaeter" ? "Lädt…" : "Spätere Termine →"}
        </Button>
      </div>

      {/* PROJ-89: Der Stand des gewählten Abends, über der Liste. Das Datum
          steht dabei, weil die Tabelle mehrere Abende zeigt — eine Zahl ohne
          Bezug sähe richtig aus und wäre es nicht. Bei leerem Kurs bleibt die
          Zeile weg: „0 von 0“ wäre wahr und nutzlos. */}
      {gewaehlterTermin && stand && stand.imKurs > 0 && (
        <div className="rounded-md border bg-muted/40 px-3 py-2" aria-live="polite">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {formatColumnDate(gewaehlterTermin)}
          </p>
          <p className="font-heading text-base font-semibold tabular-nums">
            {eincheckText(stand)}
          </p>
        </div>
      )}

      {roleQueryEnabled && (
        <p className="text-sm text-muted-foreground">
          {roleSummary.leader} Leader / {roleSummary.follower} Follower / {roleSummary.both} Beide
          {roleSummary.none > 0 && ` / ${roleSummary.none} keine Angabe`}
        </p>
      )}

      <div className="rounded-md border">
        {/* Benannt, weil auf dieser Seite zwei Tabellen stehen — diese und die
            Barzahler-Liste darunter. Ohne Namen sind sie weder für einen
            Screenreader noch für eine Prüfung auseinanderzuhalten. */}
        <Table aria-label="Anwesenheitsliste">
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-20 bg-background min-w-[160px]">Kursteilnehmer</TableHead>
              {columns.map((col) => (
                <TableHead
                  key={col.date}
                  className={cn(
                    "text-center min-w-[84px]",
                    col.isToday && "bg-primary/5",
                    // PROJ-74: Der gewählte Termin ist der, für den die Liste
                    // darunter gilt — das muss man sehen.
                    col.date === gewaehlterTermin && "bg-primary/10 ring-1 ring-inset ring-primary/40"
                  )}
                >
                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setGewaehlterTermin(col.date)}
                      aria-pressed={col.date === gewaehlterTermin}
                      className="rounded px-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      title="Probestunden und Drop-Ins dieses Termins zeigen"
                    >
                      {/* Die Beschriftung bleibt im Span: Daran hängt die
                          Reihenfolgeprüfung von PROJ-13 — und ein Knopf, der
                          sein Datum unmittelbar enthält, wäre für sie
                          unsichtbar geworden. */}
                      <span className="text-xs font-semibold whitespace-nowrap">
                        {formatColumnDate(col.date)}
                      </span>
                    </button>
                    {col.isToday && (
                      <Badge variant="default" className="text-[10px] px-1.5 py-0">
                        Heute
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => setNoteDate(col.date)}
                      aria-label="Notiz zu diesem Termin"
                    >
                      <FileText
                        className={cn("h-3.5 w-3.5", noteFilled[col.date] ? "fill-current text-primary" : "text-muted-foreground")}
                      />
                    </Button>
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length + 1} className="text-center text-muted-foreground py-8">
                  Für diesen Kurs sind aktuell keine Kursteilnehmer erfasst.
                </TableCell>
              </TableRow>
            ) : (
              bloecke.flatMap((block) => [
                // PROJ-109: Die Blocküberschrift ist eine Zeile **derselben**
                // Tabelle, keine zweite Liste. Das Abhaken bleibt damit an
                // einer Stelle, und die Spalten stehen in beiden Blöcken
                // untereinander.
                ...(block.titel
                  ? [
                      <TableRow key={`kopf:${block.titel}`} className="hover:bg-transparent">
                        <TableCell
                          colSpan={columns.length + 1}
                          className="sticky left-0 bg-muted/50 py-2"
                        >
                          <p className="text-xs font-semibold uppercase tracking-wide">
                            {block.titel}{" "}
                            <span className="font-normal text-muted-foreground tabular-nums">
                              ({block.zeilen.length})
                            </span>
                          </p>
                          {block.hinweis && (
                            <p className="text-xs font-normal normal-case text-muted-foreground">
                              {block.hinweis}
                            </p>
                          )}
                        </TableCell>
                      </TableRow>,
                    ]
                  : []),
                ...block.zeilen.map((row) => {
                  // PROJ-109: Der Vermerk und „Hört auf" hängen am Abo, nicht
                  // am Namen — ohne Stand gibt es beides nicht.
                  const zahlung = block.bar ? staendeNachKunde.get(row.customerId) : undefined;
                  return (
                <TableRow key={row.customerId}>
                  <TableCell className="sticky left-0 z-10 bg-background font-medium whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      {isAdmin ? (
                        <KundenLink kundeId={row.customerId}>
                          {row.fullName}
                        </KundenLink>
                      ) : (
                        row.fullName
                      )}
                      {row.hasBirthdayToday && (
                        <Cake
                          className="h-4 w-4 shrink-0 text-primary"
                          role="img"
                          aria-label="Hat heute Geburtstag"
                        />
                      )}
                      {roleQueryEnabled && roleByCustomer[row.customerId] && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                          title={danceRoleLabel(roleByCustomer[row.customerId])}
                        >
                          {roleByCustomer[row.customerId] === "leader"
                            ? "L"
                            : roleByCustomer[row.customerId] === "follower"
                              ? "F"
                              : "B"}
                        </Badge>
                      )}
                      {unsavedIds.has(row.customerId) && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-amber-700 border-amber-300">
                          Nicht gespeichert
                        </Badge>
                      )}
                      {zahlung && (
                        <HoertAuf
                          courseId={courseId}
                          kundeName={row.fullName}
                          stand={zahlung}
                          onAusgetragen={(meldung) => handleAusgetragen(row.customerId, meldung)}
                          onFehler={(text) => {
                            setHinweis(null);
                            setError(text);
                          }}
                        />
                      )}
                    </div>
                    {/* Unter dem Namen und nicht daneben: Die Namensspalte
                        steht fest am linken Rand, und auf dem Telefon wäre
                        eine zweite Angabe in derselben Zeile das Ende der
                        Lesbarkeit. */}
                    {zahlung && <Zahlungsvermerk stand={zahlung} />}
                    </div>
                  </TableCell>
                  {columns.map((col) => {
                    const cell = row.cells[col.date] ?? null;
                    const key = `${row.customerId}:${col.date}`;
                    return (
                      <TableCell key={col.date} className={cn("text-center", col.isToday && "bg-primary/5")}>
                        <AttendanceCell
                          cell={cell}
                          saving={savingKey === key}
                          onMark={(status) => handleMark(row.customerId, col.date, status)}
                          customerName={row.fullName}
                          dateLabel={formatColumnDate(col.date)}
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
                  );
                }),
              ])
            )}
          </TableBody>
        </Table>
      </div>

      {gewaehlterTermin && (
        <EinmalGaesteListe
          datum={gewaehlterTermin}
          gaeste={einmalGaeste}
          isAdmin={isAdmin}
          roleQueryEnabled={roleQueryEnabled}
          roleByCustomer={roleByCustomer}
          savingKey={savingKey}
          onMark={(customerId, status) => void handleMark(customerId, gewaehlterTermin, status)}
        />
      )}

      <Button variant="outline" onClick={() => setAddOpen(true)}>
        Kunde hinzufügen
      </Button>

      <AddCustomerDialog open={addOpen} onOpenChange={setAddOpen} customers={addableCustomers} onAdd={handleAddCustomer} />

      <Dialog open={noteDate !== null} onOpenChange={(open) => !open && setNoteDate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Notiz — {noteDate && formatDialogDate(noteDate)}</DialogTitle>
          </DialogHeader>
          {activeColumn && (
            <SessionNoteEditor
              courseId={courseId}
              occurrenceDate={activeColumn.date}
              initialNote={activeColumn.initialNote}
              onSaved={(note) => setNoteFilled((prev) => ({ ...prev, [activeColumn.date]: note.trim().length > 0 }))}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AttendanceCell({
  cell,
  saving,
  onMark,
  customerName,
  dateLabel,
}: {
  cell: MatrixCell;
  saving: boolean;
  onMark: (status: "present" | "absent") => void;
  customerName: string;
  dateLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const status = cell?.status ?? null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={saving}
          aria-label={`Anwesenheit für ${customerName} am ${dateLabel} markieren`}
          className={cn(
            "relative mx-auto flex h-8 w-8 items-center justify-center rounded-md border transition-colors hover:bg-muted disabled:opacity-50",
            status === "present" && "border-emerald-600 bg-emerald-50 text-emerald-700",
            status === "absent" && "border-red-600 bg-red-50 text-red-700"
          )}
        >
          {status === "present" && <Check className="h-4 w-4" />}
          {status === "absent" && <X className="h-4 w-4" />}
          {status === null && <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />}
          {cell?.selfCheckedIn && (
            <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-blue-500" title="Self-Check-In" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="center">
        <div className="space-y-2">
          {cell?.source && (
            <p className="text-xs text-muted-foreground">
              Quelle: {attendanceSourceLabel[cell.source] ?? cell.source}
              {cell.selfCheckedIn && " · Self-Check-In"}
            </p>
          )}
          <div className="flex gap-1">
            <Button
              size="sm"
              className="flex-1"
              variant={status === "present" ? "default" : "outline"}
              onClick={() => {
                onMark("present");
                setOpen(false);
              }}
            >
              Anwesend
            </Button>
            <Button
              size="sm"
              className="flex-1"
              variant={status === "absent" ? "default" : "outline"}
              onClick={() => {
                onMark("absent");
                setOpen(false);
              }}
            >
              Abwesend
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function AddCustomerDialog({
  open,
  onOpenChange,
  customers,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: EligibleCustomer[];
  onAdd: (customer: EligibleCustomer) => void;
}) {
  const [search, setSearch] = useState("");

  const filtered = customers.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSearch("");
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Kunde hinzufügen</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Input placeholder="Suche nach Name…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="max-h-80 overflow-y-auto space-y-1">
            {customers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                Keine weiteren Kunden mit aktivem Abo oder aktiver Buchung verfügbar.
              </p>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Keine Kunden gefunden.</p>
            ) : (
              filtered.map((customer) => (
                <div key={customer.id} className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm">
                  <p className="font-medium">{customer.name}</p>
                  <Button size="sm" onClick={() => onAdd(customer)}>
                    Hinzufügen
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

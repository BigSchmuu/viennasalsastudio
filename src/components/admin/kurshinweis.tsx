import Link from "next/link";
import { weekdayLabel } from "@/lib/constants/weekdays";
import { cn } from "@/lib/utils";

/**
 * Ein Kursname, der sagt, welcher Kurs gemeint ist (PROJ-112).
 *
 * Kurse tragen manchmal denselben Namen — derselbe Kurs an zwei Tagen, zwei
 * Staffeln. Steht so ein Name allein in einer Zeile, auf deren Grundlage etwas
 * entschieden wird (ein Abo anlegen, eine Miete eintragen, einen Kurs
 * beurteilen), dann ist er zu wenig. Deshalb stehen Wochentag, Beginn und Raum
 * klein darunter, und der Name führt in die Kursverwaltung.
 *
 * **Neuer Tab, und zwar als echter Link.** Alle drei Einsatzorte sind Stellen,
 * an denen man nachsieht und zurückkommt — im Bestätigen-Dialog würde ein
 * Wechsel im selben Tab die halb ausgefüllte Eingabe mitnehmen.
 *
 * **Kein Link ohne Ziel:** Fehlt die Kennung, gibt es den Kurs nicht mehr
 * (eine Kostenzeile, die ihn überlebt hat — PROJ-110, BUG-3). Dann bleibt der
 * Name Text.
 */

export type Kursangaben = {
  wochentag?: number | null;
  /** Wie die Datenbank sie liefert: „19:00:00“. */
  beginn?: string | null;
  raum?: string | null;
};

/**
 * Die Unterscheidungsangaben als eine Zeile — oder `null`, wenn keine davon
 * bekannt ist.
 *
 * Es steht nur da, was bekannt ist. Ein Kurs ohne Stundenplanzeile hat keinen
 * Wochentag, und das ist kein Fehler (PROJ-110): Dann soll die Zeile schweigen
 * und nicht „— · — · Saal 1“ behaupten.
 */
export function kursangabenText({ wochentag, beginn, raum }: Kursangaben): string | null {
  const teile: string[] = [];
  if (wochentag !== null && wochentag !== undefined) teile.push(weekdayLabel(wochentag));
  // Die Datenbank liefert „19:00:00“; die Sekunden sagen hier nichts.
  if (beginn) teile.push(beginn.slice(0, 5));
  if (raum) teile.push(raum);
  return teile.length > 0 ? teile.join(" · ") : null;
}

/** Die Adresse, die den Kurs in der Verwaltung zeigt und hervorhebt. */
export function kursAdresse(kursId: string): string {
  // Zweimal die Kennung: als Angabe für die Seite (Hervorhebung und Hinweis,
  // wenn es den Kurs nicht gibt) und als Sprungmarke, damit der Browser das
  // Scrollen selbst übernimmt.
  return `/admin/kurse?kurs=${kursId}#kurs-${kursId}`;
}

export function Kurshinweis({
  kursId,
  name,
  wochentag,
  beginn,
  raum,
  className,
}: Kursangaben & {
  /** `null` = den Kurs gibt es nicht mehr; dann kein Link. */
  kursId: string | null;
  name: string;
  className?: string;
}) {
  const angaben = kursangabenText({ wochentag, beginn, raum });

  const inhalt = (
    <>
      <span className={kursId ? "underline underline-offset-2" : undefined}>{name}</span>
      {angaben && (
        <span className="block text-xs font-normal text-muted-foreground">{angaben}</span>
      )}
    </>
  );

  if (!kursId) return <span className={className}>{inhalt}</span>;

  return (
    <Link
      href={kursAdresse(kursId)}
      target="_blank"
      rel="noreferrer"
      title={`${name} in der Kursverwaltung ansehen (neuer Tab)`}
      /* Der ganze Block ist die Tippfläche, nicht nur die Namenszeile — und
         mindestens 44 px hoch, auch wenn die Angabenzeile fehlt (Projektnorm). */
      className={cn("inline-flex min-h-11 flex-col justify-center py-1", className)}
    >
      {inhalt}
    </Link>
  );
}

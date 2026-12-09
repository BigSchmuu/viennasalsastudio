import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { occurrencesBetween, type Ferienzeitraum } from "@/lib/scheduling/dates";
import { kurszeitraum } from "@/lib/scheduling/ferien";
import { kostenFuerTermine, type Kostensatz, type Kurskosten } from "./kurskosten";
import type { Ausgabenart, Ausgabenposten } from "./ausgaben";

type Client = SupabaseClient<Database>;

/**
 * PROJ-110: Die Lesestellen des Finanzueberblicks.
 *
 * Jede wirft bei einem Lesefehler, statt eine leere Liste zurueckzugeben. Eine
 * leere Liste saehe hier aus wie „keine Ausgaben" oder „keine Termine" — und
 * ein Ergebnis, das viel zu gut aussieht, wird geglaubt. Dieselbe Regel wie in
 * `src/lib/barzahlungen/laden.ts` (PROJ-109).
 */

export type Kategorie = {
  id: string;
  name: string;
  /** 'miete' oder 'honorar' — die beiden gerechneten Kategorien. */
  role: string | null;
  active: boolean;
  sortOrder: number;
};

export type AusgabenZeile = Ausgabenposten & { notiz: string | null };

export type KursTermine = {
  kursId: string;
  name: string;
  /** Alle Termine im geladenen Fenster, chronologisch. */
  termine: string[];
  saetze: Kostensatz[];
};

export type KursZeile = Kurskosten & {
  kursId: string;
  name: string;
  /** Hat der Kurs ueberhaupt einen Satz hinterlegt? */
  hatSaetze: boolean;
};

export async function ladeKategorien(supabase: Client): Promise<Kategorie[]> {
  const { data, error } = await supabase
    .from("expense_categories")
    .select("id, name, role, active, sort_order")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Ausgabenkategorien nicht lesbar", error);
    throw new Error("Die Ausgabenkategorien konnten nicht geladen werden");
  }

  return (data ?? []).map((k) => ({
    id: k.id,
    name: k.name,
    role: k.role,
    active: k.active,
    sortOrder: k.sort_order,
  }));
}

export async function ladeAusgaben(supabase: Client): Promise<AusgabenZeile[]> {
  // Alle Posten, nicht die des Zeitraums: Ein monatlicher Posten ist eine
  // Regel, und ob sie in den Zeitraum faellt, entscheidet
  // `faelligkeitenImZeitraum` — nicht eine Datumsbedingung in der Abfrage.
  const { data, error } = await supabase
    .from("expenses")
    .select("id, category_id, amount, note, kind, due_on, valid_from, valid_to, due_day")
    .limit(5000);

  if (error) {
    console.error("Ausgaben nicht lesbar", error);
    throw new Error("Die Ausgaben konnten nicht geladen werden");
  }

  return (data ?? []).map((a) => ({
    id: a.id,
    kategorieId: a.category_id,
    betrag: Number(a.amount),
    art: a.kind as Ausgabenart,
    faelligAm: a.due_on,
    gueltigAb: a.valid_from,
    gueltigBis: a.valid_to,
    faelligTag: a.due_day,
    notiz: a.note,
  }));
}

/** Die Kostensaetze aller Kurse, je Kurs absteigend nach „gueltig ab". */
export async function ladeKostensaetze(
  supabase: Client
): Promise<Map<string, (Kostensatz & { id: string })[]>> {
  const { data, error } = await supabase
    .from("course_costs")
    .select("id, course_id, rent, fee, valid_from, valid_to")
    .order("valid_from", { ascending: false })
    .limit(5000);

  if (error) {
    console.error("Kurskosten nicht lesbar", error);
    throw new Error("Die Kurskosten konnten nicht geladen werden");
  }

  const jeKurs = new Map<string, (Kostensatz & { id: string })[]>();
  for (const z of data ?? []) {
    const satz = {
      id: z.id,
      gueltigAb: z.valid_from,
      gueltigBis: z.valid_to,
      miete: Number(z.rent),
      honorar: Number(z.fee),
    };
    const liste = jeKurs.get(z.course_id);
    if (liste) liste.push(satz);
    else jeKurs.set(z.course_id, [satz]);
  }
  return jeKurs;
}

/**
 * Die Ferien — hier mit eigener Lesestelle und nicht ueber `ladeFerien`.
 *
 * `ladeFerien` gibt bei einem Fehler eine leere Liste zurueck; im Stundenplan
 * ist das die vorsichtige Richtung (ein Termin zu viel angezeigt). Hier waere
 * es die gefaehrliche: Jeder Ferientermin wuerde Miete und Honorar kosten, die
 * nie angefallen sind.
 */
async function ladeFerienStreng(supabase: Client): Promise<Ferienzeitraum[]> {
  const { data, error } = await supabase
    .from("studio_holidays")
    .select("starts_on, ends_on")
    .order("starts_on", { ascending: true });

  if (error) {
    console.error("Ferien nicht lesbar", error);
    throw new Error("Die Ferien konnten nicht geladen werden");
  }

  return (data ?? []).map((f) => ({ von: f.starts_on, bis: f.ends_on }));
}

/**
 * Die Termine aller Kurse im Fenster, samt ihrer Kostensaetze.
 *
 * Geladen wird das ganze Fenster auf einmal — auch das des Verlaufsgraphen.
 * Ein Balken rechnet dann nur noch mit den Terminen, die in ihn fallen, statt
 * dieselbe Abfrage zwoelf Mal zu stellen.
 */
export async function ladeKursTermine(
  supabase: Client,
  von: string,
  bis: string
): Promise<KursTermine[]> {
  const [kurseRes, saetze, ferien] = await Promise.all([
    supabase
      .from("courses")
      .select(
        "id, name, runs_from, runs_until, course_schedule(weekday, course_schedule_pauses(pause_date))"
      )
      .order("name", { ascending: true })
      .limit(1000),
    ladeKostensaetze(supabase),
    ladeFerienStreng(supabase),
  ]);

  if (kurseRes.error) {
    console.error("Kurse nicht lesbar", kurseRes.error);
    throw new Error("Die Kurse konnten nicht geladen werden");
  }

  return (kurseRes.data ?? []).map((kurs) => {
    const plan = kurs.course_schedule;
    // Ein Kurs ohne Stundenplanzeile hat keine Termine — und damit keine
    // Kosten je Termin. Er verschwindet nicht, er kostet nur nichts.
    const termine = plan
      ? occurrencesBetween(plan.weekday, {
          von,
          bis,
          pauseDates: plan.course_schedule_pauses.map((p) => p.pause_date),
          zeitraum: kurszeitraum(kurs),
          ferien,
        })
      : [];

    return {
      kursId: kurs.id,
      name: kurs.name,
      termine,
      saetze: saetze.get(kurs.id) ?? [],
    };
  });
}

/** Was die Kurse in einem Teil des geladenen Fensters gekostet haben. */
export function kostenImZeitraum(
  kurse: KursTermine[],
  von: string,
  bis: string
): KursZeile[] {
  return kurse.map((kurs) => {
    const termine = kurs.termine.filter((t) => t >= von && t <= bis);
    return {
      kursId: kurs.kursId,
      name: kurs.name,
      hatSaetze: kurs.saetze.length > 0,
      ...kostenFuerTermine(kurs.saetze, termine),
    };
  });
}

/** Miete und Honorar aller Kurse zusammen. */
export function kostenSumme(zeilen: KursZeile[]): { miete: number; honorar: number } {
  let miete = 0;
  let honorar = 0;
  for (const z of zeilen) {
    miete += z.miete;
    honorar += z.honorar;
  }
  return { miete, honorar };
}

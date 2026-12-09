import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;

/**
 * PROJ-110: Die Einnahmen eines Zeitraums, aus einer Quelle.
 *
 * Die Dashboard-Kachel, der Verlauf und der Finanzueberblick fragen dieselben
 * beiden Funktionen. Zwei Rechenwege waeren zwei Wahrheiten — und genau diesen
 * Zustand beendet das Feature: Die alte Kachel rechnete nur mit `invoices` und
 * zeigte damit weniger, als eingenommen wurde.
 *
 * Gezaehlt wird der Zahlungseingang. Zwei Posten laufen deshalb nur als
 * Hinweis mit und sind in `summe` nicht enthalten (`zaehlt = false` in der
 * Datenbank): verrechnetes Guthaben steckt schon in der kleineren Lastschrift,
 * und ein nicht ausgezahlter Storno wird zu Guthaben, das spaeter dasselbe tut.
 */

export const EINNAHMEARTEN = [
  "abo_lastschrift",
  "tickets",
  "sonstige_rechnungen",
  "barzahler",
  "showgruppe",
  "nachzahlungen",
  "rueckbuchungen",
  "stornos",
] as const;

export type Einnahmeart = (typeof EINNAHMEARTEN)[number];

/** Die zwei Zahlen der Dashboard-Kachel. */
export type Gruppen = {
  lastschrift: number;
  barzahlung: number;
};

export type Einnahmen = {
  jeArt: Map<string, number>;
  /** Hinweise, die nichts mindern (z. B. verrechnetes Guthaben). */
  hinweise: Map<string, number>;
  summe: number;
  gruppen: Gruppen;
};

export type EinnahmenJeKurs = {
  jeKurs: Map<string, number>;
  nichtKursbezogen: number;
  nichtZugeordnet: number;
};

/**
 * Die Zuordnung der Arten zu den zwei Zahlen der Kachel.
 *
 * Die Showgruppe zaehlt zur Barzahlung: Ihre Beitraege werden von Hand
 * vereinnahmt wie die Barzahlungen (Entscheidung des Betreibers). Die
 * Rueckbuchungen und Nachzahlungen gehoeren zur Lastschrift, weil sie dort
 * entstanden sind.
 */
const GRUPPE: Record<string, keyof Gruppen> = {
  abo_lastschrift: "lastschrift",
  tickets: "lastschrift",
  sonstige_rechnungen: "lastschrift",
  nachzahlungen: "lastschrift",
  rueckbuchungen: "lastschrift",
  stornos: "lastschrift",
  barzahler: "barzahlung",
  showgruppe: "barzahlung",
};

export function fasseArten(
  zeilen: { art: string; betrag: number | string | null; zaehlt: boolean }[]
): Einnahmen {
  const jeArt = new Map<string, number>();
  const hinweise = new Map<string, number>();
  const gruppen: Gruppen = { lastschrift: 0, barzahlung: 0 };
  let summe = 0;

  for (const zeile of zeilen) {
    const betrag = Number(zeile.betrag ?? 0);
    if (!zeile.zaehlt) {
      hinweise.set(zeile.art, (hinweise.get(zeile.art) ?? 0) + betrag);
      continue;
    }
    jeArt.set(zeile.art, (jeArt.get(zeile.art) ?? 0) + betrag);
    summe += betrag;
    const gruppe = GRUPPE[zeile.art];
    if (gruppe) gruppen[gruppe] += betrag;
  }

  return { jeArt, hinweise, summe, gruppen };
}

/**
 * Ein Lesefehler wirft. Eine leere Antwort saehe aus wie ein Monat ohne
 * Einnahmen — und ein Ergebnis, das viel zu schlecht ist, wuerde geglaubt.
 */
export async function ladeEinnahmen(
  supabase: Client,
  von: string,
  bis: string
): Promise<Einnahmen> {
  const { data, error } = await supabase.rpc("finanz_einnahmen_je_art", {
    p_von: von,
    p_bis: bis,
  });

  if (error) {
    console.error("finanz_einnahmen_je_art", error);
    throw new Error("Die Einnahmen konnten nicht geladen werden");
  }

  return fasseArten(data ?? []);
}

export function fasseKurse(
  zeilen: { kurs_id: string | null; zuordnung: string; betrag: number | string | null }[]
): EinnahmenJeKurs {
  const jeKurs = new Map<string, number>();
  let nichtKursbezogen = 0;
  let nichtZugeordnet = 0;

  for (const zeile of zeilen) {
    const betrag = Number(zeile.betrag ?? 0);
    if (zeile.zuordnung === "kurs" && zeile.kurs_id) {
      jeKurs.set(zeile.kurs_id, (jeKurs.get(zeile.kurs_id) ?? 0) + betrag);
    } else if (zeile.zuordnung === "nicht_zugeordnet") {
      nichtZugeordnet += betrag;
    } else if (zeile.zuordnung === "nicht_kursbezogen") {
      nichtKursbezogen += betrag;
    }
  }

  return { jeKurs, nichtKursbezogen, nichtZugeordnet };
}

export async function ladeEinnahmenJeKurs(
  supabase: Client,
  von: string,
  bis: string
): Promise<EinnahmenJeKurs> {
  const { data, error } = await supabase.rpc("finanz_einnahmen_je_kurs", {
    p_von: von,
    p_bis: bis,
  });

  if (error) {
    console.error("finanz_einnahmen_je_kurs", error);
    throw new Error("Die Einnahmen je Kurs konnten nicht geladen werden");
  }

  return fasseKurse(data ?? []);
}

/**
 * Die Tagessummen eines Zeitraums — die Grundlage des Verlaufsgraphen.
 *
 * Aus derselben inneren Funktion wie `ladeEinnahmen`. Ein eigener Rechenweg
 * fuer den Graphen waere eine zweite Wahrheit: Der Graph wuerde dann eine
 * andere Geschichte erzaehlen als die Kachel darueber.
 */
export async function ladeEinnahmenJeTag(
  supabase: Client,
  von: string,
  bis: string
): Promise<Map<string, number>> {
  const { data, error } = await supabase.rpc("finanz_einnahmen_je_tag", {
    p_von: von,
    p_bis: bis,
  });

  if (error) {
    console.error("finanz_einnahmen_je_tag", error);
    throw new Error("Der Einnahmenverlauf konnte nicht geladen werden");
  }

  const jeTag = new Map<string, number>();
  for (const zeile of data ?? []) {
    jeTag.set(zeile.datum, (jeTag.get(zeile.datum) ?? 0) + Number(zeile.betrag ?? 0));
  }
  return jeTag;
}

/**
 * Die Tagessummen auf Balken verteilt. Ein Balken ohne Bewegung ist 0 und
 * fehlt nicht — eine Luecke im Graphen waere eine andere Aussage als eine Null.
 */
export function summeImZeitraum(
  jeTag: Map<string, number>,
  von: string,
  bis: string
): number {
  let summe = 0;
  for (const [tag, betrag] of jeTag) {
    if (tag >= von && tag <= bis) summe += betrag;
  }
  return summe;
}

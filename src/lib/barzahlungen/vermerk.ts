/**
 * Der Zahlungsvermerk in der Anwesenheitsliste (PROJ-109).
 *
 * Die Lehrkraft sieht am Kursabend zwanzig Namen zum Abhaken. Welche davon bar
 * zahlen, stand nirgends — `get_course_participants` weiß nichts über Geld —,
 * und nach dem Zyklusabschluss enthielt die Barzahler-Liste darunter nur noch
 * die Schuldner. Zwanzig Namen oben, drei unten, und kein Zusammenhang.
 *
 * Hier entsteht die Verbindung: je Name ein Wort darüber, wie sein Zyklus
 * steht.
 *
 * **Die Anzeige rechnet, das Archiv schreibt.** Alles unten ist aus Zahltagen
 * und Zeiträumen abgeleitet, nichts davon ist gespeichert. Bleibt der
 * nächtliche Lauf einmal aus, fehlt eine Archivzeile — der Vermerk bleibt
 * richtig. Umgekehrt zeigte ein ausgefallener Lauf der Lehrkraft Unwahrheiten
 * an, und zwar dort, wo es um Geld geht.
 *
 * Vier Zustände, und die Unterscheidung von „offen" und „nichts erfasst" ist
 * der Grund, warum es vier sind: Solange der Stammsatz dünn ist (der Betreiber
 * hat sich gegen ein Massen-Nachtragen entschieden), hat die Mehrheit noch
 * keinen Eintrag. Die halbe Liste rot zu färben hieße, die echten Rückstände
 * darin zu verstecken.
 */

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

/** Unter einem Cent ist bezahlt. Sonst entscheidet eine Rundung über „offen". */
const CENT = 0.005;

function runde(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/** Was die Datenbank je Abo über den Zahlungsstand sagt (`get_course_payment_state`). */
export type Zahlungsstand = {
  kundeId: string;
  aboId: string;
  /** Hat nie ein Mandat erteilt. Ein widerrufenes heißt Lastschrift, nicht Bar. */
  zahltBar: boolean;
  istFlatrate: boolean;
  /** Steht für den laufenden Zyklus ein Betrag auf der Barzahler-Liste? */
  hatEintrag: boolean;
  /** Der eingetragene Betrag — `null`, solange keiner eingetragen ist. */
  betrag: number | null;
  /** Was davon im laufenden Zyklus bezahlt wurde. */
  bezahlt: number | null;
  /** Was im vorigen Zyklus geschuldet wurde — `null`, wenn er dort nicht auf der Liste stand. */
  betragVorher: number | null;
  /** Was im vorigen Zyklus gezahlt wurde. */
  bezahltVorher: number | null;
};

/** Die Zeiträume, in denen gerechnet wird — für alle Zeilen dieselben. */
export type Zyklusfenster = {
  von: string | null;
  bis: string | null;
  vorherVon: string | null;
  vorherBis: string | null;
};

export type VermerkArt = "bezahlt" | "offen" | "nichts-erfasst" | "zwei-zyklen";

export type Vermerk = {
  art: VermerkArt;
  /** Was im laufenden Zyklus noch fehlt. */
  offen: number;
  /**
   * Was aus dem vorigen Zyklus offen blieb — **daneben**, nie im Betrag
   * (Festlegung aus PROJ-98). Eine Zahl aus zwei Zyklen ist beim Kassieren
   * nicht mehr auseinanderzunehmen.
   */
  offenVorher: number;
};

/**
 * Der Vermerk zu einem Zahlungsstand.
 *
 * Die Reihenfolge der Prüfungen ist die Rangfolge der Dringlichkeit:
 *
 * 1. **Zwei Zyklen ohne jede Zahlung** schlägt alles — das ist der Fall, den der
 *    Betreiber sehen wollte, bevor daraus zwei Monate werden. Er setzt voraus,
 *    dass im vorigen Zyklus wirklich etwas geschuldet war; das weiß allein das
 *    Archiv, und ohne Archivzeile gibt es diesen Vermerk nicht. Lieber eine
 *    Warnung einen Tag später als eine erfundene Schuld.
 * 2. **Nichts erfasst** — kein Eintrag, also schuldet er für diesen Zyklus
 *    nichts. Ein milder Hinweis, kein Rückstand.
 * 3. **Offen**, mit dem Betrag.
 * 4. **Bezahlt.**
 */
export function vermerk(stand: Zahlungsstand): Vermerk {
  const bezahlt = stand.bezahlt ?? 0;
  const offen = stand.hatEintrag ? Math.max(0, runde((stand.betrag ?? 0) - bezahlt)) : 0;
  const offenVorher = Math.max(
    0,
    runde((stand.betragVorher ?? 0) - (stand.bezahltVorher ?? 0))
  );

  const nichtsGezahlt = bezahlt <= CENT && (stand.bezahltVorher ?? 0) <= CENT;
  if (offenVorher > CENT && nichtsGezahlt) {
    return { art: "zwei-zyklen", offen, offenVorher };
  }

  if (!stand.hatEintrag) return { art: "nichts-erfasst", offen: 0, offenVorher };
  if (offen > CENT) return { art: "offen", offen, offenVorher };
  return { art: "bezahlt", offen: 0, offenVorher };
}

/**
 * Was am Namen steht.
 *
 * Kurz, weil es neben zwanzig anderen steht — und so formuliert, dass eine
 * Lehrkraft es vor dem Kunden vorlesen könnte. Der Bildschirm am Kursabend wird
 * mitgelesen.
 */
export function vermerkText(v: Vermerk): string {
  switch (v.art) {
    case "bezahlt":
      return "bezahlt";
    case "offen":
      return `offen: ${EUR.format(v.offen)}`;
    case "nichts-erfasst":
      return "nichts erfasst";
    case "zwei-zyklen":
      return "offen: 2 Zyklen";
  }
}

/**
 * Je Kunde ein Zahlungsstand.
 *
 * Nötig, weil ein Mensch seit PROJ-88 mehrere Abos haben kann — ein Kursabo und
 * eine Flatrate etwa — und die Anwesenheitsliste je Name genau eine Zeile hat.
 * Gewählt wird das Abo, an dem für diesen Zyklus wirklich etwas hängt: zuerst
 * eines mit Eintrag, dann eines, das im vorigen Zyklus auf der Liste stand,
 * sonst das erste. Ein Abo ohne Eintrag neben einem mit Eintrag würde sonst
 * „nichts erfasst" an jemanden schreiben, der längst bezahlt hat.
 *
 * `zahltBar` ist davon unabhängig: Es ist eine Eigenschaft des Menschen, nicht
 * des Abos, und steht an jeder seiner Zeilen gleich.
 */
export function standJeKunde(staende: Zahlungsstand[]): Map<string, Zahlungsstand> {
  const nachKunde = new Map<string, Zahlungsstand>();

  for (const stand of staende) {
    const bisher = nachKunde.get(stand.kundeId);
    if (!bisher || rang(stand) > rang(bisher)) nachKunde.set(stand.kundeId, stand);
  }

  return nachKunde;
}

function rang(stand: Zahlungsstand): number {
  if (stand.hatEintrag) return 2;
  if (stand.betragVorher !== null) return 1;
  return 0;
}

/**
 * Teilt die Teilnehmer in die zwei Blöcke.
 *
 * Wer kein Abo hat — ein einmaliger Gast, eine Probestunde —, steht in keinem
 * der beiden: Er zahlt an der Tür und ist kein Barzahler im Sinne dieser
 * Liste. Er bleibt in der Matrix und bekommt keinen Vermerk.
 */
export function teileNachZahlungsart<T extends { customerId: string }>(
  zeilen: T[],
  staendeNachKunde: Map<string, Zahlungsstand>
): { lastschrift: T[]; barzahler: T[]; ohneAbo: T[] } {
  const lastschrift: T[] = [];
  const barzahler: T[] = [];
  const ohneAbo: T[] = [];

  for (const zeile of zeilen) {
    const stand = staendeNachKunde.get(zeile.customerId);
    if (!stand) ohneAbo.push(zeile);
    else if (stand.zahltBar) barzahler.push(zeile);
    else lastschrift.push(zeile);
  }

  return { lastschrift, barzahler, ohneAbo };
}

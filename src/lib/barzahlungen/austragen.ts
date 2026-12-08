/**
 * Die Rückfrage vor dem Austragen, und die Meldung danach (PROJ-109).
 *
 * Warum der Wortlaut hier steht und nicht im Dialog: Dieser Griff beendet einen
 * Kursplatz und verschickt eine Wartelisten-Zusage, die sich **nicht**
 * zurücknehmen lässt. Der Betreiber hat diesen Einwand gehört und sich dafür
 * entschieden — unter der Bedingung, dass die Rückfrage die Folge ausdrücklich
 * nennt. Ein Satz, von dem eine Entscheidung abhängt, gehört an eine Stelle, an
 * der er geprüft werden kann.
 *
 * Der zweite Grund ist eine Eigenheit, die beim Bauen des Backends auffiel:
 * **Bei einem kursgebundenen Abo ist der Kursplatz das Abo.** `course_members`
 * führt ein Kursabo, solange es aktiv ist; „Platz beenden, Abo stehen lassen"
 * ist kein Zustand, den es gibt. Für den häufigen Barzahler fallen „nur diesen
 * Kurs" und „hört ganz auf" also zusammen. Eine Wahl anzubieten, die es nicht
 * gibt, wäre schlimmer als keine Wahl: Die Lehrkraft glaubte, das Abo gerettet
 * zu haben.
 */

import type { Zahlungsstand } from "@/lib/barzahlungen/vermerk";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

/** Unter einem Cent ist nichts bezahlt. */
const CENT = 0.005;

/** Was eine Schaltfläche der Rückfrage tut. */
export type AustragenOption = {
  /** `ganz` kündigt zusätzlich das Abo. */
  wert: "kurs" | "ganz";
  schaltflaeche: string;
  /** Was **diese** Wahl bewirkt. */
  folgen: string[];
};

export type AustragenFrage = {
  titel: string;
  /** Gilt für jede Wahl — deshalb über den Schaltflächen und nicht an einer. */
  gemeinsam: string[];
  optionen: AustragenOption[];
  /**
   * Ein Hinweis, keine Sperre: Wer für den laufenden Zyklus schon gezahlt hat,
   * darf die restlichen Wochen kommen. Die Lehrkraft entscheidet, nicht dieser
   * Dialog (Festlegung vom 2026-12-08).
   */
  warnung: string | null;
};

/**
 * Die Rückfrage zu einem Barzahler.
 *
 * `stand` ist der Zahlungsstand aus `get_course_payment_state`. Fehlt er, gibt
 * es nichts zu fragen — dann steht dieser Mensch in keinem der beiden Blöcke
 * und hat auch keine Schaltfläche.
 */
export function austragenFrage(name: string, stand: Zahlungsstand): AustragenFrage {
  const bezahlt = stand.bezahlt ?? 0;
  const warnung =
    bezahlt > CENT
      ? `Für den laufenden Zyklus sind schon ${EUR.format(bezahlt)} bezahlt. Wer bezahlt hat, darf die restlichen Wochen kommen.`
      : null;

  // Gilt in jedem Fall. Die Warteliste steht hier im Konjunktiv, weil diese
  // Seite nicht weiß, ob jemand wartet — und ein „jemand rückt nach", das
  // nicht zutrifft, wäre genauso falsch wie ein verschwiegenes.
  const gemeinsam = [
    "Der Platz in diesem Kurs endet heute. Er steht dann nicht mehr in der Anwesenheitsliste.",
    "Steht jemand auf der Warteliste, bekommt er sofort eine Zusage. Die lässt sich nicht zurücknehmen.",
    "Erfasste Zahlungen bleiben erhalten, und das Archiv bleibt unverändert.",
  ];

  if (!stand.istFlatrate) {
    // Kursgebundenes Abo: keine Wahl, weil es keine gibt.
    return {
      titel: `${name} austragen?`,
      gemeinsam,
      optionen: [
        {
          wert: "kurs",
          schaltflaeche: "Austragen — Abo endet heute",
          folgen: [
            "Das Abo endet damit heute: Bei einem Kursabo ist der Kursplatz das Abo.",
            "Der Barzahler-Eintrag wird entfernt.",
          ],
        },
      ],
      warnung,
    };
  }

  // Flatrate oder Pass: Der Platz steht neben dem Abo, also gibt es wirklich
  // zwei Wege. Vorausgewählt der kleinere.
  return {
    titel: `${name} austragen?`,
    gemeinsam,
    optionen: [
      {
        wert: "kurs",
        schaltflaeche: "Nur diesen Kurs",
        folgen: [
          "Das Abo und die anderen Kurse bleiben.",
          "Der Barzahler-Eintrag bleibt stehen — es wird weiter gezahlt.",
        ],
      },
      {
        wert: "ganz",
        schaltflaeche: "Hört ganz auf",
        folgen: [
          "Das Abo wird zum Ende des laufenden Zyklus gekündigt.",
          "Der Barzahler-Eintrag wird entfernt.",
        ],
      },
    ],
    warnung,
  };
}

/** Was die Datenbank über den Vorgang zurückmeldet. */
export type AustragenErgebnis = {
  platzBeendet: boolean;
  eintragEntfernt: boolean;
  aboBeendet: boolean;
  aboEndetAm: string | null;
  nachgeruckt: number;
};

/**
 * Die Meldung nach dem Austragen — was wirklich geschehen ist.
 *
 * Nicht, was angefordert wurde: Trägt eine zweite Lehrkraft denselben Menschen
 * gleichzeitig aus, ist der Zustand schon erreicht, und das ist kein Defekt
 * (Edge Case „zwei Lehrkräfte gleichzeitig"). Die Meldung sagt dann, dass
 * nichts mehr zu tun war, statt einen Erfolg zu behaupten, den es nicht gab.
 */
export function austragenMeldung(name: string, e: AustragenErgebnis): string {
  const teile: string[] = [];

  if (e.platzBeendet) teile.push("Der Kursplatz hat heute geendet");
  if (e.eintragEntfernt) teile.push("der Barzahler-Eintrag ist entfernt");
  if (e.aboBeendet && e.aboEndetAm) {
    teile.push(`das Abo endet zum ${datumKurz(e.aboEndetAm)}`);
  }
  if (e.nachgeruckt === 1) teile.push("eine Person ist von der Warteliste nachgerückt");
  else if (e.nachgeruckt > 1) {
    teile.push(`${e.nachgeruckt} Personen sind von der Warteliste nachgerückt`);
  }

  if (teile.length === 0) {
    return `${name} war schon ausgetragen — es war nichts mehr zu tun.`;
  }

  // Der erste Teil groß, die übrigen mit Komma und „und" davor: ein Satz, kein
  // Protokoll. Die Lehrkraft liest das zwischen zwei Häkchen.
  const satz =
    teile.length === 1
      ? teile[0]
      : `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;

  return `${name} ist ausgetragen: ${satz}.`;
}

function datumKurz(datum: string): string {
  const [jahr, monat, tag] = datum.split("-");
  return `${tag}.${monat}.${jahr}`;
}

import { describe, it, expect } from "vitest";
import { austragenFrage, austragenMeldung } from "@/lib/barzahlungen/austragen";
import type { Zahlungsstand } from "@/lib/barzahlungen/vermerk";

/**
 * PROJ-109: Der Wortlaut der Rückfrage.
 *
 * Geprüft wird hier vor allem, was **nicht** dastehen darf: keine Wahl bei
 * einem kursgebundenen Abo, und kein verschwiegenes Nachrücken.
 */

function stand(teile: Partial<Zahlungsstand> = {}): Zahlungsstand {
  return {
    kundeId: "k1",
    aboId: "a1",
    zahltBar: true,
    istFlatrate: false,
    hatEintrag: true,
    betrag: 60,
    bezahlt: 0,
    betragVorher: null,
    bezahltVorher: null,
    ...teile,
  };
}

describe("austragenFrage", () => {
  it("bietet bei einem Kursabo keine Wahl, sondern sagt, dass das Abo heute endet", () => {
    const frage = austragenFrage("Bea Bar", stand({ istFlatrate: false }));

    expect(frage.optionen).toHaveLength(1);
    expect(frage.optionen[0].wert).toBe("kurs");
    // Der Satz, um den es geht: Der Kursplatz **ist** das Abo.
    expect(frage.optionen[0].folgen.join(" ")).toContain("Abo endet damit heute");
    expect(frage.optionen[0].schaltflaeche).toContain("Abo endet heute");
  });

  it("bietet bei einer Flatrate beide Wege, den kleineren zuerst", () => {
    const frage = austragenFrage("Flora Flat", stand({ istFlatrate: true }));

    expect(frage.optionen.map((o) => o.wert)).toEqual(["kurs", "ganz"]);
    expect(frage.optionen[0].schaltflaeche).toBe("Nur diesen Kurs");
    // Bei „nur dieser Kurs" bleibt der Eintrag — es wird weiter gezahlt.
    expect(frage.optionen[0].folgen.join(" ")).toContain("Eintrag bleibt stehen");
    expect(frage.optionen[1].folgen.join(" ")).toContain("Ende des laufenden Zyklus");
  });

  it("nennt das Nachrücken in jedem Fall", () => {
    for (const istFlatrate of [true, false]) {
      const frage = austragenFrage("Wer auch immer", stand({ istFlatrate }));
      const text = frage.gemeinsam.join(" ");
      expect(text).toContain("Warteliste");
      expect(text).toContain("nicht zurücknehmen");
    }
  });

  it("warnt, wenn für den laufenden Zyklus schon gezahlt wurde — ohne zu sperren", () => {
    const frage = austragenFrage("Bea Bar", stand({ bezahlt: 60 }));
    expect(frage.warnung).toContain("60,00");
    expect(frage.warnung).toContain("restlichen Wochen");
    // Die Schaltflächen bleiben, der Hinweis ist keine Sperre.
    expect(frage.optionen.length).toBeGreaterThan(0);
  });

  it("warnt nicht bei einer Zahlung von null", () => {
    expect(austragenFrage("Bea Bar", stand({ bezahlt: 0 })).warnung).toBeNull();
    expect(austragenFrage("Bea Bar", stand({ bezahlt: null })).warnung).toBeNull();
  });
});

describe("austragenMeldung", () => {
  it("nennt Platz, Eintrag und Nachrücken in einem Satz", () => {
    const text = austragenMeldung("Bea Bar", {
      platzBeendet: true,
      eintragEntfernt: true,
      aboBeendet: true,
      aboEndetAm: "2026-12-08",
      nachgeruckt: 1,
    });

    expect(text).toContain("Bea Bar ist ausgetragen");
    expect(text).toContain("Kursplatz hat heute geendet");
    expect(text).toContain("08.12.2026");
    expect(text).toContain("eine Person ist von der Warteliste nachgerückt");
  });

  it("verschweigt eine Warteliste, die sich nicht bewegt hat", () => {
    const text = austragenMeldung("Flora Flat", {
      platzBeendet: true,
      eintragEntfernt: false,
      aboBeendet: false,
      aboEndetAm: null,
      nachgeruckt: 0,
    });

    expect(text).not.toContain("Warteliste");
    expect(text).not.toContain("Eintrag");
  });

  it("sagt beim zweiten Mal, dass nichts mehr zu tun war", () => {
    const text = austragenMeldung("Bea Bar", {
      platzBeendet: false,
      eintragEntfernt: false,
      aboBeendet: false,
      aboEndetAm: null,
      nachgeruckt: 0,
    });

    // Kein Fehler, aber auch kein behaupteter Erfolg.
    expect(text).toContain("war schon ausgetragen");
  });

  it("zählt mehrere Nachgerückte", () => {
    const text = austragenMeldung("Flora Flat", {
      platzBeendet: true,
      eintragEntfernt: false,
      aboBeendet: false,
      aboEndetAm: null,
      nachgeruckt: 2,
    });
    expect(text).toContain("2 Personen sind von der Warteliste nachgerückt");
  });
});

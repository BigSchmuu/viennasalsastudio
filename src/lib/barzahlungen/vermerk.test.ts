import { describe, it, expect } from "vitest";
import {
  vermerk,
  vermerkText,
  standJeKunde,
  teileNachZahlungsart,
  type Zahlungsstand,
} from "./vermerk";

/**
 * PROJ-109: Der Zahlungsvermerk in der Anwesenheitsliste.
 *
 * Geprüft wird die Ableitung, nicht die Datenbank: Aus „was ist eingetragen"
 * und „was ist wann gezahlt" entsteht ein Wort am Namen. Die vier Zustände
 * müssen sich sauber trennen — „nichts erfasst" und „offen" zu verwechseln ist
 * der Fehler, der die halbe Liste rot färbt und die echten Rückstände darin
 * versteckt.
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

describe("vermerk", () => {
  it("nennt einen voll bezahlten Eintrag bezahlt", () => {
    const v = vermerk(stand({ bezahlt: 60 }));
    expect(v.art).toBe("bezahlt");
    expect(v.offen).toBe(0);
    expect(vermerkText(v)).toBe("bezahlt");
  });

  it("nennt den offenen Betrag, wenn etwas fehlt", () => {
    const v = vermerk(stand({ bezahlt: 20 }));
    expect(v.art).toBe("offen");
    expect(v.offen).toBe(40);
    expect(vermerkText(v)).toContain("40");
  });

  it("unterscheidet „nichts erfasst“ von einem offenen Betrag", () => {
    const v = vermerk(stand({ hatEintrag: false, betrag: null, bezahlt: null }));
    expect(v.art).toBe("nichts-erfasst");
    // Kein Eintrag heißt: für diesen Zyklus schuldet er nichts. Eine Zahl hier
    // wäre eine erfundene Schuld.
    expect(v.offen).toBe(0);
    expect(vermerkText(v)).toBe("nichts erfasst");
  });

  it("hebt hervor, wenn in beiden Zyklen nichts gezahlt wurde", () => {
    const v = vermerk(stand({ bezahlt: 0, betragVorher: 60, bezahltVorher: 0 }));
    expect(v.art).toBe("zwei-zyklen");
    expect(v.offenVorher).toBe(60);
    expect(vermerkText(v)).toBe("offen: 2 Zyklen");
  });

  it("stellt den Rest aus dem vorigen Zyklus neben den laufenden Stand, nie darin", () => {
    // Im vorigen 20 € offen geblieben, diesen Zyklus bezahlt.
    const v = vermerk(stand({ bezahlt: 60, betragVorher: 60, bezahltVorher: 40 }));
    expect(v.art).toBe("bezahlt");
    expect(v.offen).toBe(0);
    expect(v.offenVorher).toBe(20);
  });

  it("macht aus einer Zahlung im vorigen Zyklus keinen Zwei-Zyklen-Vermerk", () => {
    const v = vermerk(stand({ bezahlt: 0, betragVorher: 60, bezahltVorher: 60 }));
    expect(v.art).toBe("offen");
    expect(v.offenVorher).toBe(0);
  });

  it("vergibt ohne vorigen Zyklus nur den Stand des laufenden", () => {
    const v = vermerk(stand({ bezahlt: 0, betragVorher: null, bezahltVorher: null }));
    expect(v.art).toBe("offen");
    expect(v.offenVorher).toBe(0);
  });

  it("zählt einen halben Cent als bezahlt", () => {
    const v = vermerk(stand({ betrag: 60, bezahlt: 59.998 }));
    expect(v.art).toBe("bezahlt");
  });
});

describe("standJeKunde", () => {
  it("nimmt bei zwei Abos das mit Eintrag", () => {
    const karte = standJeKunde([
      stand({ aboId: "flat", hatEintrag: false, betrag: null, bezahlt: null, istFlatrate: true }),
      stand({ aboId: "kurs", hatEintrag: true, betrag: 60, bezahlt: 60 }),
    ]);
    expect(karte.get("k1")?.aboId).toBe("kurs");
  });

  it("nimmt ohne Eintrag das, das im vorigen Zyklus auf der Liste stand", () => {
    const karte = standJeKunde([
      stand({ aboId: "neu", hatEintrag: false, betrag: null, bezahlt: null }),
      stand({ aboId: "alt", hatEintrag: false, betrag: null, bezahlt: null, betragVorher: 60, bezahltVorher: 0 }),
    ]);
    expect(karte.get("k1")?.aboId).toBe("alt");
  });
});

describe("teileNachZahlungsart", () => {
  it("trennt Lastschrift, Barzahler und Teilnehmer ohne Abo", () => {
    const staende = standJeKunde([
      stand({ kundeId: "bar", aboId: "a1", zahltBar: true }),
      stand({ kundeId: "last", aboId: "a2", zahltBar: false }),
    ]);

    const { lastschrift, barzahler, ohneAbo } = teileNachZahlungsart(
      [{ customerId: "bar" }, { customerId: "last" }, { customerId: "gast" }],
      staende
    );

    expect(barzahler.map((z) => z.customerId)).toEqual(["bar"]);
    expect(lastschrift.map((z) => z.customerId)).toEqual(["last"]);
    // Ein Einmal-Gast zahlt an der Tür und ist kein Barzahler im Sinne dieser
    // Liste — er bleibt in der Matrix und bekommt keinen Vermerk.
    expect(ohneAbo.map((z) => z.customerId)).toEqual(["gast"]);
  });
});

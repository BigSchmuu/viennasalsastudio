import { describe, expect, it } from "vitest";
import {
  RABATTART_VORGABE,
  gutscheinNochGueltig,
  introMerker,
  istRabattart,
  rabattartLabel,
  rabattartWerte,
  zuRabattart,
} from "./rabattart";

describe("Rabattart", () => {
  it("kennt genau zwei Werte", () => {
    expect(rabattartWerte).toEqual(["permanent", "first_charge"]);
  });

  it("ist im Zweifel dauerhaft — so haben Bestandscodes immer gewirkt", () => {
    expect(RABATTART_VORGABE).toBe("permanent");
    expect(zuRabattart(null)).toBe("permanent");
    expect(zuRabattart(undefined)).toBe("permanent");
    expect(zuRabattart("quatsch")).toBe("permanent");
    expect(zuRabattart("first_charge")).toBe("first_charge");
  });

  it("erkennt gültige Arten", () => {
    expect(istRabattart("permanent")).toBe(true);
    expect(istRabattart("first_charge")).toBe(true);
    expect(istRabattart("erste")).toBe(false);
    expect(istRabattart(7)).toBe(false);
  });

  it("hat für jede Art eine Aufschrift", () => {
    expect(rabattartLabel("permanent")).toBe("Dauerrabatt");
    expect(rabattartLabel("first_charge")).toBe("Nur erste Abbuchung");
  });
});

describe("introMerker", () => {
  it("merkt den regulären Preis, wenn der Gutschein nur die erste Abbuchung senkt", () => {
    expect(introMerker({ art: "first_charge", preis: 48, regulaerPreis: 60 })).toEqual({
      introPreis: 48,
      regulaerPreis: 60,
    });
  });

  it("merkt nichts bei einem Dauerrabatt", () => {
    expect(introMerker({ art: "permanent", preis: 48, regulaerPreis: 60 })).toBeNull();
  });

  it("merkt nichts ohne eingelösten Gutschein", () => {
    expect(introMerker({ art: null, preis: 48, regulaerPreis: 60 })).toBeNull();
  });

  it("merkt nichts, wenn der reguläre Preis unbekannt ist", () => {
    expect(introMerker({ art: "first_charge", preis: 48, regulaerPreis: null })).toBeNull();
  });

  it("merkt nichts, wenn die Verwaltung genau den regulären Preis einträgt", () => {
    expect(introMerker({ art: "first_charge", preis: 60, regulaerPreis: 60 })).toBeNull();
  });

  it("merkt nichts bei einem Unterschied unter einem Cent", () => {
    expect(introMerker({ art: "first_charge", preis: 59.999, regulaerPreis: 60 })).toBeNull();
  });

  it("merkt einen Unterschied von einem Cent", () => {
    expect(introMerker({ art: "first_charge", preis: 59.99, regulaerPreis: 60 })).toEqual({
      introPreis: 59.99,
      regulaerPreis: 60,
    });
  });

  it("merkt nichts, wenn der eingetragene Preis über dem regulären liegt", () => {
    expect(introMerker({ art: "first_charge", preis: 70, regulaerPreis: 60 })).toBeNull();
  });

  it("merkt auch einen Rabatt auf null", () => {
    expect(introMerker({ art: "first_charge", preis: 0, regulaerPreis: 60 })).toEqual({
      introPreis: 0,
      regulaerPreis: 60,
    });
  });

  it("merkt nichts bei einem unbrauchbaren Preis", () => {
    expect(introMerker({ art: "first_charge", preis: Number.NaN, regulaerPreis: 60 })).toBeNull();
  });
});

describe("gutscheinNochGueltig", () => {
  const HEUTE = "2026-12-10";
  const gilt = { active: true, expires_at: null, max_redemptions: 5, redemption_count: 0 };

  it("gilt ohne Ablaufdatum und mit freien Einlösungen", () => {
    expect(gutscheinNochGueltig(gilt, HEUTE)).toBe(true);
  });

  it("gilt nicht, wenn er stillgelegt ist", () => {
    expect(gutscheinNochGueltig({ ...gilt, active: false }, HEUTE)).toBe(false);
  });

  it("gilt am Ablauftag noch", () => {
    // Der letzte Tag gehört dem Kunden. Ein „bis“ schließt ein.
    expect(gutscheinNochGueltig({ ...gilt, expires_at: HEUTE }, HEUTE)).toBe(true);
  });

  it("gilt am Tag danach nicht mehr", () => {
    expect(gutscheinNochGueltig({ ...gilt, expires_at: "2026-12-09" }, HEUTE)).toBe(false);
  });

  it("gilt nicht mehr, wenn alle Einlösungen verbraucht sind", () => {
    expect(gutscheinNochGueltig({ ...gilt, redemption_count: 5 }, HEUTE)).toBe(false);
  });

  it("gilt bei der letzten freien Einlösung noch", () => {
    expect(gutscheinNochGueltig({ ...gilt, redemption_count: 4 }, HEUTE)).toBe(true);
  });

  it("gilt nach einer Einlösung weiter, solange welche frei sind", () => {
    // Genau der Fall aus BUG-1: Zwei Anfragen, ein Code. Nach der ersten
    // Bestätigung steht der Code auf 1 von 5 — er gilt weiter, also sagt der
    // Dialog bei der zweiten Anfrage wieder einen Merker zu. Und seit der
    // Behebung entsteht er auch.
    expect(gutscheinNochGueltig({ ...gilt, redemption_count: 1 }, HEUTE)).toBe(true);
  });
});

import { describe, it, expect } from "vitest";
import { vorlauf, VORLAUF_SCHWELLE_TAGE } from "./vorlauf";

describe("PROJ-107: Reicht der Vorlauf der eingetragenen Zyklen?", () => {
  it("schweigt, solange mehr als vier Wochen Vorlauf bleiben", () => {
    expect(vorlauf("2027-03-01", "2027-01-01")).toBeNull();
  });

  it("schweigt genau an der Schwelle", () => {
    // 28 Tage Vorlauf sind genug: Der Betreiber hat einen vollen Zyklus Zeit.
    expect(vorlauf("2027-01-29", "2027-01-01")).toBeNull();
  });

  it("warnt einen Tag unter der Schwelle", () => {
    expect(vorlauf("2027-01-28", "2027-01-01")).toEqual({
      art: "knapp",
      ende: "2027-01-28",
      tage: 27,
    });
  });

  it("warnt, wenn der Zyklus heute endet", () => {
    expect(vorlauf("2027-01-01", "2027-01-01")).toEqual({
      art: "knapp",
      ende: "2027-01-01",
      tage: 0,
    });
  });

  it("nennt die Lücke, wenn der letzte Zyklus vorbei ist", () => {
    // Nicht „-3 Tage Vorlauf": Das ist eine andere Lage, und sie ist die
    // dringendere. Die Tage werden positiv gezählt, als Vergangenheit.
    expect(vorlauf("2026-12-29", "2027-01-01")).toEqual({
      art: "luecke",
      ende: "2026-12-29",
      tage: 3,
    });
  });

  it("nennt den Kaltstart, wenn gar kein Zyklus eingetragen ist", () => {
    expect(vorlauf(null, "2027-01-01")).toEqual({ art: "keiner" });
  });

  it("rechnet über einen Monats- und Jahreswechsel richtig", () => {
    // Der echte erste Zyklus des Studios endet am 10.01.2027. Genau 28 Tage
    // davor ist der 13.12.2026 — da schweigt der Hinweis noch, einen Tag
    // später steht er. Nachgerechnet, nicht geschätzt: 18 Tage im Dezember
    // und 10 im Januar.
    expect(vorlauf("2027-01-10", "2026-12-13")).toBeNull();
    expect(vorlauf("2027-01-10", "2026-12-14")).toEqual({
      art: "knapp",
      ende: "2027-01-10",
      tage: 27,
    });
  });

  it("hält die Schwelle bei vier Wochen", () => {
    // Die Zahl steht an einer Stelle. Ändert sie sich, soll das auffallen und
    // nicht in zwei Texten auseinanderlaufen.
    expect(VORLAUF_SCHWELLE_TAGE).toBe(28);
  });
});

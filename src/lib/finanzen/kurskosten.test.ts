import { describe, it, expect } from "vitest";
import { satzAm, kostenFuerTermine, type Kostensatz } from "@/lib/finanzen/kurskosten";

const alt: Kostensatz = {
  gueltigAb: "2026-01-01",
  gueltigBis: "2026-02-28",
  miete: 25,
  honorar: 60,
};
const neu: Kostensatz = {
  gueltigAb: "2026-03-01",
  gueltigBis: null,
  miete: 25,
  honorar: 70,
};

describe("satzAm", () => {
  it("findet den Satz, der an diesem Tag galt", () => {
    expect(satzAm([alt, neu], "2026-02-10")?.honorar).toBe(60);
    expect(satzAm([alt, neu], "2026-03-10")?.honorar).toBe(70);
  });

  it("gibt null zurueck, wenn kein Satz gilt", () => {
    expect(satzAm([alt, neu], "2025-12-31")).toBeNull();
    expect(satzAm([], "2026-02-10")).toBeNull();
  });

  it("zaehlt den letzten Gueltigkeitstag noch mit", () => {
    expect(satzAm([alt], "2026-02-28")?.honorar).toBe(60);
    expect(satzAm([alt], "2026-03-01")).toBeNull();
  });
});

describe("kostenFuerTermine", () => {
  it("multipliziert den Satz mit den Terminen", () => {
    const kosten = kostenFuerTermine([alt], ["2026-02-03", "2026-02-10", "2026-02-17"]);
    expect(kosten.miete).toBe(75);
    expect(kosten.honorar).toBe(180);
    expect(kosten.termine).toBe(3);
    expect(kosten.termineOhneSatz).toBe(0);
  });

  it("rechnet je Termin mit dem Satz, der damals galt", () => {
    // Eine Honorarerhoehung zum 1. Maerz darf den Februar nicht aendern.
    const kosten = kostenFuerTermine([alt, neu], ["2026-02-24", "2026-03-03"]);
    expect(kosten.honorar).toBe(130);
  });

  it("zaehlt Termine ohne Satz, statt sie mit 0 zu verrechnen", () => {
    // Der gefaehrliche Fall: ohne diese Zahl saehe der Kurs kostenlos aus.
    const kosten = kostenFuerTermine([neu], ["2026-02-24", "2026-03-03"]);
    expect(kosten.honorar).toBe(70);
    expect(kosten.termineOhneSatz).toBe(1);
  });

  it("ist ohne Termine null, ohne einen fehlenden Satz zu melden", () => {
    // Eine Ferienwoche: kein Termin, keine Kosten, kein Hinweis.
    const kosten = kostenFuerTermine([alt], []);
    expect(kosten.miete).toBe(0);
    expect(kosten.honorar).toBe(0);
    expect(kosten.termineOhneSatz).toBe(0);
  });
});

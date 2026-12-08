import { describe, it, expect } from "vitest";
import {
  beruehrteMonate,
  faelligkeitenImZeitraum,
  ausgabenJeKategorie,
  ausgabenSumme,
  type Ausgabenposten,
} from "@/lib/finanzen/ausgaben";

function monatlich(teil: Partial<Ausgabenposten> = {}): Ausgabenposten {
  return {
    id: "p1",
    kategorieId: "k-miete",
    betrag: 1200,
    art: "monatlich",
    faelligAm: null,
    gueltigAb: "2026-01-01",
    gueltigBis: null,
    faelligTag: 1,
    ...teil,
  };
}

function einmalig(teil: Partial<Ausgabenposten> = {}): Ausgabenposten {
  return {
    id: "p2",
    kategorieId: "k-werbung",
    betrag: 80,
    art: "einmalig",
    faelligAm: "2026-02-14",
    gueltigAb: null,
    gueltigBis: null,
    faelligTag: null,
    ...teil,
  };
}

describe("beruehrteMonate", () => {
  it("nennt jeden Monat zwischen Anfang und Ende", () => {
    expect(beruehrteMonate("2026-01-15", "2026-03-02")).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
  });

  it("geht ueber den Jahreswechsel", () => {
    expect(beruehrteMonate("2026-12-01", "2027-01-31")).toEqual(["2026-12", "2027-01"]);
  });

  it("gibt bei verdrehtem Zeitraum nichts zurueck", () => {
    expect(beruehrteMonate("2026-03-01", "2026-02-01")).toEqual([]);
  });
});

describe("faelligkeitenImZeitraum", () => {
  it("zaehlt einen monatlichen Posten einmal je Monat", () => {
    expect(faelligkeitenImZeitraum(monatlich(), "2026-01-01", "2026-03-31")).toEqual([
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
    ]);
  });

  it("zaehlt einen beendeten Posten nach dem Ende nicht mehr", () => {
    const posten = monatlich({ gueltigBis: "2026-03-31" });
    expect(faelligkeitenImZeitraum(posten, "2026-04-01", "2026-04-30")).toEqual([]);
  });

  it("zaehlt nicht, wenn der Faelligkeitstag ausserhalb des Zeitraums liegt", () => {
    // Der Zeitraum 10. bis 20. enthaelt den Monatsersten nicht.
    expect(faelligkeitenImZeitraum(monatlich(), "2026-02-10", "2026-02-20")).toEqual([]);
  });

  it("beachtet einen Faelligkeitstag mitten im Monat", () => {
    const posten = monatlich({ faelligTag: 15 });
    expect(faelligkeitenImZeitraum(posten, "2026-02-10", "2026-02-20")).toEqual([
      "2026-02-15",
    ]);
  });

  it("zaehlt vor dem Gueltigkeitsbeginn nicht", () => {
    const posten = monatlich({ gueltigAb: "2026-03-01" });
    expect(faelligkeitenImZeitraum(posten, "2026-01-01", "2026-03-31")).toEqual([
      "2026-03-01",
    ]);
  });

  it("nimmt einen einmaligen Posten nur an seinem Tag", () => {
    expect(faelligkeitenImZeitraum(einmalig(), "2026-02-01", "2026-02-28")).toEqual([
      "2026-02-14",
    ]);
    expect(faelligkeitenImZeitraum(einmalig(), "2026-03-01", "2026-03-31")).toEqual([]);
  });

  it("zaehlt einen unvollstaendigen Posten nicht, statt zu raten", () => {
    const ohneTag = monatlich({ faelligTag: null });
    expect(faelligkeitenImZeitraum(ohneTag, "2026-01-01", "2026-12-31")).toEqual([]);
  });
});

describe("ausgabenJeKategorie", () => {
  it("summiert je Kategorie und multipliziert monatliche Posten", () => {
    const summen = ausgabenJeKategorie(
      [monatlich(), einmalig()],
      "2026-01-01",
      "2026-03-31"
    );
    expect(summen.get("k-miete")).toBe(3600);
    expect(summen.get("k-werbung")).toBe(80);
  });

  it("laesst Kategorien ohne Ausgabe im Zeitraum weg", () => {
    const summen = ausgabenJeKategorie([einmalig()], "2026-05-01", "2026-05-31");
    expect(summen.size).toBe(0);
  });

  it("zaehlt zwei Posten derselben Kategorie zusammen", () => {
    const summen = ausgabenJeKategorie(
      [einmalig(), einmalig({ id: "p3", betrag: 20, faelligAm: "2026-02-20" })],
      "2026-02-01",
      "2026-02-28"
    );
    expect(summen.get("k-werbung")).toBe(100);
  });
});

describe("ausgabenSumme", () => {
  it("ist die Summe ueber alle Kategorien", () => {
    expect(ausgabenSumme([monatlich(), einmalig()], "2026-02-01", "2026-02-28")).toBe(
      1280
    );
  });

  it("ist ohne Posten null", () => {
    expect(ausgabenSumme([], "2026-02-01", "2026-02-28")).toBe(0);
  });
});

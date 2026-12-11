import { describe, it, expect } from "vitest";
import { beitragswahl, ankerdatum } from "./zyklus-wahl";
import type { Zyklus } from "./ausgelassen";

const ZYKLEN: Zyklus[] = [
  { id: "z1", von: "2026-11-30", bis: "2027-01-10" },
  { id: "z2", von: "2027-01-11", bis: "2027-02-07" },
  { id: "z3", von: "2027-02-08", bis: "2027-03-07" },
];

describe("PROJ-107: Beitrag ab laufendem oder nächstem Zyklus", () => {
  it("findet den Zyklus des Einstiegstags und den danach", () => {
    const wahl = beitragswahl(ZYKLEN, "2026-12-14");
    expect(wahl).toEqual({
      laufend: ZYKLEN[0],
      naechster: ZYKLEN[1],
      mittenDrin: true,
    });
  });

  it("nennt den ersten Tag nicht „mitten drin“", () => {
    expect(beitragswahl(ZYKLEN, "2026-11-30")?.mittenDrin).toBe(false);
  });

  it("nennt den letzten Tag „mitten drin“", () => {
    expect(beitragswahl(ZYKLEN, "2027-01-10")?.mittenDrin).toBe(true);
  });

  it("liefert null, wenn für den Tag kein Zyklus eingetragen ist", () => {
    // Vor der Umstellung. Dann gilt die Vier-Wochen-Rechnung, und es gibt
    // nichts zu wählen.
    expect(beitragswahl(ZYKLEN, "2026-11-29")).toBeNull();
    expect(beitragswahl([], "2026-12-14")).toBeNull();
  });

  it("liefert keinen nächsten Zyklus, wenn der letzte eingetragene gerade läuft", () => {
    const wahl = beitragswahl(ZYKLEN, "2027-02-20");
    expect(wahl?.laufend).toEqual(ZYKLEN[2]);
    expect(wahl?.naechster).toBeNull();
  });

  it("überspringt eine Lücke und nimmt den frühesten danach", () => {
    // Lückenlosigkeit ist in PROJ-107 Vorbelegung und Warnung, nicht Verbot.
    // Ein Loch im Kalender darf die Wahl nicht unbrauchbar machen.
    const mitLuecke: Zyklus[] = [
      { id: "a", von: "2026-11-30", bis: "2027-01-10" },
      { id: "c", von: "2027-03-01", bis: "2027-03-28" },
    ];
    expect(beitragswahl(mitLuecke, "2026-12-14")?.naechster).toEqual(mitLuecke[1]);
  });

  it("nimmt den frühesten auch bei unsortierter Liste", () => {
    const verdreht = [ZYKLEN[2], ZYKLEN[0], ZYKLEN[1]];
    expect(beitragswahl(verdreht, "2026-12-14")?.naechster).toEqual(ZYKLEN[1]);
  });

  it("verankert „laufend“ am Einstiegstag selbst", () => {
    const wahl = beitragswahl(ZYKLEN, "2026-12-14")!;
    expect(ankerdatum(wahl, "2026-12-14", "laufend")).toBe("2026-12-14");
  });

  it("verankert „nächster“ am ersten Tag des Folgezyklus", () => {
    const wahl = beitragswahl(ZYKLEN, "2026-12-14")!;
    expect(ankerdatum(wahl, "2026-12-14", "naechster")).toBe("2027-01-11");
  });

  it("liefert für „nächster“ null, wenn keiner eingetragen ist", () => {
    // Nicht still auf den laufenden zurückfallen: Das wäre ein Beitrag, den
    // der Betreiber gerade abgewählt hat.
    const wahl = beitragswahl(ZYKLEN, "2027-02-20")!;
    expect(ankerdatum(wahl, "2027-02-20", "naechster")).toBeNull();
  });
});

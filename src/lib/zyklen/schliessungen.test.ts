import { describe, it, expect } from "vitest";
import { schliessungenImZyklus, type Schliessung } from "./schliessungen";

/** Der echte erste Zyklus des Studios: 30.11.2026 bis 10.01.2027, 42 Tage. */
const VON = "2026-11-30";
const BIS = "2027-01-10";

const WEIHNACHTEN: Schliessung = { name: "Weihnachtsferien", von: "2026-12-21", bis: "2027-01-04" };
const SOMMER: Schliessung = { name: "Sommerpause", von: "2027-07-15", bis: "2027-08-15" };
const EIN_TAG: Schliessung = { name: "Feiertag", von: "2026-12-08", bis: "2026-12-08" };

describe("PROJ-107: Welche Schließungen stecken in diesem Zyklus?", () => {
  it("findet die Schließung, die mitten im Zyklus liegt", () => {
    expect(schliessungenImZyklus(VON, BIS, [EIN_TAG])).toEqual([EIN_TAG]);
  });

  it("lässt weg, was ganz woanders liegt", () => {
    expect(schliessungenImZyklus(VON, BIS, [SOMMER])).toEqual([]);
  });

  it("findet auch die Schließung, die über das Zyklusende hinausreicht", () => {
    // Weihnachten bis Dreikönig gehört zu **zwei** Zyklen. Wer nur auf
    // „ganz enthalten" prüft, zeigt sie in keinem von beiden — und das ist
    // genau der Fall, für den diese Anzeige gedacht ist.
    expect(schliessungenImZyklus(VON, BIS, [WEIHNACHTEN])).toEqual([WEIHNACHTEN]);
    expect(schliessungenImZyklus("2027-01-11", "2027-02-07", [WEIHNACHTEN])).toEqual([]);
    expect(schliessungenImZyklus("2026-12-28", "2027-01-24", [WEIHNACHTEN])).toEqual([
      WEIHNACHTEN,
    ]);
  });

  it("zählt den Randtag mit, an beiden Enden", () => {
    // Beide Tage gehören zum Zyklus — dieselbe Zählweise wie bei der Länge.
    expect(schliessungenImZyklus(VON, BIS, [{ name: "Erster", von: VON, bis: VON }])).toHaveLength(
      1
    );
    expect(schliessungenImZyklus(VON, BIS, [{ name: "Letzter", von: BIS, bis: BIS }])).toHaveLength(
      1
    );
    expect(
      schliessungenImZyklus(VON, BIS, [
        { name: "Tag davor", von: "2026-11-29", bis: "2026-11-29" },
      ])
    ).toEqual([]);
    expect(
      schliessungenImZyklus(VON, BIS, [
        { name: "Tag danach", von: "2027-01-11", bis: "2027-01-11" },
      ])
    ).toEqual([]);
  });

  it("sortiert nach dem ersten Tag, egal wie sie hereinkommen", () => {
    const namen = schliessungenImZyklus(VON, BIS, [WEIHNACHTEN, EIN_TAG, SOMMER]).map(
      (s) => s.name
    );
    expect(namen).toEqual(["Feiertag", "Weihnachtsferien"]);
  });

  it("gibt eine leere Liste, wenn keine Schließung eingetragen ist", () => {
    expect(schliessungenImZyklus(VON, BIS, [])).toEqual([]);
  });
});

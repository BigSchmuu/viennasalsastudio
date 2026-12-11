import { describe, it, expect } from "vitest";
import { ausEingetragenemZyklus, type Kuendigungsfenster } from "./kuendigungsfenster";

/**
 * Die drei Wege, die `abo_kuendigungsfenster` gehen kann — mit echten Daten
 * aus der Rechnung, nicht mit erfundenen.
 *
 * Der erste Zyklus des Studios läuft vom 30.11.2026 bis zum 10.01.2027. Der
 * 10.01.2027 ist ein **Sonntag**, und genau daran scheitert der naheliegende
 * Vergleich `frist === zyklusschluss`: Auf dem Rückfallweg fällt die Frist an
 * jedem siebten Datum mit dem Schluss zusammen.
 */

function fenster(teile: Partial<Kuendigungsfenster> = {}): Kuendigungsfenster {
  return {
    zyklusschluss: "2027-01-10",
    frist: "2027-01-10",
    wirksam_zum: "2027-01-11",
    frist_abgelaufen: false,
    ...teile,
  };
}

describe("PROJ-107: Kommt das Fenster aus einem eingetragenen Zyklus?", () => {
  it("erkennt den Zyklusweg: wirksam einen Tag nach dem Schluss", () => {
    expect(ausEingetragenemZyklus(fenster())).toBe(true);
  });

  it("erkennt den Rückfallweg: wirksam genau zum Schluss", () => {
    // PROJ-96: Der Schluss ist hier der erste nicht mehr abgedeckte Tag, die
    // Frist der Sonntag davor.
    expect(
      ausEingetragenemZyklus(
        fenster({ zyklusschluss: "2027-01-14", frist: "2027-01-10", wirksam_zum: "2027-01-14" })
      )
    ).toBe(false);
  });

  it("erkennt den Rückfallweg auch dann, wenn die Frist auf den Schluss fällt", () => {
    // Der Schluss ist ein Sonntag, die Frist ist derselbe Tag — und trotzdem
    // ist das nicht der Zyklusweg. Hier liegt der Fehler, den ein Vergleich
    // von `frist` und `zyklusschluss` machen würde.
    expect(
      ausEingetragenemZyklus(
        fenster({ zyklusschluss: "2027-01-10", frist: "2027-01-10", wirksam_zum: "2027-01-10" })
      )
    ).toBe(false);
  });

  it("erkennt den Rückfallweg nach Ablauf der Frist", () => {
    // Hier ist `wirksam_zum` **auch** grösser als der Schluss — die Frist ist
    // abgelaufen, und es wirkt erst eine Fälligkeit später. Ohne die Prüfung
    // auf `frist_abgelaufen` wäre das als Zyklusweg gelesen worden, und der
    // Kunde hätte „eine Frist gibt es nicht" gelesen, während seine gerade
    // verstrichen war.
    expect(
      ausEingetragenemZyklus(
        fenster({
          zyklusschluss: "2027-01-10",
          frist: "2027-01-03",
          wirksam_zum: "2027-02-07",
          frist_abgelaufen: true,
        })
      )
    ).toBe(false);
  });

  it("liest den Zyklusweg über einen Monatswechsel richtig", () => {
    // Reiner Zeichenkettenvergleich: ISO-Daten lassen sich so vergleichen,
    // aber nur bei gleicher Länge. Ein Wechsel von Monat und Jahr ist der
    // Fall, an dem eine schlampige Rechnung auffiele.
    expect(
      ausEingetragenemZyklus(
        fenster({ zyklusschluss: "2026-12-31", frist: "2026-12-31", wirksam_zum: "2027-01-01" })
      )
    ).toBe(true);
  });
});

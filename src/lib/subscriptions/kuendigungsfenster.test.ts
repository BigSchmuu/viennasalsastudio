import { describe, it, expect } from "vitest";
import { amGemeinsamenZyklus, type Kuendigungsfenster } from "./kuendigungsfenster";

/**
 * Die Wege, die `abo_kuendigungsfenster` gehen kann — mit echten Daten aus der
 * Rechnung, nicht mit erfundenen.
 *
 * Der erste Zyklus des Studios läuft vom 30.11.2026 bis zum 10.01.2027. Der
 * 10.01.2027 ist ein **Sonntag**, und genau daran scheitert der naheliegende
 * Vergleich `frist === zyklusschluss`: Im Kaltstart fällt die Frist an jedem
 * siebten Datum mit dem Schluss zusammen.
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

describe("PROJ-107: Kommt das Fenster vom gemeinsamen Zyklus?", () => {
  it("erkennt den eingetragenen Zyklus: wirksam einen Tag nach dem Schluss", () => {
    expect(amGemeinsamenZyklus(fenster())).toBe(true);
  });

  it("erkennt den fortgerechneten Zyklus genauso", () => {
    // PROJ-107 Stufe 3: Der letzte eingetragene Zyklus endete am 10.01.2027,
    // der nächste ist noch nicht eingetragen. 28 Tage weiter ist der
    // 07.02.2027. Fachlich derselbe Fall — dasselbe Datum für alle Kunden,
    // keine Frist —, und deshalb soll er auch dieselbe Antwort geben.
    expect(
      amGemeinsamenZyklus(
        fenster({ zyklusschluss: "2027-02-07", frist: "2027-02-07", wirksam_zum: "2027-02-08" })
      )
    ).toBe(true);
  });

  it("erkennt den fortgerechneten Zyklus auch dann, wenn er gedeckelt wurde", () => {
    // Der nächste eingetragene Zyklus beginnt am 18.01.2027; der
    // fortgerechnete Schluss wird deshalb auf den 17.01. begrenzt, obwohl 28
    // Tage weiter der 07.02. läge. Wirksam ist der erste Tag des neuen Zyklus
    // — genau der Lauf, der dann ohne diesen Kunden angelegt wird.
    expect(
      amGemeinsamenZyklus(
        fenster({ zyklusschluss: "2027-01-17", frist: "2027-01-17", wirksam_zum: "2027-01-18" })
      )
    ).toBe(true);
  });

  it("erkennt den Kaltstart: wirksam genau zum Schluss", () => {
    // PROJ-96: Der Schluss ist hier der erste nicht mehr abgedeckte Tag, die
    // Frist der Sonntag davor.
    expect(
      amGemeinsamenZyklus(
        fenster({ zyklusschluss: "2027-01-14", frist: "2027-01-10", wirksam_zum: "2027-01-14" })
      )
    ).toBe(false);
  });

  it("erkennt den Kaltstart auch dann, wenn die Frist auf den Schluss fällt", () => {
    // Der Schluss ist ein Sonntag, die Frist ist derselbe Tag — und trotzdem
    // ist das nicht der Zyklusweg. Hier liegt der Fehler, den ein Vergleich
    // von `frist` und `zyklusschluss` machen würde.
    expect(
      amGemeinsamenZyklus(
        fenster({ zyklusschluss: "2027-01-10", frist: "2027-01-10", wirksam_zum: "2027-01-10" })
      )
    ).toBe(false);
  });

  it("erkennt den Kaltstart nach Ablauf der Frist", () => {
    // Hier ist `wirksam_zum` **auch** grösser als der Schluss — die Frist ist
    // abgelaufen, und es wirkt erst eine Fälligkeit später. Ohne die Prüfung
    // auf `frist_abgelaufen` wäre das als Zyklusweg gelesen worden, und der
    // Kunde hätte „eine Frist gibt es nicht" gelesen, während seine gerade
    // verstrichen war.
    expect(
      amGemeinsamenZyklus(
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
      amGemeinsamenZyklus(
        fenster({ zyklusschluss: "2026-12-31", frist: "2026-12-31", wirksam_zum: "2027-01-01" })
      )
    ).toBe(true);
  });
});

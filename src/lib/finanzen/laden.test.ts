import { describe, it, expect } from "vitest";
import { kostenImZeitraum, kostenSumme, type KursTermine } from "@/lib/finanzen/laden";

/**
 * PROJ-110: Aus dem geladenen Fenster einen Ausschnitt rechnen.
 *
 * Die Seite laedt die Termine **einmal** fuer das groesste gebrauchte Fenster
 * und schneidet daraus die Kachel-Zeitraeume und die Balken des Verlaufs. Das
 * ist der Grund, warum diese Funktion den Ausschnitt selbst filtert — und
 * warum der Verlauf nicht zwoelf Mal dieselbe Abfrage stellt.
 */

const KURS: KursTermine = {
  kursId: "k1",
  name: "Salsa 1",
  termine: ["2026-01-07", "2026-01-14", "2026-02-04", "2026-02-11"],
  saetze: [
    { gueltigAb: "2026-02-01", gueltigBis: null, miete: 30, honorar: 70 },
    { gueltigAb: "2026-01-01", gueltigBis: "2026-01-31", miete: 25, honorar: 60 },
  ],
};

describe("kostenImZeitraum", () => {
  it("rechnet nur mit den Terminen im Ausschnitt", () => {
    const [zeile] = kostenImZeitraum([KURS], "2026-01-01", "2026-01-31");
    expect(zeile.termine).toBe(2);
    expect(zeile.miete).toBe(50);
    expect(zeile.honorar).toBe(120);
  });

  it("nimmt je Termin den Satz, der an diesem Tag galt", () => {
    const [zeile] = kostenImZeitraum([KURS], "2026-01-01", "2026-02-28");
    // 2 x 25 im Januar, 2 x 30 im Februar — eine Honorarerhoehung darf den
    // Januar nicht rueckwirkend teurer machen.
    expect(zeile.miete).toBe(110);
    expect(zeile.honorar).toBe(260);
  });

  it("zaehlt Termine ohne hinterlegten Satz, statt sie mit 0 zu verrechnen", () => {
    const ohne: KursTermine = { ...KURS, saetze: [] };
    const [zeile] = kostenImZeitraum([ohne], "2026-01-01", "2026-02-28");
    expect(zeile.hatSaetze).toBe(false);
    expect(zeile.termineOhneSatz).toBe(4);
    expect(zeile.miete).toBe(0);
  });

  it("gibt einen Kurs ohne Termine im Ausschnitt mit Nullen zurueck", () => {
    const [zeile] = kostenImZeitraum([KURS], "2026-03-01", "2026-03-31");
    expect(zeile.termine).toBe(0);
    expect(zeile.termineOhneSatz).toBe(0);
    expect(zeile.miete).toBe(0);
  });

  it("teilt ein Fenster verlustfrei in zwei Ausschnitte", () => {
    const ganz = kostenSumme(kostenImZeitraum([KURS], "2026-01-01", "2026-02-28"));
    const erste = kostenSumme(kostenImZeitraum([KURS], "2026-01-01", "2026-01-31"));
    const zweite = kostenSumme(kostenImZeitraum([KURS], "2026-02-01", "2026-02-28"));
    expect(erste.miete + zweite.miete).toBe(ganz.miete);
    expect(erste.honorar + zweite.honorar).toBe(ganz.honorar);
  });
});

describe("kostenSumme", () => {
  it("addiert ueber alle Kurse", () => {
    const zweiter: KursTermine = { ...KURS, kursId: "k2", name: "Bachata 1" };
    const summe = kostenSumme(kostenImZeitraum([KURS, zweiter], "2026-01-01", "2026-01-31"));
    expect(summe.miete).toBe(100);
    expect(summe.honorar).toBe(240);
  });

  it("ist bei keiner Zeile null", () => {
    expect(kostenSumme([])).toEqual({ miete: 0, honorar: 0 });
  });
});

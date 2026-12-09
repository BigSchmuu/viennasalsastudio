import { describe, it, expect } from "vitest";
import {
  kostenImZeitraum,
  kostenSumme,
  teileKostensaetze,
  type KursTermine,
} from "@/lib/finanzen/laden";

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
  wochentag: 0,
  beginn: "19:00:00",
  raum: "Saal 1",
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

/**
 * PROJ-110, BUG-3: Saetze, deren Kurs geloescht wurde.
 *
 * Seit der Migration vom 2026-12-09 ist `course_id` `on delete set null`, und
 * der Kursname wird im Moment des Loeschens an der Zeile festgehalten. Diese
 * Zeilen duerfen nicht unter einem leeren Schluessel in der Karte landen —
 * dort wuerde sie niemand finden und niemand vermissen. Genau das ist der
 * stille Fehler, den diese Tests verhindern.
 */

const ROH = {
  id: "s1",
  course_id: "k1" as string | null,
  course_name: null as string | null,
  rent: 30,
  fee: 70,
  valid_from: "2026-01-01",
  valid_to: null as string | null,
};

describe("teileKostensaetze", () => {
  it("ordnet einen Satz seinem Kurs zu", () => {
    const { jeKurs, geloescht } = teileKostensaetze([ROH]);
    expect(geloescht).toEqual([]);
    expect(jeKurs.get("k1")).toEqual([
      { id: "s1", gueltigAb: "2026-01-01", gueltigBis: null, miete: 30, honorar: 70 },
    ]);
  });

  it("legt eine Zeile ohne Kurs nicht unter einen leeren Schluessel", () => {
    const { jeKurs, geloescht } = teileKostensaetze([
      { ...ROH, id: "s2", course_id: null, course_name: "Salsa 1" },
    ]);
    // Weder unter null noch unter einem leeren Namen — nirgends in der Karte.
    expect(jeKurs.size).toBe(0);
    expect(geloescht).toHaveLength(1);
    expect(geloescht[0].name).toBe("Salsa 1");
    expect(geloescht[0].saetze).toHaveLength(1);
  });

  it("fasst die Saetze eines geloeschten Kurses unter seinem Namen zusammen", () => {
    const { geloescht } = teileKostensaetze([
      { ...ROH, id: "neu", course_id: null, course_name: "Bachata 1", valid_from: "2026-06-01" },
      {
        ...ROH,
        id: "alt",
        course_id: null,
        course_name: "Bachata 1",
        valid_from: "2026-01-01",
        valid_to: "2026-05-31",
      },
    ]);
    expect(geloescht).toHaveLength(1);
    expect(geloescht[0].saetze.map((s) => s.id)).toEqual(["neu", "alt"]);
  });

  it("haelt zwei geloeschte Kurse getrennt und sortiert sie nach Namen", () => {
    const { geloescht } = teileKostensaetze([
      { ...ROH, id: "s3", course_id: null, course_name: "Zouk 1" },
      { ...ROH, id: "s4", course_id: null, course_name: "Bachata 1" },
    ]);
    expect(geloescht.map((g) => g.name)).toEqual(["Bachata 1", "Zouk 1"]);
  });

  it("trennt Saetze mit Kurs von Saetzen ohne Kurs", () => {
    const { jeKurs, geloescht } = teileKostensaetze([
      ROH,
      { ...ROH, id: "s5", course_id: null, course_name: "Salsa 0" },
    ]);
    expect([...jeKurs.keys()]).toEqual(["k1"]);
    expect(geloescht.map((g) => g.name)).toEqual(["Salsa 0"]);
  });

  it("zeigt eine Zeile auch ohne festgehaltenen Namen, statt sie zu verlieren", () => {
    const { geloescht } = teileKostensaetze([{ ...ROH, id: "s6", course_id: null }]);
    expect(geloescht).toHaveLength(1);
    expect(geloescht[0].name).toBe("Gelöschter Kurs");
  });
});

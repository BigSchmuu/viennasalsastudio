import { describe, it, expect, vi, afterEach } from "vitest";
import {
  fasseArten,
  fasseKurse,
  ladeEinnahmen,
  ladeEinnahmenJeKurs,
  ladeEinnahmenJeTag,
  summeImZeitraum,
} from "@/lib/finanzen/einnahmen";

type Antwort = { data: unknown; error: unknown };

function client(antwort: Antwort) {
  return { rpc: vi.fn().mockResolvedValue(antwort) } as unknown as Parameters<
    typeof ladeEinnahmen
  >[0];
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("fasseArten", () => {
  it("summiert die Arten und bildet die zwei Zahlen der Kachel", () => {
    const { jeArt, summe, gruppen } = fasseArten([
      { art: "abo_lastschrift", betrag: "1000.00", zaehlt: true },
      { art: "tickets", betrag: "150.00", zaehlt: true },
      { art: "barzahler", betrag: "300.00", zaehlt: true },
      { art: "showgruppe", betrag: "200.00", zaehlt: true },
    ]);

    expect(jeArt.get("abo_lastschrift")).toBe(1000);
    expect(summe).toBe(1650);
    // Die Showgruppe zaehlt zur Barzahlung, nicht als dritte Zahl.
    expect(gruppen).toEqual({ lastschrift: 1150, barzahlung: 500 });
  });

  it("laesst verrechnetes Guthaben aus der Summe heraus", () => {
    // Die Falle: Die Lastschrift war schon um diesen Betrag kleiner. Ein Abzug
    // hier waere die zweite Minderung derselben Sache.
    const { summe, hinweise, gruppen } = fasseArten([
      { art: "abo_lastschrift", betrag: "80.00", zaehlt: true },
      { art: "guthaben_verrechnet", betrag: "20.00", zaehlt: false },
    ]);

    expect(summe).toBe(80);
    expect(hinweise.get("guthaben_verrechnet")).toBe(20);
    expect(gruppen.lastschrift).toBe(80);
  });

  it("zieht Rueckbuchungen ab und rechnet Nachzahlungen dazu", () => {
    const { summe } = fasseArten([
      { art: "abo_lastschrift", betrag: "500.00", zaehlt: true },
      { art: "rueckbuchungen", betrag: "-60.00", zaehlt: true },
      { art: "nachzahlungen", betrag: "63.00", zaehlt: true },
    ]);
    expect(summe).toBe(503);
  });

  it("ist ohne Zeilen null, nicht undefined", () => {
    const { summe, jeArt, gruppen } = fasseArten([]);
    expect(summe).toBe(0);
    expect(jeArt.size).toBe(0);
    expect(gruppen).toEqual({ lastschrift: 0, barzahlung: 0 });
  });
});

describe("fasseKurse", () => {
  it("trennt Kurse, nicht Zugeordnetes und nicht Kursbezogenes", () => {
    const { jeKurs, nichtZugeordnet, nichtKursbezogen } = fasseKurse([
      { kurs_id: "kurs-1", zuordnung: "kurs", betrag: "120.00" },
      { kurs_id: "kurs-2", zuordnung: "kurs", betrag: "80.00" },
      { kurs_id: null, zuordnung: "nicht_zugeordnet", betrag: "60.00" },
      { kurs_id: null, zuordnung: "nicht_kursbezogen", betrag: "350.00" },
    ]);

    expect(jeKurs.get("kurs-1")).toBe(120);
    expect(jeKurs.get("kurs-2")).toBe(80);
    expect(nichtZugeordnet).toBe(60);
    expect(nichtKursbezogen).toBe(350);
  });

  it("ignoriert eine Kurszeile ohne Kennung, statt sie irgendwo zu addieren", () => {
    const { jeKurs, nichtKursbezogen, nichtZugeordnet } = fasseKurse([
      { kurs_id: null, zuordnung: "kurs", betrag: "99.00" },
    ]);
    expect(jeKurs.size).toBe(0);
    expect(nichtKursbezogen).toBe(0);
    expect(nichtZugeordnet).toBe(0);
  });
});

describe("ladeEinnahmen", () => {
  it("wirft bei einem Lesefehler, statt eine leere Summe zurueckzugeben", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const supabase = client({ data: null, error: { message: "not authorized" } });

    await expect(ladeEinnahmen(supabase, "2026-12-01", "2026-12-31")).rejects.toThrow(
      /Einnahmen konnten nicht geladen werden/
    );
  });

  it("gibt bei einem leeren Zeitraum Nullen zurueck", async () => {
    const supabase = client({ data: [], error: null });
    const { summe, gruppen } = await ladeEinnahmen(supabase, "2026-12-01", "2026-12-31");
    expect(summe).toBe(0);
    expect(gruppen).toEqual({ lastschrift: 0, barzahlung: 0 });
  });
});

describe("ladeEinnahmenJeKurs", () => {
  it("wirft bei einem Lesefehler", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const supabase = client({ data: null, error: { message: "boom" } });

    await expect(
      ladeEinnahmenJeKurs(supabase, "2026-12-01", "2026-12-31")
    ).rejects.toThrow(/Einnahmen je Kurs konnten nicht geladen werden/);
  });
});

describe("ladeEinnahmenJeTag", () => {
  it("fasst mehrere Zeilen desselben Tages zusammen", async () => {
    const supabase = client({
      data: [
        { datum: "2026-12-01", betrag: 60 },
        { datum: "2026-12-01", betrag: "40" },
        { datum: "2026-12-05", betrag: -20 },
      ],
      error: null,
    });

    const jeTag = await ladeEinnahmenJeTag(supabase, "2026-12-01", "2026-12-31");
    expect(jeTag.get("2026-12-01")).toBe(100);
    expect(jeTag.get("2026-12-05")).toBe(-20);
  });

  it("wirft bei einem Lesefehler", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const supabase = client({ data: null, error: { message: "boom" } });

    await expect(
      ladeEinnahmenJeTag(supabase, "2026-12-01", "2026-12-31")
    ).rejects.toThrow(/Einnahmenverlauf konnte nicht geladen werden/);
  });
});

describe("summeImZeitraum", () => {
  const jeTag = new Map([
    ["2026-11-30", 10],
    ["2026-12-01", 60],
    ["2026-12-15", 40],
    ["2026-12-31", 5],
    ["2027-01-01", 100],
  ]);

  it("zaehlt beide Grenztage mit", () => {
    expect(summeImZeitraum(jeTag, "2026-12-01", "2026-12-31")).toBe(105);
  });

  it("laesst alles ausserhalb draussen", () => {
    expect(summeImZeitraum(jeTag, "2026-12-02", "2026-12-30")).toBe(40);
  });

  // Zwei Balken duerfen zusammen nicht mehr und nicht weniger ergeben als
  // einer ueber den ganzen Zeitraum — sonst zeigt der Verlauf eine andere
  // Summe als die Kachel darueber.
  it("teilt einen Zeitraum verlustfrei", () => {
    const ganz = summeImZeitraum(jeTag, "2026-12-01", "2026-12-31");
    const erste = summeImZeitraum(jeTag, "2026-12-01", "2026-12-15");
    const zweite = summeImZeitraum(jeTag, "2026-12-16", "2026-12-31");
    expect(erste + zweite).toBe(ganz);
  });

  it("gibt bei einem leeren Zeitraum null zurueck", () => {
    expect(summeImZeitraum(new Map(), "2026-12-01", "2026-12-31")).toBe(0);
  });
});

import { describe, it, expect, vi, afterEach } from "vitest";
import { ladeZahlungsstand } from "@/lib/barzahlungen/laden";

/**
 * PROJ-109: Der Lesefehler darf nicht als „alle haben bezahlt" durchgehen.
 *
 * Das ist das Abnahmekriterium, das sich im Browser nicht herstellen lässt:
 * Scheitert `get_course_payment_state`, liefert Supabase `data: null` **ohne**
 * dass die Oberfläche von sich aus etwas merkt. Eine Liste ohne Vermerke sieht
 * aus wie eine Liste, in der alle bezahlt haben — die gefährlichere Lüge als
 * ein Fehlertext (siehe .claude/rules/backend.md, „Stumm scheiternde
 * Abfragen").
 *
 * Deshalb wirft die Ladefunktion, und die Seite fängt es und sagt es.
 */

type Antwort = { data: unknown; error: unknown };

function client(antwort: Antwort) {
  return { rpc: vi.fn().mockResolvedValue(antwort) } as unknown as Parameters<
    typeof ladeZahlungsstand
  >[0];
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ladeZahlungsstand", () => {
  it("wirft bei einem Lesefehler, statt eine leere Liste zurückzugeben", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const supabase = client({ data: null, error: { message: "permission denied" } });

    await expect(ladeZahlungsstand(supabase, "kurs-1")).rejects.toThrow(
      /Zahlungsstand konnte nicht geladen werden/
    );
  });

  it("macht aus den Zeilen Zahlungsstände und nimmt das Zyklusfenster von der ersten", async () => {
    const supabase = client({
      error: null,
      data: [
        {
          customer_id: "k1",
          subscription_id: "a1",
          zahlt_bar: true,
          ist_flatrate: false,
          hat_eintrag: true,
          // Numerische Spalten kommen als Zeichenkette über die Leitung.
          betrag: "60.00",
          bezahlt: "20.00",
          betrag_vorher: "60.00",
          bezahlt_vorher: "0.00",
          zyklus_von: "2026-11-30",
          zyklus_bis: "2027-01-10",
          vorher_von: "2026-11-02",
          vorher_bis: "2026-11-29",
        },
      ],
    });

    const { staende, fenster } = await ladeZahlungsstand(supabase, "kurs-1");

    expect(staende).toHaveLength(1);
    expect(staende[0].betrag).toBe(60);
    expect(staende[0].bezahlt).toBe(20);
    expect(staende[0].zahltBar).toBe(true);
    expect(fenster).toEqual({
      von: "2026-11-30",
      bis: "2027-01-10",
      vorherVon: "2026-11-02",
      vorherBis: "2026-11-29",
    });
  });

  it("hält ein fehlendes Zyklusende als null fest, statt es zu erfinden", async () => {
    const supabase = client({
      error: null,
      data: [
        {
          customer_id: "k1",
          subscription_id: "a1",
          zahlt_bar: true,
          ist_flatrate: false,
          hat_eintrag: false,
          betrag: null,
          bezahlt: null,
          betrag_vorher: null,
          bezahlt_vorher: null,
          zyklus_von: "2026-11-30",
          zyklus_bis: null,
          vorher_von: null,
          vorher_bis: null,
        },
      ],
    });

    const { staende, fenster } = await ladeZahlungsstand(supabase, "kurs-1");

    expect(staende[0].betrag).toBeNull();
    expect(staende[0].hatEintrag).toBe(false);
    // Daran erkennt die Seite, dass sie den fehlenden Zyklus nennen muss.
    expect(fenster.bis).toBeNull();
  });

  it("gibt ohne Teilnehmer ein leeres Fenster zurück", async () => {
    const supabase = client({ error: null, data: [] });

    const { staende, fenster } = await ladeZahlungsstand(supabase, "kurs-1");

    expect(staende).toEqual([]);
    // Harmlos: Ohne Teilnehmer gibt es auch keinen Vermerk anzuzeigen.
    expect(fenster.von).toBeNull();
    expect(fenster.bis).toBeNull();
  });
});

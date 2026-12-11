import { describe, it, expect } from "vitest";
import {
  widerrufeneInhaber,
  widerrufeneMeldung,
  ohneMandatszeileInhaber,
  ohneMandatszeileMeldung,
  sperrgrund,
} from "./mandat-sperre";

const POS = (ref: string, name: string) => ({ mandate_reference: ref, account_holder_name: name });
const MANDAT = (ref: string, widerrufen: string | null) => ({
  mandate_reference: ref,
  revoked_at: widerrufen,
});

describe("PROJ-105: Keine Lastschrift gegen ein widerrufenes Mandat", () => {
  it("lässt einen Lauf mit gültigen Mandaten durch", () => {
    const inhaber = widerrufeneInhaber(
      [POS("M1", "Anna Berger"), POS("M2", "Bodo Christ")],
      [MANDAT("M1", null), MANDAT("M2", null)]
    );
    expect(inhaber).toEqual([]);
  });

  it("nennt den Kontoinhaber der gesperrten Position", () => {
    const inhaber = widerrufeneInhaber(
      [POS("M1", "Anna Berger"), POS("M2", "Bodo Christ")],
      [MANDAT("M1", null), MANDAT("M2", "2026-11-17T18:00:00Z")]
    );
    expect(inhaber).toEqual(["Bodo Christ"]);
  });

  it("nennt jeden Inhaber einmal, auch bei mehreren Positionen", () => {
    const inhaber = widerrufeneInhaber(
      [POS("M1", "Anna Berger"), POS("M1", "Anna Berger")],
      [MANDAT("M1", "2026-11-17T18:00:00Z")]
    );
    expect(inhaber).toEqual(["Anna Berger"]);
  });

  it("sortiert nach deutschem Alphabet, damit die Meldung lesbar bleibt", () => {
    const inhaber = widerrufeneInhaber(
      [POS("M1", "Örtlich Zweite"), POS("M2", "Anna Erste"), POS("M3", "Übrig Dritte")],
      [
        MANDAT("M1", "2026-11-17T18:00:00Z"),
        MANDAT("M2", "2026-11-17T18:00:00Z"),
        MANDAT("M3", "2026-11-17T18:00:00Z"),
      ]
    );
    expect(inhaber).toEqual(["Anna Erste", "Örtlich Zweite", "Übrig Dritte"]);
  });

  it("hält eine Position ohne bekanntes Mandat nicht für widerrufen", () => {
    // Ein Widerruf ist etwas, das jemand erklärt hat, und das steht in einer
    // Zeile. Gesperrt wird diese Position trotzdem — von der anderen Prüfung.
    expect(widerrufeneInhaber([POS("M9", "Ohne Mandat")], [])).toEqual([]);
  });

  it("nennt in der Meldung den Namen und den Weg zurück", () => {
    const text = widerrufeneMeldung(["Bodo Christ"]);
    expect(text).toContain("Bodo Christ");
    expect(text).toContain("darf nicht abgebucht werden");
    expect(text).toContain("neu ein");
    expect(text).toContain("Barzahlungsliste");
  });

  it("spricht bei mehreren in der Mehrzahl", () => {
    const text = widerrufeneMeldung(["Anna Berger", "Bodo Christ"]);
    expect(text).toContain("diese Positionen");
    expect(text).toContain("Anna Berger, Bodo Christ");
  });
});

describe("PROJ-105: Keine Lastschrift ohne hinterlegtes Mandat (2026-12-11)", () => {
  it("lässt Positionen mit vorhandener Mandatszeile durch", () => {
    expect(
      ohneMandatszeileInhaber(
        [POS("M1", "Anna Berger"), POS("M2", "Bodo Christ")],
        [MANDAT("M1", null), MANDAT("M2", "2026-12-01T10:00:00Z")]
      )
    ).toEqual([]);
  });

  it("nennt den Kontoinhaber der Position, zu der es keine Zeile gibt", () => {
    expect(
      ohneMandatszeileInhaber(
        [POS("M1", "Anna Berger"), POS("WAISE", "Bodo Christ")],
        [MANDAT("M1", null)]
      )
    ).toEqual(["Bodo Christ"]);
  });

  it("sperrt auch, wenn gar keine Mandate gelesen wurden", () => {
    // Die Lage, die bis zum 2026-12-11 durchlief: Der Lauf trägt Referenzen,
    // zu denen keine einzige Zeile mehr existiert.
    expect(ohneMandatszeileInhaber([POS("M9", "Ohne Mandat")], [])).toEqual(["Ohne Mandat"]);
  });

  it("nennt jeden Inhaber einmal, alphabetisch", () => {
    expect(
      ohneMandatszeileInhaber(
        [POS("W1", "Örtlich Zweite"), POS("W2", "Anna Erste"), POS("W3", "Anna Erste")],
        []
      )
    ).toEqual(["Anna Erste", "Örtlich Zweite"]);
  });

  it("sagt in der Meldung, dass das Mandat fehlt — und nicht, dass es widerrufen ist", () => {
    const text = ohneMandatszeileMeldung(["Bodo Christ"]);
    expect(text).toContain("Bodo Christ");
    expect(text).toContain("kein hinterlegtes SEPA-Mandat");
    expect(text).toContain("Unterschriftsdatum");
    expect(text).toContain("Barzahlungsliste");
    // Der Unterschied, auf den es ankommt: Wer „widerrufen“ liest, sucht beim
    // Kunden nach einer Erklärung, die es nicht gibt.
    expect(text).not.toContain("widerrufen");
  });

  it("spricht bei mehreren in der Mehrzahl", () => {
    const text = ohneMandatszeileMeldung(["Anna Berger", "Bodo Christ"]);
    expect(text).toContain("diesen Positionen");
    expect(text).toContain("Anna Berger, Bodo Christ");
  });
});

describe("PROJ-105: Beide Sperren in einer Antwort", () => {
  it("gibt null zurück, wenn nichts im Weg steht", () => {
    expect(sperrgrund([POS("M1", "Anna Berger")], [MANDAT("M1", null)])).toBeNull();
  });

  it("gibt bei leerem Lauf null zurück", () => {
    expect(sperrgrund([], [])).toBeNull();
  });

  it("meldet einen Widerruf Wort für Wort wie vorher", () => {
    // Sonst hätte das Zusammenlegen eine Meldung geändert, die seit dem
    // 2026-11-17 in Produktion steht und auf die Prüfungen zeigen.
    const nur = sperrgrund([POS("M1", "Anna Berger")], [MANDAT("M1", "2026-12-01T10:00:00Z")]);
    expect(nur).toBe(widerrufeneMeldung(["Anna Berger"]));
  });

  it("meldet eine fehlende Zeile mit ihrem eigenen Satz", () => {
    expect(sperrgrund([POS("WAISE", "Bodo Christ")], [])).toBe(
      ohneMandatszeileMeldung(["Bodo Christ"])
    );
  });

  it("nennt beide Ursachen auf einmal, damit der Betreiber nicht zweimal drückt", () => {
    const text = sperrgrund(
      [POS("M1", "Anna Berger"), POS("WAISE", "Bodo Christ")],
      [MANDAT("M1", "2026-12-01T10:00:00Z")]
    );
    expect(text).toContain("widerrufen");
    expect(text).toContain("Anna Berger");
    expect(text).toContain("kein hinterlegtes SEPA-Mandat");
    expect(text).toContain("Bodo Christ");
  });

  it("zählt ein widerrufenes Mandat nicht zugleich als fehlendes", () => {
    // Die beiden Mengen überschneiden sich nicht — wer widerrufen hat, hat
    // eine Zeile. Stünde der Name in beiden Sätzen, wäre die Meldung doppelt.
    const text = sperrgrund([POS("M1", "Anna Berger")], [MANDAT("M1", "2026-12-01T10:00:00Z")])!;
    expect(text).not.toContain("kein hinterlegtes SEPA-Mandat");
  });
});

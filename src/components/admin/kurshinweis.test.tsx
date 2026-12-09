import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Kurshinweis, kursangabenText } from "./kurshinweis";

/**
 * PROJ-112: Der Kursname muss sagen, welcher Kurs gemeint ist.
 *
 * Zwei Dinge halten diese Prüfungen fest, und beide sind der Zweck des
 * Bausteins: Es steht nur da, was bekannt ist — und ein Link entsteht nur,
 * wenn es ein Ziel gibt.
 */

describe("kursangabenText", () => {
  it("setzt Wochentag, Beginn und Raum zu einer Zeile zusammen", () => {
    expect(kursangabenText({ wochentag: 0, beginn: "19:00:00", raum: "Saal 1" })).toBe(
      "Montag · 19:00 · Saal 1"
    );
  });

  it("lässt die Sekunden weg", () => {
    expect(kursangabenText({ beginn: "20:30:00" })).toBe("20:30");
  });

  it("nennt nur, was bekannt ist", () => {
    expect(kursangabenText({ wochentag: 2, raum: null })).toBe("Mittwoch");
    expect(kursangabenText({ raum: "Saal 2" })).toBe("Saal 2");
  });

  it("schweigt, wenn nichts bekannt ist", () => {
    // Ein Kurs ohne Stundenplanzeile ist kein Fehler (PROJ-110). Striche zu
    // zeigen wäre eine Behauptung über etwas, das niemand eingetragen hat.
    expect(kursangabenText({})).toBeNull();
    expect(kursangabenText({ wochentag: null, beginn: null, raum: null })).toBeNull();
  });

  it("nimmt den Montag als Wochentag 0 — die Zählung des Projekts", () => {
    expect(kursangabenText({ wochentag: 0 })).toBe("Montag");
    expect(kursangabenText({ wochentag: 6 })).toBe("Sonntag");
  });
});

describe("Kurshinweis", () => {
  it("führt in die Kursverwaltung, in einem neuen Tab", () => {
    render(<Kurshinweis kursId="k1" name="Salsa 1" wochentag={0} beginn="19:00:00" raum="Saal 1" />);

    const link = screen.getByRole("link", { name: /Salsa 1/ });
    // Die Kennung zweimal: als Angabe für die Seite und als Sprungmarke.
    expect(link).toHaveAttribute("href", "/admin/kurse?kurs=k1#kurs-k1");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByText("Montag · 19:00 · Saal 1")).toBeInTheDocument();
  });

  it("macht aus einem Kurs ohne Kennung keinen Link", () => {
    // Die Kostenzeile eines gelöschten Kurses (PROJ-110, BUG-3): Es gibt kein
    // Ziel mehr. Ein Link dorthin wäre ein Druck ins Nichts (PROJ-92).
    render(<Kurshinweis kursId={null} name="Bachata 1" />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Bachata 1")).toBeInTheDocument();
  });

  it("zeigt keine Angabenzeile, wenn nichts bekannt ist", () => {
    render(<Kurshinweis kursId="k2" name="Zouk 1" />);

    expect(screen.getByRole("link", { name: /Zouk 1/ })).toBeInTheDocument();
    expect(screen.queryByText("·")).not.toBeInTheDocument();
  });
});

import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { KurskostenManager, type KurszeileKosten } from "./kurskosten-manager";

vi.mock("@/lib/actions/admin/finanzen", () => ({
  kurskostenSpeichern: vi.fn(),
  kurskostenLoeschen: vi.fn(),
}));

/**
 * Die Liste sagt, was mit einem gelöschten Kurs ist (BUG-3 zu PROJ-110).
 *
 * Vorher nahm `on delete cascade` die Sätze mit dem Kurs mit — lautlos. Jetzt
 * bleiben sie stehen und halten den Kursnamen fest. Entscheidend ist, dass die
 * Zeile nicht aussieht wie ein laufender Kurs: An ihr ist nichts einzutragen,
 * und in den Summen des Überblicks steht sie nicht mehr. Beides muss die Seite
 * sagen, sonst ist der erhaltene Satz nur eine neue Verwirrung.
 */

const SATZ = { id: "s1", gueltigAb: "2023-01-01", gueltigBis: null, miete: 25, honorar: 60 };

const LAUFEND: KurszeileKosten = {
  kursId: "k1",
  name: "Salsa 1",
  laeuftVon: "2023-01-01",
  beendet: false,
  wochentag: 0,
  beginn: "19:00:00",
  raum: "Saal 1",
  saetze: [SATZ],
  aktuell: SATZ,
};

const GELOESCHT: KurszeileKosten = {
  kursId: "geloescht:Bachata 1",
  name: "Bachata 1",
  laeuftVon: null,
  beendet: false,
  wochentag: null,
  beginn: null,
  raum: null,
  geloescht: true,
  saetze: [SATZ],
  aktuell: SATZ,
};

describe("KurskostenManager", () => {
  it("kennzeichnet einen gelöschten Kurs und sagt, was das für die Summen heißt", () => {
    render(<KurskostenManager kurse={[LAUFEND, GELOESCHT]} heute="2026-12-09" />);

    expect(screen.getByText("Kurs gelöscht")).toBeInTheDocument();
    expect(screen.getByText(/liegen noch Kostensätze/)).toBeInTheDocument();
    // Der Satz selbst bleibt sichtbar — er ist die Aufzeichnung.
    expect(screen.getAllByText(/25,00/).length).toBeGreaterThan(0);
  });

  it("bietet an einem gelöschten Kurs kein Eintragen an", () => {
    render(<KurskostenManager kurse={[GELOESCHT]} heute="2026-12-09" />);

    expect(screen.getByRole("button", { name: "Sätze ansehen" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Eintragen" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ändern" })).not.toBeInTheDocument();
  });

  it("zählt einen gelöschten Kurs nicht zur Arbeitsliste", () => {
    // „Kosten fehlen" ist eine Aufforderung. Bei einem Kurs, den es nicht mehr
    // gibt, wäre sie unerfüllbar — und der Hinweis darüber eine Fehlmeldung.
    const ohneSatz: KurszeileKosten = { ...GELOESCHT, saetze: [], aktuell: null };
    render(<KurskostenManager kurse={[ohneSatz]} heute="2026-12-09" />);

    expect(screen.queryByText(/noch keine Kosten hinterlegt/)).not.toBeInTheDocument();
  });

  it("schweigt über gelöschte Kurse, solange es keine gibt", () => {
    render(<KurskostenManager kurse={[LAUFEND]} heute="2026-12-09" />);

    expect(screen.queryByText("Kurs gelöscht")).not.toBeInTheDocument();
    expect(screen.queryByText(/liegen noch Kostensätze/)).not.toBeInTheDocument();
  });

  // PROJ-112: Kurse tragen manchmal denselben Namen.
  it("führt vom Kursnamen in die Kursverwaltung und nennt Tag, Zeit und Raum", () => {
    render(<KurskostenManager kurse={[LAUFEND]} heute="2026-12-09" />);

    expect(screen.getByRole("link", { name: /Salsa 1/ })).toHaveAttribute(
      "href",
      "/admin/kurse?kurs=k1#kurs-k1"
    );
    expect(screen.getByText("Montag · 19:00 · Saal 1")).toBeInTheDocument();
  });

  it("verlinkt einen gelöschten Kurs nicht", () => {
    render(<KurskostenManager kurse={[GELOESCHT]} heute="2026-12-09" />);

    expect(screen.queryByRole("link", { name: /Bachata 1/ })).not.toBeInTheDocument();
    expect(screen.getByText("Bachata 1")).toBeInTheDocument();
  });
});

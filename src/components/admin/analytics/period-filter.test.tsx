import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PeriodFilter } from "./period-filter";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: (ziel: string) => push(ziel) }),
  usePathname: () => "/admin/finanzen",
}));

/**
 * Die Felder zeigen den Zeitraum, den die Seite zeigt (BUG-2 zu PROJ-110).
 *
 * „Laufender Monat“ und „Anwenden“ wechseln nur die Adresse — die Komponente
 * bleibt montiert. Der Entwurf stand danach auf dem alten Zeitraum, und der
 * naechste Klick auf „Anwenden“ sprang dorthin zurueck. Diese Pruefungen
 * halten den Abgleich fest, nicht seine Umsetzung: Sie wechseln die Props und
 * sehen in die Felder.
 */
describe("PeriodFilter", () => {
  const von = () => screen.getByLabelText("Von");
  const bis = () => screen.getByLabelText("Bis");

  it("zeigt den uebergebenen Zeitraum", () => {
    render(<PeriodFilter from="2023-05-01" to="2023-05-31" isCustom={false} />);
    expect(von()).toHaveValue("2023-05-01");
    expect(bis()).toHaveValue("2023-05-31");
  });

  it("folgt einem Zeitraumwechsel, ohne neu montiert zu werden", () => {
    const { rerender } = render(
      <PeriodFilter from="2023-05-10" to="2023-05-20" isCustom={true} />
    );
    expect(von()).toHaveValue("2023-05-10");

    // Das ist der Fall „Laufender Monat“: dieselbe Komponente, neue Props.
    rerender(<PeriodFilter from="2026-12-01" to="2026-12-31" isCustom={false} />);
    expect(von()).toHaveValue("2026-12-01");
    expect(bis()).toHaveValue("2026-12-31");
  });

  it("verwirft eine Eingabe, die der Nutzer nicht abgeschickt hat", () => {
    const { rerender } = render(
      <PeriodFilter from="2023-05-01" to="2023-05-31" isCustom={true} />
    );
    fireEvent.change(von(), { target: { value: "2023-05-10" } });
    expect(von()).toHaveValue("2023-05-10");

    // Die Seite wechselt den Zeitraum (etwa durch „Laufender Monat“). Die
    // halbe Eingabe darf dann nicht stehenbleiben -- sonst schickt der
    // naechste Klick auf „Anwenden“ einen Zeitraum ab, den niemand wollte.
    rerender(<PeriodFilter from="2026-12-01" to="2026-12-31" isCustom={false} />);
    expect(von()).toHaveValue("2026-12-01");
  });

  it("zeigt „Laufender Monat“ nur bei einem eigenen Zeitraum", () => {
    const { rerender } = render(
      <PeriodFilter from="2026-12-01" to="2026-12-31" isCustom={false} />
    );
    expect(screen.queryByRole("button", { name: "Laufender Monat" })).not.toBeInTheDocument();

    rerender(<PeriodFilter from="2023-05-10" to="2023-05-20" isCustom={true} />);
    expect(screen.getByRole("button", { name: "Laufender Monat" })).toBeInTheDocument();
  });

  it("meldet ein Enddatum vor dem Startdatum und schickt nichts ab", () => {
    push.mockClear();
    render(<PeriodFilter from="2023-05-01" to="2023-05-31" isCustom={true} />);

    fireEvent.change(bis(), { target: { value: "2023-04-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Anwenden" }));

    expect(screen.getByText("Das Enddatum muss nach dem Startdatum liegen.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("schickt den eingetragenen Zeitraum ab", () => {
    push.mockClear();
    render(<PeriodFilter from="2023-05-01" to="2023-05-31" isCustom={false} />);

    fireEvent.change(von(), { target: { value: "2023-05-10" } });
    fireEvent.change(bis(), { target: { value: "2023-05-20" } });
    fireEvent.click(screen.getByRole("button", { name: "Anwenden" }));

    expect(push).toHaveBeenCalledWith("/admin/finanzen?from=2023-05-10&to=2023-05-20");
  });
});

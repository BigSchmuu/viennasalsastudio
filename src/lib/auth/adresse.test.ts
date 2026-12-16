import { describe, it, expect } from "vitest";
import { gleicheAdresse } from "./adresse";

describe("PROJ-113: Ist das dieselbe E-Mail-Adresse?", () => {
  it("erkennt dieselbe Adresse", () => {
    expect(gleicheAdresse("max@beispiel.at", "max@beispiel.at")).toBe(true);
  });

  it("erkennt sie auch in anderer Schreibweise", () => {
    // Der Fall, für den diese Funktion überhaupt existiert: Sonst ginge eine
    // groß geschriebene Adresse als Änderung durch, Supabase verschickte zwei
    // Mails, und der Kunde wartete auf eine Umstellung, die keine ist.
    expect(gleicheAdresse("Max@Beispiel.at", "max@beispiel.at")).toBe(true);
    expect(gleicheAdresse("MAX@BEISPIEL.AT", "max@beispiel.at")).toBe(true);
  });

  it("stört sich nicht an Leerzeichen am Rand", () => {
    // Mobile Tastaturen hängen gern eines an.
    expect(gleicheAdresse("  max@beispiel.at ", "max@beispiel.at")).toBe(true);
  });

  it("unterscheidet verschiedene Adressen", () => {
    expect(gleicheAdresse("max@beispiel.at", "maxi@beispiel.at")).toBe(false);
    expect(gleicheAdresse("max@beispiel.at", "max@beispiel.de")).toBe(false);
  });

  it("hält ein Leerzeichen in der Mitte auseinander", () => {
    // Nur der Rand wird abgeschnitten — innen steht etwas anderes.
    expect(gleicheAdresse("ma x@beispiel.at", "max@beispiel.at")).toBe(false);
  });

  it("macht aus zwei fehlenden Angaben keinen Treffer", () => {
    // Sonst bräche der Aufrufer mit „ist schon deine Adresse" ab, obwohl er
    // gar keine kennt.
    expect(gleicheAdresse(null, null)).toBe(false);
    expect(gleicheAdresse(undefined, undefined)).toBe(false);
    expect(gleicheAdresse("", "")).toBe(false);
    expect(gleicheAdresse("max@beispiel.at", null)).toBe(false);
    expect(gleicheAdresse(null, "max@beispiel.at")).toBe(false);
  });
});

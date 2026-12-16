import { describe, it, expect } from "vitest";
import {
  anmeldefehler,
  registrierungsfehler,
  bestaetigungsfehler,
  zuruecksetzfehler,
  passwortaenderungsfehler,
  emailaenderungsfehler,
  fehlertext,
} from "./fehler";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";

describe("Auth-Fehler", () => {
  it("unterscheidet beim Anmelden nicht zwischen falschem Passwort und unbekannter Adresse", () => {
    // Sonst ließe sich über das Formular prüfen, wer Kunde ist.
    expect(anmeldefehler("invalid_credentials")).toBe("errInvalidCredentials");
    expect(anmeldefehler(undefined)).toBe("errInvalidCredentials");
  });

  it("lässt die unbestätigte Adresse als eigenen Fall durch", () => {
    expect(anmeldefehler("email_not_confirmed")).toBe("email_not_confirmed");
  });

  it("benennt ein erreichtes Mailversand-Limit — überall gleich", () => {
    // Der gemeldete Fall: „Registrierung fehlgeschlagen, bitte erneut" —
    // und der nächste Versuch scheiterte genauso.
    for (const f of [anmeldefehler, registrierungsfehler, bestaetigungsfehler, zuruecksetzfehler]) {
      expect(f("over_email_send_rate_limit")).toBe("errEmailRateLimit");
      expect(f("over_request_rate_limit")).toBe("errRequestRateLimit");
    }
  });

  it("erkennt ein schwaches Passwort bei Registrierung und Zurücksetzen", () => {
    expect(registrierungsfehler("weak_password")).toBe("weakPassword");
    expect(zuruecksetzfehler("weak_password")).toBe("weakPassword");
  });

  it("fällt auf die jeweilige Vorgangsmeldung zurück", () => {
    expect(registrierungsfehler("irgendwas")).toBe("errSignupFailed");
    expect(bestaetigungsfehler("irgendwas")).toBe("errResendFailed");
    expect(zuruecksetzfehler("irgendwas")).toBe("errLinkExpired");
  });

  it("benennt beim Ändern im Profil die eigenen Fälle", () => {
    // „Link abgelaufen" wäre hier Unsinn: Es war kein Link im Spiel.
    expect(passwortaenderungsfehler("same_password")).toBe("errSamePassword");
    expect(passwortaenderungsfehler("weak_password")).toBe("weakPassword");
    expect(passwortaenderungsfehler("reauthentication_needed")).toBe("errReauthNeeded");
    expect(passwortaenderungsfehler("over_request_rate_limit")).toBe("errRequestRateLimit");
    expect(passwortaenderungsfehler("irgendwas")).toBe("errPasswordChangeFailed");
  });

  it("benennt beim Adresswechsel die vergebene Adresse (PROJ-113)", () => {
    // Der Fall, der sonst als "hat nicht geklappt" durchginge -- und der
    // Kunde versuchte es wieder und wieder mit derselben Adresse.
    expect(emailaenderungsfehler("email_exists")).toBe("errEmailInUse");
    expect(emailaenderungsfehler("email_address_already_in_use")).toBe("errEmailInUse");
  });

  it("schickt eine abgelehnte Adresse an das Feld statt in den Fehlerkasten", () => {
    // Am 2026-12-16 gegen die Testdatenbank nachgemessen: Der Dienst antwortet
    // `email_address_invalid`. Dann gehoert "ungueltige E-Mail-Adresse" dorthin,
    // wo sie eingetippt wurde.
    expect(emailaenderungsfehler("email_address_invalid")).toBe("valEmailInvalid");
  });

  it("deutet den Sammelposten validation_failed nicht als Adressfehler", () => {
    // Der Dienst benutzt den Code fuer allerlei. Als "ungueltige Adresse" ans
    // Feld geschrieben, suchte der Kunde an einer Adresse, mit der nichts ist.
    expect(emailaenderungsfehler("validation_failed")).toBe("errEmailChangeFailed");
  });

  it("kennt beim Adresswechsel dieselben Grenzen wie ueberall", () => {
    expect(emailaenderungsfehler("over_email_send_rate_limit")).toBe("errEmailRateLimit");
    expect(emailaenderungsfehler("over_request_rate_limit")).toBe("errRequestRateLimit");
    expect(emailaenderungsfehler("reauthentication_needed")).toBe("errReauthNeeded");
    expect(emailaenderungsfehler("irgendwas")).toBe("errEmailChangeFailed");
  });

  it("hat für jeden Schlüssel einen deutschen und einen englischen Text", () => {
    const schluessel = [
      "errInvalidCredentials",
      "errSignupFailed",
      "errResendFailed",
      "errLinkExpired",
      "errEmailRateLimit",
      "errRequestRateLimit",
      "errInvalidInput",
      "weakPassword",
      "valEmailRequired",
      "valEmailInvalid",
      "valPasswordRequired",
      "valConfirmRequired",
      "valPasswordsDiffer",
      "passwordHint",
      // PROJ-73
      "errCurrentPasswordWrong",
      "errSamePassword",
      "errSessionExpired",
      "errPasswordChangeFailed",
      "errReauthNeeded",
      "currentPassword",
      "passwordChanged",
      // PROJ-113
      "errEmailInUse",
      "errSameEmail",
      "errEmailChangeFailed",
      "currentEmail",
      "newEmail",
      "saveEmail",
      "savingEmail",
      "emailChangeRequested",
      "emailChangePending",
      "emailChangePendingHint",
      "emailChangePasswordHint",
    ];
    for (const [sprache, texte] of [["de", de.auth], ["en", en.auth]] as const) {
      const fehlend = schluessel.filter((k) => !(k in texte));
      expect(fehlend, `Fehlt in ${sprache}.json`).toEqual([]);
    }
  });

  it("zeigt Unbekanntes unverändert statt einer leeren Stelle", () => {
    const t = Object.assign((k: string) => `übersetzt:${k}`, { has: (k: string) => k === "bekannt" });
    expect(fehlertext(t, "bekannt")).toBe("übersetzt:bekannt");
    expect(fehlertext(t, "roher Text")).toBe("roher Text");
  });
});

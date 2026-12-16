/**
 * Fehler bei Anmeldung und Registrierung — als Schlüssel, nicht als Satz.
 *
 * Die Server-Aktionen gaben fertige deutsche Sätze zurück („E-Mail oder
 * Passwort falsch"), und das Formular zeigte sie unverändert an. Auf der
 * englischen Seite stand deshalb Deutsch. Jetzt kommt ein Schlüssel aus dem
 * Namensraum `auth`, und das Formular übersetzt ihn in die Sprache der Seite.
 *
 * Zweiter Grund, und der wiegt schwerer: Jeder Supabase-Fehler außer
 * „schwaches Passwort" wurde zu derselben Meldung „Registrierung
 * fehlgeschlagen". Ein erreichtes Mailversand-Limit war davon nicht zu
 * unterscheiden — weder für den Kunden, der es immer wieder versuchte, noch
 * für den Betreiber, der den Fehler suchte. Gemeldet aus dem Betrieb am
 * 2026-09-13.
 */

/** Die Schlüssel, die eine Auth-Aktion zurückgeben kann. */
export type AuthFehler =
  | "errInvalidCredentials"
  | "errSignupFailed"
  | "errResendFailed"
  | "errLinkExpired"
  | "errEmailRateLimit"
  | "errRequestRateLimit"
  | "errInvalidInput"
  | "weakPassword"
  /** PROJ-73: beim Ändern im angemeldeten Zustand. */
  | "errCurrentPasswordWrong"
  | "errSamePassword"
  | "errSessionExpired"
  | "errPasswordChangeFailed"
  | "errReauthNeeded"
  /** PROJ-113: beim Aendern der E-Mail-Adresse im angemeldeten Zustand. */
  | "errEmailInUse"
  | "errSameEmail"
  | "errEmailChangeFailed"
  | "valEmailInvalid"
  /** PROJ-92: Die Anfrage kam nicht zu Ende — siehe lib/auth/verbindung.ts. */
  | "errConnectionLost"
  /** Bleibt ein Code: Das Anmeldeformular zeigt dafür einen eigenen Block. */
  | "email_not_confirmed";

/**
 * Die Grenzen, die für jede Auth-Aktion gleich sind.
 *
 * Steht vor den vorgangsspezifischen Fällen: Ob die Mail wegen eines Limits
 * nicht hinausging, ist die Auskunft, die der Kunde braucht — „bitte versuche
 * es erneut" wäre hier genau falsch, denn der nächste Versuch scheitert
 * genauso.
 */
function gemeinsameGrenzen(code: string | undefined): AuthFehler | null {
  if (code === "over_email_send_rate_limit") return "errEmailRateLimit";
  if (code === "over_request_rate_limit") return "errRequestRateLimit";
  return null;
}

export function anmeldefehler(code: string | undefined): AuthFehler {
  if (code === "email_not_confirmed") return "email_not_confirmed";
  // Ein falsches Passwort und eine unbekannte Adresse bleiben bewusst dieselbe
  // Meldung: Sonst ließe sich über das Formular prüfen, wer Kunde ist.
  return gemeinsameGrenzen(code) ?? "errInvalidCredentials";
}

export function registrierungsfehler(code: string | undefined): AuthFehler {
  if (code === "weak_password") return "weakPassword";
  return gemeinsameGrenzen(code) ?? "errSignupFailed";
}

export function bestaetigungsfehler(code: string | undefined): AuthFehler {
  return gemeinsameGrenzen(code) ?? "errResendFailed";
}

/**
 * Passwort ändern im angemeldeten Zustand (PROJ-73).
 *
 * Hier gibt es keinen Grund, zurückhaltend zu sein: Wer das Formular sieht, ist
 * angemeldet und kennt sein Konto. „Das aktuelle Passwort stimmt nicht" verrät
 * ihm nichts, was er nicht selbst eingegeben hat — und ohne diesen Satz sucht
 * er den Fehler bei den neuen Feldern.
 */
export function passwortaenderungsfehler(code: string | undefined): AuthFehler {
  if (code === "weak_password") return "weakPassword";
  // Supabase nennt es `same_password`; älteren Fassungen entfährt stattdessen
  // eine Meldung mit „should be different".
  if (code === "same_password") return "errSamePassword";
  if (code === "reauthentication_needed") return "errReauthNeeded";
  return gemeinsameGrenzen(code) ?? "errPasswordChangeFailed";
}

/**
 * E-Mail-Adresse aendern im angemeldeten Zustand (PROJ-113).
 *
 * Zwei Faelle bekommen einen eigenen Satz, weil sie sonst als "hat nicht
 * geklappt" durchgingen und der Kunde es wieder und wieder versuchte:
 *
 * - Die Adresse gehoert schon zu einem Konto. Das ist eine Auskunft, keine
 *   Stoerung -- und sie verraet nichts, was der Eingebende nicht selbst
 *   eingetippt hat. (Beim Anmeldeformular waere dasselbe eine Auskunft
 *   darueber, wer Kunde ist; dort bleibt es deshalb bewusst unscharf.)
 * - Die Adresse ist schon seine eigene. Den Fall faengt die Aktion ab, bevor
 *   eine Mail hinausgeht; der Schluessel steht trotzdem hier, damit beide Wege
 *   denselben Satz zeigen.
 *
 * Eine abgelehnte Adresse gibt den Schluessel der Formularpruefung zurueck:
 * Der Anmeldedienst prueft strenger als Zod, und "ungueltige E-Mail-Adresse"
 * gehoert ans Feld, nicht in einen allgemeinen Fehler.
 *
 * NACHGEMESSEN AM 2026-12-16 gegen die Testdatenbank, weil geraten hier nichts
 * taugt: Der Dienst antwortet `email_address_invalid` (Status 400) -- und zwar
 * auch dann, wenn nicht die neue, sondern die **bisherige** Adresse ihm nicht
 * genuegt; die Meldung nannte im Versuch die bisherige. In der Produktion kann
 * das nicht vorkommen: Wer angemeldet ist, hat sich mit einer gueltigen Adresse
 * registriert und sie bestaetigt. Erreichbar ist der Fall nur mit Konten, deren
 * Adresse auf `.test` endet, also in den Pruefungen.
 *
 * `validation_failed` steht hier bewusst **nicht**: Der Dienst benutzt diesen
 * Code als Sammelposten fuer allerlei abgelehnte Anfragen. Ihn als "ungueltige
 * E-Mail-Adresse" ans Feld zu schreiben hiesse, den Kunden an einer Adresse
 * suchen zu lassen, mit der nichts ist.
 */
export function emailaenderungsfehler(code: string | undefined): AuthFehler {
  if (code === "email_exists" || code === "email_address_already_in_use") return "errEmailInUse";
  if (code === "email_address_invalid") return "valEmailInvalid";
  if (code === "reauthentication_needed") return "errReauthNeeded";
  return gemeinsameGrenzen(code) ?? "errEmailChangeFailed";
}

export function zuruecksetzfehler(code: string | undefined): AuthFehler {
  // Vor der Link-Meldung prüfen: Ein abgelehntes Passwort hat mit dem Link
  // nichts zu tun, und „Link abgelaufen" schickt den Kunden auf die falsche
  // Fährte.
  if (code === "weak_password") return "weakPassword";
  return gemeinsameGrenzen(code) ?? "errLinkExpired";
}

/**
 * Den Schlüssel in der Sprache der Seite anzeigen.
 *
 * Unbekanntes kommt unverändert durch statt als leere Stelle: Ein roher Text
 * ist ein Fehler, den man sieht und melden kann — eine leere Fehlermeldung
 * ist einer, den niemand bemerkt.
 */
export function fehlertext(
  t: { (schluessel: string): string; has: (schluessel: string) => boolean },
  schluessel: string
): string {
  return t.has(schluessel) ? t(schluessel) : schluessel;
}

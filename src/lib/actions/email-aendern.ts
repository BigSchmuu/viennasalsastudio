"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPruefClient } from "@/lib/supabase/pruefung";
import { emailaenderungsfehler, passwortaenderungsfehler } from "@/lib/auth/fehler";
import { changeEmailSchema } from "@/lib/validations/auth";
import { gleicheAdresse } from "@/lib/auth/adresse";
import type { ActionResult } from "@/lib/actions/auth";

/**
 * Die eigene E-Mail-Adresse im angemeldeten Zustand ändern (PROJ-113).
 *
 * Die Reihenfolge ist dieselbe wie beim Passwort (PROJ-73) und aus demselben
 * Grund nicht beliebig:
 *
 * 1. Eingaben prüfen — ohne Rückfrage an Supabase.
 * 2. Die neue Adresse gegen die aktuelle halten. Vor der Passwortprüfung, damit
 *    ein Kunde, der aus Versehen seine eigene Adresse einträgt, nicht erst eine
 *    Anmeldung und dann eine Mail auslöst.
 * 3. Das **aktuelle** Passwort gegenprüfen, über eine cookie-freie Verbindung
 *    (lib/supabase/pruefung.ts). Mit dem gewöhnlichen Server-Client ginge dabei
 *    die laufende Sitzung verloren.
 * 4. Die Änderung anstoßen.
 *
 * WARUM SCHRITT 3 NICHT VERZICHTBAR IST. Eine Adressänderung ist der kürzeste
 * Weg zur Kontoübernahme: Wer an einer offenen Sitzung sitzt, tauscht die
 * Anmeldeadresse und lässt sich danach selbst ein Passwort zuschicken. Das
 * Passwort ist die einzige Hürde, die ein offener Browser nicht mitbringt.
 *
 * WAS HIER ANDERS IST ALS BEIM PASSWORT. `passwortAendern` meldet am Ende die
 * anderen Geräte ab und räumt damit zugleich die Sitzung weg, die Schritt 3 bei
 * Supabase angelegt hat. Hier wäre das falsch: Die Adresse ist noch gar nicht
 * geändert, sondern erst angefordert — jemanden dafür aus seinen anderen
 * Geräten zu werfen, wäre eine Strafe für eine Absichtserklärung. Stattdessen
 * wird genau die eine Prüf-Sitzung beendet (`scope: "local"` auf der
 * Prüfverbindung, deren laufende Sitzung sie ist), und die echten Geräte des
 * Kunden bleiben unberührt.
 *
 * WAS DANACH PASSIERT, PASSIERT NICHT HIER. Supabase verschickt die
 * Bestätigungsmails; wirksam wird die neue Adresse erst, wenn beide Links
 * eingelöst sind („Secure email change"). Eingelöst werden sie über
 * /auth/confirm → /bestaetigen, denselben Weg wie jeder andere Einmal-Link —
 * `email_change` steht dort seit jeher in der Liste der gültigen Typen.
 */
export async function emailAendern(formData: FormData): Promise<ActionResult> {
  const parsed = changeEmailSchema.safeParse({
    email: formData.get("email"),
    currentPassword: formData.get("currentPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "errInvalidInput" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Kein Konto, keine Adresse: Das Formular stand offen, während die Sitzung
  // ablief. Still zu verwerfen wäre richtig, still zu ändern wäre falsch —
  // gesagt werden muss es trotzdem.
  if (!user?.email) {
    return { error: "errSessionExpired" };
  }

  if (gleicheAdresse(parsed.data.email, user.email)) {
    return { error: "errSameEmail" };
  }

  const pruef = createPruefClient();
  const { error: pruefFehler } = await pruef.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (pruefFehler) {
    // Ein Limit wird benannt, statt als „Passwort falsch" durchzugehen: Sonst
    // tippt jemand dasselbe richtige Passwort immer wieder ein. Dieselbe
    // Abbildung wie beim Passwortwechsel — geprüft wird ja dasselbe.
    const grund = passwortaenderungsfehler(pruefFehler.code);
    return { error: grund === "errPasswordChangeFailed" ? "errCurrentPasswordWrong" : grund };
  }

  const { error } = await supabase.auth.updateUser({ email: parsed.data.email });

  // Die Prüf-Sitzung aufräumen, in beiden Fällen: Sie wurde nur zum Nachsehen
  // angelegt und hält danach niemand mehr. Ein Fehler dabei darf die Aktion
  // nicht umwerfen — die Änderung ist dann schon angefordert, und
  // „fehlgeschlagen" verleitete zum zweiten Versuch.
  const { error: aufraeumFehler } = await pruef.auth.signOut({ scope: "local" });
  if (aufraeumFehler) {
    console.error("emailAendern: Prüf-Sitzung blieb stehen", {
      code: aufraeumFehler.code,
      status: aufraeumFehler.status,
    });
  }

  if (error) {
    return { error: emailaenderungsfehler(error.code) };
  }

  // Damit das Profil die angeforderte Adresse zeigt: Sie steht in
  // `user.new_email` und kommt aus derselben Abfrage wie die aktuelle.
  revalidatePath("/profil");
  return { success: true };
}

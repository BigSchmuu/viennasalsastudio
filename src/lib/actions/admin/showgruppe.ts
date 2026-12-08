"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { heuteInWien } from "@/lib/constants/zeitzone";
import { showGroupDancerSchema } from "@/lib/validations/admin";
import type { ActionResult } from "@/lib/actions/types";

const SEITE = "/admin/showgruppe";

/** Doppelter Name — der Eindeutigkeitsindex auf `lower(btrim(name))`. */
const NAME_DOPPELT = "23505";

function notizOderNull(wert: FormDataEntryValue | null): string | null {
  const text = String(wert ?? "").trim();
  return text === "" ? null : text;
}

export async function taenzerAnlegen(formData: FormData): Promise<ActionResult> {
  const parsed = showGroupDancerSchema.safeParse({
    name: formData.get("name"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { supabase, user } = await requireAdmin();
  const { error } = await supabase.from("show_group_dancers").insert({
    name: parsed.data.name,
    note: notizOderNull(formData.get("note")),
    joined_on: heuteInWien(),
    created_by: user.id,
  });

  if (error) {
    if (error.code === NAME_DOPPELT) {
      return {
        error: `„${parsed.data.name}" steht schon auf der Liste. Gibt es zwei mit diesem Namen, schreibe den Anfangsbuchstaben des Nachnamens dazu.`,
      };
    }
    return { error: "Der Tänzer konnte nicht angelegt werden." };
  }

  revalidatePath(SEITE);
  return { success: true };
}

export async function taenzerSpeichern(id: string, formData: FormData): Promise<ActionResult> {
  const parsed = showGroupDancerSchema.safeParse({
    name: formData.get("name"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("show_group_dancers")
    .update({ name: parsed.data.name, note: notizOderNull(formData.get("note")) })
    .eq("id", id);

  if (error) {
    if (error.code === NAME_DOPPELT) {
      return { error: `„${parsed.data.name}" steht schon auf der Liste.` };
    }
    return { error: "Die Änderung konnte nicht gespeichert werden." };
  }

  revalidatePath(SEITE);
  return { success: true };
}

/**
 * Austritt und Rückkehr.
 *
 * Der Austritt ist ein Datum, kein Löschen: Die Haken vergangener Zyklen
 * bleiben damit erhalten. Ein Rückkehrer verliert sein `left_on` wieder und
 * steht in der laufenden Liste, ohne dass seine Geschichte verschwindet.
 */
export async function austrittSetzen(id: string, ausgetreten: boolean): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("show_group_dancers")
    .update({ left_on: ausgetreten ? heuteInWien() : null })
    .eq("id", id);

  if (error) {
    return { error: "Der Austritt konnte nicht gespeichert werden." };
  }

  revalidatePath(SEITE);
  return { success: true };
}

/**
 * Löschen gibt es nur für eine Zeile ohne jeden Haken — einen Tippfehler also.
 *
 * Wer schon bezahlt hat, wird ausgetragen und nicht gelöscht. `on delete
 * cascade` würde die Beitragsnachweise mitnehmen, und ein Geldnachweis
 * verschwindet nicht, weil jemand die Gruppe verlässt. Die Regel steht hier
 * und nicht in der Datenbank, weil sie eine Auskunft braucht und keinen
 * Abbruch: Der Betreiber soll erfahren, was er stattdessen tun kann.
 */
export async function taenzerLoeschen(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();

  const { count, error: zaehlFehler } = await supabase
    .from("show_group_payments")
    .select("id", { count: "exact", head: true })
    .eq("dancer_id", id);

  // Ein Lesefehler darf hier nicht als „keine Haken" durchgehen: Sonst löscht
  // die Antwort auf eine gescheiterte Frage die Nachweise mit.
  if (zaehlFehler) {
    return { error: "Die abgehakten Zyklen konnten nicht geprüft werden. Bitte neu laden." };
  }
  if ((count ?? 0) > 0) {
    return {
      error:
        "Dieser Tänzer hat schon abgehakte Zyklen. Trage ihn als ausgetreten ein — dann verschwindet er aus der laufenden Liste, und die bezahlten Beiträge bleiben nachweisbar.",
    };
  }

  const { error } = await supabase.from("show_group_dancers").delete().eq("id", id);
  if (error) {
    return { error: "Der Tänzer konnte nicht gelöscht werden." };
  }

  revalidatePath(SEITE);
  return { success: true };
}

/**
 * Der Haken selbst.
 *
 * Bezahlt = es gibt eine Zeile. Beide Richtungen sind absichtlich
 * widerspruchsfrei gegen doppeltes Klicken: Ein zweites Einfügen scheitert am
 * Eindeutigkeitsindex und gilt trotzdem als Erfolg, ein Löschen ohne Treffer
 * ebenso. Zwei Klicks hintereinander dürfen nicht in einer Fehlermeldung
 * enden, die nichts bedeutet.
 */
export async function beitragUmschalten(
  dancerId: string,
  cycleId: string,
  bezahlt: boolean,
): Promise<ActionResult> {
  const { supabase, user } = await requireAdmin();

  if (bezahlt) {
    // PROJ-110: Der Beitrag wird am Haken festgehalten, nicht spaeter
    // nachgeschlagen — eine Beitragserhöhung darf keinen alten Zyklus
    // rückwirkend verändern. Ist noch kein Beitrag hinterlegt, bleibt der
    // Haken ohne Betrag: Die Liste gab es vor der Beitragshöhe (PROJ-108) und
    // soll weiter funktionieren. Der Finanzüberblick nennt diese Haken.
    const { data: einstellung } = await supabase
      .from("show_group_settings")
      .select("fee")
      .maybeSingle();

    const { error } = await supabase.from("show_group_payments").insert({
      dancer_id: dancerId,
      cycle_id: cycleId,
      marked_by: user.id,
      amount: einstellung?.fee ?? null,
    });
    if (error && error.code !== NAME_DOPPELT) {
      return { error: "Der Haken konnte nicht gesetzt werden." };
    }
  } else {
    const { error } = await supabase
      .from("show_group_payments")
      .delete()
      .eq("dancer_id", dancerId)
      .eq("cycle_id", cycleId);
    if (error) {
      return { error: "Der Haken konnte nicht entfernt werden." };
    }
  }

  revalidatePath(SEITE);
  return { success: true };
}

"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import type { ActionResult } from "@/lib/actions/types";

const SEITE = "/admin/finanzen";
const AUSGABEN = "/admin/finanzen/ausgaben";
const KURSKOSTEN = "/admin/finanzen/kurskosten";

/** Doppelter Name — der Eindeutigkeitsindex auf `lower(btrim(name))`. */
const NAME_DOPPELT = "23505";

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Obergrenzen mit Grund, nicht aus Vorsicht: Ein Tippfehler wie 120000 statt
 * 1200,00 darf nicht als Monatsmiete in die Jahreszahlen wandern.
 */
const BETRAG_MAX = 100_000;
const SATZ_MAX = 5_000;

const datumSchema = z.string().regex(DATUM, "Bitte ein Datum angeben");

/** Der Vortag, als JJJJ-MM-TT. Mittag in UTC, damit keine Zeitzone kippt. */
function tagDavor(datum: string): string {
  const d = new Date(datum + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Kategorien
// ---------------------------------------------------------------------------

const kategorieSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Bitte einen Namen angeben")
    .max(60, "Der Name darf höchstens 60 Zeichen haben"),
});

export async function kategorieAnlegen(formData: FormData): Promise<ActionResult> {
  const parsed = kategorieSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("expense_categories")
    .insert({ name: parsed.data.name });

  if (error) {
    if (error.code === NAME_DOPPELT) {
      return { error: `Die Kategorie "${parsed.data.name}" gibt es schon.` };
    }
    return { error: "Die Kategorie konnte nicht angelegt werden." };
  }

  revalidatePath(AUSGABEN);
  revalidatePath(SEITE);
  return { success: true };
}

export async function kategorieUmbenennen(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Ungültige Kategorie" };
  const parsed = kategorieSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("expense_categories")
    .update({ name: parsed.data.name })
    .eq("id", id);

  if (error) {
    if (error.code === NAME_DOPPELT) {
      return { error: `Die Kategorie "${parsed.data.name}" gibt es schon.` };
    }
    return { error: "Die Kategorie konnte nicht umbenannt werden." };
  }

  revalidatePath(AUSGABEN);
  revalidatePath(SEITE);
  return { success: true };
}

/**
 * Stilllegen statt Löschen: Eine benutzte Kategorie zu entfernen würde alten
 * Ausgaben ihre Zuordnung nehmen. Die Datenbank lässt Löschen gar nicht zu —
 * es gibt keine DELETE-Richtlinie.
 */
export async function kategorieStilllegen(
  id: string,
  aktiv: boolean
): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Ungültige Kategorie" };

  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("expense_categories")
    .update({ active: aktiv })
    .eq("id", id);

  if (error) return { error: "Die Kategorie konnte nicht geändert werden." };

  revalidatePath(AUSGABEN);
  revalidatePath(SEITE);
  return { success: true };
}

// ---------------------------------------------------------------------------
// Ausgabenposten
// ---------------------------------------------------------------------------

const ausgabeBasis = {
  categoryId: z.string().uuid("Bitte eine Kategorie wählen"),
  amount: z
    .number({ message: "Bitte einen gültigen Betrag eingeben" })
    .positive("Der Betrag muss größer als null sein")
    .max(BETRAG_MAX, "Der Betrag erscheint unrealistisch hoch"),
  note: z.string().trim().max(500, "Die Notiz darf höchstens 500 Zeichen haben"),
};

const einmaligSchema = z.object({
  ...ausgabeBasis,
  kind: z.literal("einmalig"),
  dueOn: datumSchema,
});

const monatlichSchema = z
  .object({
    ...ausgabeBasis,
    kind: z.literal("monatlich"),
    validFrom: datumSchema,
    validTo: datumSchema.nullable(),
    // 1 bis 28: Den 29., 30. und 31. gibt es nicht in jedem Monat, und ein
    // stilles Verschieben würde darüber entscheiden, ob ein Posten in einen
    // Teil-Zeitraum fällt.
    dueDay: z
      .number({ message: "Bitte einen Fälligkeitstag angeben" })
      .int()
      .min(1, "Der Fälligkeitstag liegt zwischen 1 und 28")
      .max(28, "Der Fälligkeitstag liegt zwischen 1 und 28"),
  })
  .refine((d) => d.validTo === null || d.validTo >= d.validFrom, {
    message: "Das Ende darf nicht vor dem Beginn liegen",
    path: ["validTo"],
  });

function leseAusgabe(formData: FormData) {
  const kind = String(formData.get("kind") ?? "");
  const gemeinsam = {
    categoryId: String(formData.get("category_id") ?? ""),
    amount: Number(formData.get("amount")),
    note: String(formData.get("note") ?? ""),
  };

  if (kind === "monatlich") {
    const bis = String(formData.get("valid_to") ?? "").trim();
    return monatlichSchema.safeParse({
      ...gemeinsam,
      kind: "monatlich",
      validFrom: String(formData.get("valid_from") ?? ""),
      validTo: bis === "" ? null : bis,
      dueDay: Number(formData.get("due_day")),
    });
  }

  return einmaligSchema.safeParse({
    ...gemeinsam,
    kind: "einmalig",
    dueOn: String(formData.get("due_on") ?? ""),
  });
}

type AusgabeZeile = {
  category_id: string;
  amount: number;
  note: string | null;
  kind: string;
  due_on: string | null;
  valid_from: string | null;
  valid_to: string | null;
  due_day: number | null;
};

function zeileAus(daten: z.infer<typeof einmaligSchema> | z.infer<typeof monatlichSchema>): AusgabeZeile {
  const note = daten.note.trim() === "" ? null : daten.note.trim();
  if (daten.kind === "monatlich") {
    return {
      category_id: daten.categoryId,
      amount: daten.amount,
      note,
      kind: "monatlich",
      due_on: null,
      valid_from: daten.validFrom,
      valid_to: daten.validTo,
      due_day: daten.dueDay,
    };
  }
  return {
    category_id: daten.categoryId,
    amount: daten.amount,
    note,
    kind: "einmalig",
    due_on: daten.dueOn,
    valid_from: null,
    valid_to: null,
    due_day: null,
  };
}

export async function ausgabeAnlegen(formData: FormData): Promise<ActionResult> {
  const parsed = leseAusgabe(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { supabase, user } = await requireAdmin();
  const { error } = await supabase
    .from("expenses")
    .insert({ ...zeileAus(parsed.data), created_by: user.id });

  if (error) return { error: "Die Ausgabe konnte nicht gespeichert werden." };

  revalidatePath(AUSGABEN);
  revalidatePath(SEITE);
  return { success: true };
}

export async function ausgabeSpeichern(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Ungültige Ausgabe" };
  const parsed = leseAusgabe(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("expenses")
    .update(zeileAus(parsed.data))
    .eq("id", id);

  if (error) return { error: "Die Ausgabe konnte nicht gespeichert werden." };

  revalidatePath(AUSGABEN);
  revalidatePath(SEITE);
  return { success: true };
}

export async function ausgabeLoeschen(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Ungültige Ausgabe" };

  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("expenses").delete().eq("id", id);

  if (error) return { error: "Die Ausgabe konnte nicht entfernt werden." };

  revalidatePath(AUSGABEN);
  revalidatePath(SEITE);
  return { success: true };
}

// ---------------------------------------------------------------------------
// Kurskosten
// ---------------------------------------------------------------------------

const kurskostenSchema = z.object({
  courseId: z.string().uuid("Ungültiger Kurs"),
  rent: z
    .number({ message: "Bitte einen gültigen Mietbetrag eingeben" })
    .min(0, "Die Miete darf nicht negativ sein")
    .max(SATZ_MAX, "Der Betrag erscheint unrealistisch hoch — er gilt je Termin"),
  fee: z
    .number({ message: "Bitte einen gültigen Honorarbetrag eingeben" })
    .min(0, "Das Honorar darf nicht negativ sein")
    .max(SATZ_MAX, "Der Betrag erscheint unrealistisch hoch — er gilt je Termin"),
  validFrom: datumSchema,
});

/**
 * Speichert Miete und Honorar je Termin für einen Kurs.
 *
 * Eine Änderung überschreibt nicht, sondern legt eine neue Zeile an und
 * schließt die vorige am Tag davor: Sonst würde eine Honorarerhöhung jeden
 * vergangenen Monat rückwirkend verändern.
 */
export async function kurskostenSpeichern(formData: FormData): Promise<ActionResult> {
  const parsed = kurskostenSchema.safeParse({
    courseId: String(formData.get("course_id") ?? ""),
    rent: Number(formData.get("rent")),
    fee: Number(formData.get("fee")),
    validFrom: String(formData.get("valid_from") ?? ""),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }
  const { courseId, rent, fee, validFrom } = parsed.data;

  const { supabase, user } = await requireAdmin();

  // Gibt es für genau diesen Tag schon einen Satz, ist das eine Korrektur.
  const { data: gleicherTag, error: leseFehler } = await supabase
    .from("course_costs")
    .select("id")
    .eq("course_id", courseId)
    .eq("valid_from", validFrom)
    .maybeSingle();

  if (leseFehler) return { error: "Die Kurskosten konnten nicht gelesen werden." };

  if (gleicherTag) {
    const { error } = await supabase
      .from("course_costs")
      .update({ rent, fee })
      .eq("id", gleicherTag.id);
    if (error) return { error: "Die Kurskosten konnten nicht gespeichert werden." };
    revalidatePath(KURSKOSTEN);
    revalidatePath(SEITE);
    return { success: true };
  }

  // Den offenen Satz davor beenden, damit sich die Zeiträume nicht überlappen.
  const { error: schliessFehler } = await supabase
    .from("course_costs")
    .update({ valid_to: tagDavor(validFrom) })
    .eq("course_id", courseId)
    .is("valid_to", null)
    .lt("valid_from", validFrom);

  if (schliessFehler) {
    return { error: "Der vorige Satz konnte nicht beendet werden." };
  }

  const { error } = await supabase.from("course_costs").insert({
    course_id: courseId,
    rent,
    fee,
    valid_from: validFrom,
    created_by: user.id,
  });

  if (error) {
    if (error.message.includes("overlaps an existing one")) {
      return {
        error:
          "Für diesen Zeitraum gibt es schon einen Satz. Beende ihn zuerst oder wähle ein späteres Datum.",
      };
    }
    return { error: "Die Kurskosten konnten nicht gespeichert werden." };
  }

  revalidatePath(KURSKOSTEN);
  revalidatePath(SEITE);
  return { success: true };
}

export async function kurskostenLoeschen(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Ungültiger Satz" };

  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("course_costs").delete().eq("id", id);

  if (error) return { error: "Der Satz konnte nicht entfernt werden." };

  revalidatePath(KURSKOSTEN);
  revalidatePath(SEITE);
  return { success: true };
}

// ---------------------------------------------------------------------------
// Der Showgruppen-Beitrag
// ---------------------------------------------------------------------------

const beitragSchema = z.object({
  fee: z
    .number({ message: "Bitte einen gültigen Beitrag eingeben" })
    .positive("Der Beitrag muss größer als null sein")
    .max(1_000, "Der Beitrag erscheint unrealistisch hoch"),
  nachtragen: z.boolean(),
});

/**
 * Setzt den Beitrag der Showgruppe und trägt ihn auf Wunsch bei den schon
 * gesetzten Haken nach.
 *
 * Nachtragen ist eine eigene Entscheidung und kein Nebeneffekt: Die Haken aus
 * der Zeit vor PROJ-110 haben keinen Betrag, und ob der heutige Beitrag für
 * sie der richtige ist, weiß nur der Betreiber.
 */
export async function showgruppenBeitragSpeichern(
  formData: FormData
): Promise<ActionResult> {
  const parsed = beitragSchema.safeParse({
    fee: Number(formData.get("fee")),
    nachtragen: formData.get("nachtragen") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("show_group_settings")
    .update({ fee: parsed.data.fee, updated_at: new Date().toISOString() })
    .eq("only_row", true);

  if (error) return { error: "Der Beitrag konnte nicht gespeichert werden." };

  if (parsed.data.nachtragen) {
    const { error: nachtragFehler } = await supabase.rpc(
      "showgruppen_betraege_nachtragen"
    );
    if (nachtragFehler) {
      return {
        error:
          "Der Beitrag ist gespeichert, aber die bestehenden Haken konnten nicht nachgetragen werden.",
      };
    }
  }

  revalidatePath("/admin/showgruppe");
  revalidatePath(SEITE);
  return { success: true };
}

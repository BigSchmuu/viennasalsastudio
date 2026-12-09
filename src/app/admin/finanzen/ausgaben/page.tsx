import { heuteInWien } from "@/lib/constants/zeitzone";
import { createClient } from "@/lib/supabase/server";
import { ladeAusgaben, ladeKategorien } from "@/lib/finanzen/laden";
import {
  AusgabenManager,
  type AusgabeZeile,
} from "@/components/admin/finanzen/ausgaben-manager";

/**
 * Ausgaben und Kategorien pflegen (PROJ-110).
 *
 * Geladen wird mit Fehlerwurf: Eine leere Liste sähe aus wie „noch keine
 * Ausgabe eingetragen" — und verführte dazu, dieselbe Ausgabe ein zweites Mal
 * einzutragen.
 */
export default async function AusgabenPage() {
  const supabase = await createClient();

  let posten: Awaited<ReturnType<typeof ladeAusgaben>>;
  let kategorien: Awaited<ReturnType<typeof ladeKategorien>>;
  try {
    [posten, kategorien] = await Promise.all([
      ladeAusgaben(supabase),
      ladeKategorien(supabase),
    ]);
  } catch (fehler) {
    console.error("Ausgaben-Seite", fehler);
    return (
      <div className="rounded-card border border-destructive/40 bg-destructive/5 px-4 py-6 text-sm">
        <p className="font-medium">Die Ausgaben konnten nicht geladen werden.</p>
        <p className="mt-1 text-muted-foreground">
          Bitte lade die Seite neu. Solange dieser Hinweis steht, ist die Liste unvollständig —
          trage nichts Neues ein, es könnte doppelt werden.
        </p>
      </div>
    );
  }

  const namen = new Map(kategorien.map((k) => [k.id, k.name]));

  const zeilen: AusgabeZeile[] = posten
    .map((p) => ({
      id: p.id,
      kategorieId: p.kategorieId,
      kategorieName: namen.get(p.kategorieId) ?? "Unbekannte Kategorie",
      betrag: p.betrag,
      art: p.art,
      faelligAm: p.faelligAm,
      gueltigAb: p.gueltigAb,
      gueltigBis: p.gueltigBis,
      faelligTag: p.faelligTag,
      notiz: p.notiz,
    }))
    // Die Regeln zuerst, danach die einmaligen Posten mit dem jüngsten oben:
    // Die Regeln sind der Bestand, die einmaligen das Tagesgeschäft.
    .sort((a, b) => {
      if (a.art !== b.art) return a.art === "monatlich" ? -1 : 1;
      const links = a.art === "monatlich" ? (a.gueltigAb ?? "") : (a.faelligAm ?? "");
      const rechts = b.art === "monatlich" ? (b.gueltigAb ?? "") : (b.faelligAm ?? "");
      return rechts.localeCompare(links);
    });

  return (
    <AusgabenManager
      posten={zeilen}
      kategorien={kategorien.map((k) => ({
        id: k.id,
        name: k.name,
        role: k.role,
        active: k.active,
      }))}
      heute={heuteInWien()}
    />
  );
}

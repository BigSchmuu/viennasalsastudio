import { createClient } from "@/lib/supabase/server";
import { heuteInWien } from "@/lib/constants/zeitzone";
import { ladeKostensaetze } from "@/lib/finanzen/laden";
import { satzAm } from "@/lib/finanzen/kurskosten";
import {
  KurskostenManager,
  type KurszeileKosten,
} from "@/components/admin/finanzen/kurskosten-manager";

/**
 * Kurskosten pflegen (PROJ-110).
 *
 * Kurse ohne hinterlegte Kosten stehen oben: Beim Einrichten ist das die
 * Arbeitsliste, und später ist ein Kurs ohne Kosten der gefährlichste Fall —
 * er sieht im Überblick hochprofitabel aus.
 */
export default async function KurskostenPage() {
  const supabase = await createClient();
  const heute = heuteInWien();

  const [kurseRes, saetzeRes] = await Promise.all([
    supabase
      .from("courses")
      .select("id, name, runs_from, runs_until")
      .order("name", { ascending: true })
      .limit(1000),
    ladeKostensaetze(supabase).catch((fehler) => {
      console.error("Kurskosten-Seite", fehler);
      return null;
    }),
  ]);

  if (kurseRes.error || saetzeRes === null) {
    return (
      <div className="rounded-card border border-destructive/40 bg-destructive/5 px-4 py-6 text-sm">
        <p className="font-medium">Die Kurskosten konnten nicht geladen werden.</p>
        <p className="mt-1 text-muted-foreground">
          Bitte lade die Seite neu. Solange dieser Hinweis steht, trage nichts ein — es könnte
          doppelt werden.
        </p>
      </div>
    );
  }

  const zeilen: KurszeileKosten[] = (kurseRes.data ?? []).map((kurs) => {
    const saetze = saetzeRes.get(kurs.id) ?? [];
    return {
      kursId: kurs.id,
      name: kurs.name,
      laeuftVon: kurs.runs_from,
      beendet: kurs.runs_until !== null && kurs.runs_until < heute,
      saetze,
      aktuell: satzAm(saetze, heute),
    };
  });

  // Drei Gruppen in dieser Reihenfolge: laufende Kurse ohne Kosten (die
  // Arbeitsliste), beendete Kurse ohne Kosten (für die Vergangenheit noch
  // nachtragbar), und zuletzt alles, was hinterlegt ist.
  const rang = (z: KurszeileKosten) => (z.aktuell ? 2 : z.beendet ? 1 : 0);
  zeilen.sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, "de"));

  return <KurskostenManager kurse={zeilen} heute={heute} />;
}

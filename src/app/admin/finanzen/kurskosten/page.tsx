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
      // PROJ-112: Wochentag, Beginn und Raum mit derselben Abfrage — damit
      // zwei gleichnamige Kurse zu unterscheiden sind.
      .select("id, name, runs_from, runs_until, course_schedule(weekday, start_time), rooms(name)")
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
    const saetze = saetzeRes.jeKurs.get(kurs.id) ?? [];
    return {
      kursId: kurs.id,
      name: kurs.name,
      laeuftVon: kurs.runs_from,
      beendet: kurs.runs_until !== null && kurs.runs_until < heute,
      wochentag: kurs.course_schedule?.weekday ?? null,
      beginn: kurs.course_schedule?.start_time ?? null,
      raum: kurs.rooms?.name ?? null,
      saetze,
      aktuell: satzAm(saetze, heute),
    };
  });

  // Sätze, deren Kurs gelöscht wurde (PROJ-110, BUG-3). Sie bleiben als
  // Aufzeichnung stehen, unter dem Namen, den sie festgehalten haben. Gezeigt
  // wird der letzte Satz — „heute gültig“ sagt über einen Kurs, den es nicht
  // mehr gibt, nichts.
  for (const weg of saetzeRes.geloescht) {
    zeilen.push({
      kursId: `geloescht:${weg.name}`,
      name: weg.name,
      laeuftVon: null,
      beendet: false,
      // Vom Kurs ist nur der Name geblieben — mehr ist nicht zu sagen.
      wochentag: null,
      beginn: null,
      raum: null,
      geloescht: true,
      saetze: weg.saetze,
      aktuell: weg.saetze[0] ?? null,
    });
  }

  // Vier Gruppen in dieser Reihenfolge: laufende Kurse ohne Kosten (die
  // Arbeitsliste), beendete Kurse ohne Kosten (für die Vergangenheit noch
  // nachtragbar), alles was hinterlegt ist, und zuletzt die gelöschten Kurse —
  // an ihnen ist nichts mehr zu tun als aufzuräumen.
  const rang = (z: KurszeileKosten) => (z.geloescht ? 3 : z.aktuell ? 2 : z.beendet ? 1 : 0);
  zeilen.sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, "de"));

  return <KurskostenManager kurse={zeilen} heute={heute} />;
}

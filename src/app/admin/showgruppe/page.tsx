import { createClient } from "@/lib/supabase/server";
import { heuteInWien } from "@/lib/constants/zeitzone";
import {
  ShowgruppenListe,
  type TaenzerZeile,
  type ZyklusSpalte,
} from "@/components/admin/showgruppe/showgruppen-liste";

/**
 * Die Beitragsliste der Showgruppe (PROJ-108).
 *
 * Die Spalten sind die Zahlungszyklen des Studios (PROJ-107) — sie entstehen
 * nicht hier, sondern dort. Das ist der Grund, warum diese Seite ohne einen
 * einzigen Zyklus nichts anzeigen kann und das auch sagt, statt eine leere
 * Tabelle hinzustellen.
 *
 * Die jüngsten zwölf Zyklen reichen: Das sind bei vierwöchigen Zyklen rund
 * eineinhalb Jahre. Eine Liste, die alle Zyklen zeigt, wird mit jedem Jahr
 * breiter, ohne dass jemand nach hinten schaut.
 */
const ZYKLEN_SPALTEN = 12;

export default async function ShowgruppePage() {
  const supabase = await createClient();

  const [taenzerRes, zyklenRes] = await Promise.all([
    supabase
      .from("show_group_dancers")
      .select("id, name, note, joined_on, left_on")
      .order("name", { ascending: true })
      .limit(500),
    supabase
      .from("billing_cycles")
      .select("id, starts_on, ends_on")
      .order("starts_on", { ascending: false })
      .limit(ZYKLEN_SPALTEN),
  ]);

  // Ein Lesefehler darf nicht als „noch niemand auf der Liste" durchgehen.
  // Dieselbe Lehre wie bei den Zyklen (PROJ-107) und den Kündigungen
  // (PROJ-79): Eine leere Liste ohne Fehlerprüfung ist eine unbeantwortete
  // Frage — und hier eine, die zu einem zweiten Eintrag desselben Namens
  // verführt.
  if (taenzerRes.error || zyklenRes.error) {
    return (
      <div className="rounded-card border border-destructive/40 bg-destructive/5 px-4 py-6 text-sm">
        <p className="font-medium">Die Liste konnte nicht geladen werden.</p>
        <p className="mt-1 text-muted-foreground">
          Bitte lade die Seite neu. Solange dieser Hinweis steht, ist die Liste unvollständig —
          trage nichts Neues ein, es könnte doppelt werden.
        </p>
      </div>
    );
  }

  const zyklen = zyklenRes.data ?? [];
  const taenzer = taenzerRes.data ?? [];

  // Die Haken nur für die gezeigten Spalten holen. Ohne Zyklus gibt es keine
  // Frage zu stellen — und `in` mit leerer Liste wäre eine Abfrage, die
  // garantiert nichts findet.
  let haken: { dancer_id: string; cycle_id: string }[] = [];
  if (zyklen.length > 0) {
    const hakenRes = await supabase
      .from("show_group_payments")
      .select("dancer_id, cycle_id")
      .in(
        "cycle_id",
        zyklen.map((z) => z.id),
      )
      .limit(10_000);

    if (hakenRes.error) {
      return (
        <div className="rounded-card border border-destructive/40 bg-destructive/5 px-4 py-6 text-sm">
          <p className="font-medium">Die bezahlten Beiträge konnten nicht geladen werden.</p>
          <p className="mt-1 text-muted-foreground">
            Bitte lade die Seite neu. Jeder Haken wäre jetzt falsch — auch die leeren.
          </p>
        </div>
      );
    }
    haken = hakenRes.data ?? [];
  }

  const heute = heuteInWien();

  const spalten: ZyklusSpalte[] = zyklen.map((z) => ({
    id: z.id,
    startsOn: z.starts_on,
    endsOn: z.ends_on,
    laufend: z.starts_on <= heute && heute <= z.ends_on,
  }));

  const bezahlt: Record<string, string[]> = {};
  for (const h of haken) {
    (bezahlt[h.dancer_id] ??= []).push(h.cycle_id);
  }

  const zeilen: TaenzerZeile[] = taenzer.map((t) => ({
    id: t.id,
    name: t.name,
    note: t.note,
    joinedOn: t.joined_on,
    leftOn: t.left_on,
    bezahlteZyklen: bezahlt[t.id] ?? [],
  }));

  return <ShowgruppenListe zeilen={zeilen} spalten={spalten} />;
}

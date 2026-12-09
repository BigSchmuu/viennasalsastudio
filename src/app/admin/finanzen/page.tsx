import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { heuteInWien } from "@/lib/constants/zeitzone";
import {
  buildBuckets,
  resolvePeriod,
  trailing12MonthsPeriod,
  trendGranularity,
} from "@/lib/analytics/period";
import { PeriodFilter } from "@/components/admin/analytics/period-filter";
import { MetricTile } from "@/components/admin/analytics/metric-tile";
import { TrendChart, type TrendPoint } from "@/components/admin/analytics/trend-chart";
import {
  ladeEinnahmen,
  ladeEinnahmenJeKurs,
  ladeEinnahmenJeTag,
  summeImZeitraum,
} from "@/lib/finanzen/einnahmen";
import {
  kostenImZeitraum,
  kostenSumme,
  ladeAusgaben,
  ladeKategorien,
  ladeKursTermine,
} from "@/lib/finanzen/laden";
import { ausgabenJeKategorie, ausgabenSumme } from "@/lib/finanzen/ausgaben";
import {
  AusgabenKarte,
  EinnahmenKarte,
  type KategorieBetrag,
} from "@/components/admin/finanzen/gegenueberstellung";
import { Kursliste, type KursErgebnis } from "@/components/admin/finanzen/kursliste";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

/* Die beiden Farben sind geprüft, nicht gewählt: Teal und ein dunkleres Mango
   bestehen die Prüfung auf Farbfehlsichtigkeit (ΔE 13 bei Protanopie) und auf
   Kontrast zur Kartenfläche. Dieselben wie im Verlauf „Anmeldungen &
   Kündigungen" auf dem Dashboard. */
const FARBE_EINNAHMEN = "#2a9d8f";
const FARBE_AUSGABEN = "#c47f00";

/**
 * Der Finanzüberblick (PROJ-110).
 *
 * Gerechnet wird an zwei Stellen, und das hat einen Grund: Die Einnahmen
 * liegen in fünf Tabellen und brauchen die Kursbelegung zum Zahlungszeitpunkt
 * — das macht die Datenbank. Welche Termine ein Kurs wirklich hatte, weiß nur
 * der App-Teil (Kurszeitraum, Pausen, Ferien) — das rechnet diese Seite.
 *
 * Nichts davon wird gespeichert. Eine abgelegte Monatssumme veraltet, sobald
 * eine Rückbuchung nachkommt.
 */
export default async function FinanzenPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const { period, isCustom } = resolvePeriod(params);
  const trendWindow = isCustom ? period : trailing12MonthsPeriod();
  const buckets = buildBuckets(trendWindow, trendGranularity(trendWindow));
  const heute = heuteInWien();

  // Ein Fenster für alles: Der Zeitraum der Kacheln und das des Graphen können
  // auseinanderliegen (Standard: laufender Monat gegen zwölf Monate). Die
  // Termine werden deshalb einmal für die Vereinigung geladen, nicht zweimal.
  const fensterVon = period.from < trendWindow.from ? period.from : trendWindow.from;
  const fensterBis = period.to > trendWindow.to ? period.to : trendWindow.to;

  const supabase = await createClient();

  let einnahmen: Awaited<ReturnType<typeof ladeEinnahmen>>;
  let jeKurs: Awaited<ReturnType<typeof ladeEinnahmenJeKurs>>;
  let jeTag: Awaited<ReturnType<typeof ladeEinnahmenJeTag>>;
  let posten: Awaited<ReturnType<typeof ladeAusgaben>>;
  let kategorien: Awaited<ReturnType<typeof ladeKategorien>>;
  let kursTermine: Awaited<ReturnType<typeof ladeKursTermine>>;

  try {
    [einnahmen, jeKurs, jeTag, posten, kategorien, kursTermine] = await Promise.all([
      ladeEinnahmen(supabase, period.from, period.to),
      ladeEinnahmenJeKurs(supabase, period.from, period.to),
      ladeEinnahmenJeTag(supabase, trendWindow.from, trendWindow.to),
      ladeAusgaben(supabase),
      ladeKategorien(supabase),
      ladeKursTermine(supabase, fensterVon, fensterBis),
    ]);
  } catch (fehler) {
    // Keine Zahl, die zu niedrig ist, ohne es zu sagen. Ein halber
    // Finanzüberblick ist schlimmer als keiner.
    console.error("Finanzüberblick", fehler);
    return (
      <div className="space-y-6">
        <Kopf />
        <div className="rounded-card border border-destructive/40 bg-destructive/5 px-4 py-6 text-sm">
          <p className="font-medium">Der Finanzüberblick konnte nicht geladen werden.</p>
          <p className="mt-1 text-muted-foreground">
            Bitte lade die Seite neu. Es wird hier keine Zahl gezeigt, von der nicht feststeht,
            dass sie vollständig ist.
          </p>
        </div>
      </div>
    );
  }

  // --- Ausgaben im Zeitraum ------------------------------------------------
  const kursZeilen = kostenImZeitraum(kursTermine, period.from, period.to);
  const { miete, honorar } = kostenSumme(kursZeilen);
  const postenJeKategorie = ausgabenJeKategorie(posten, period.from, period.to);
  const postenSumme = ausgabenSumme(posten, period.from, period.to);
  const ausgabenGesamt = miete + honorar + postenSumme;
  const termineOhneSatz = kursZeilen.reduce((s, k) => s + k.termineOhneSatz, 0);

  const kategorieZeilen: KategorieBetrag[] = kategorien.map((k) => {
    const gerechnet = k.role === "miete" ? miete : k.role === "honorar" ? honorar : 0;
    const eingetragen = postenJeKategorie.get(k.id) ?? 0;
    return { name: k.name, role: k.role, gerechnet, eingetragen, betrag: gerechnet + eingetragen };
  });
  // Ein Posten, dessen Kategorie nicht in der Liste steht, darf nicht aus der
  // Aufschlüsselung fallen — sonst stimmt sie nicht mit der Summe überein.
  const bekannt = new Set(kategorien.map((k) => k.id));
  const verwaist = [...postenJeKategorie.entries()]
    .filter(([id]) => !bekannt.has(id))
    .reduce((s, [, betrag]) => s + betrag, 0);
  if (verwaist !== 0) {
    kategorieZeilen.push({
      name: "Ohne Kategorie",
      role: null,
      gerechnet: 0,
      eingetragen: verwaist,
      betrag: verwaist,
    });
  }
  // Miete und Honorar oben, weil sie gerechnet sind und den größten Teil
  // ausmachen; der Rest nach Betrag, damit der dicke Posten ins Auge fällt.
  const rang = (k: KategorieBetrag) =>
    k.role === "miete" ? 0 : k.role === "honorar" ? 1 : 2;
  kategorieZeilen.sort((a, b) => rang(a) - rang(b) || b.betrag - a.betrag);

  // --- Die Kursliste -------------------------------------------------------
  const kursErgebnisse: KursErgebnis[] = kursZeilen
    .map((k) => ({
      kursId: k.kursId,
      name: k.name,
      wochentag: k.wochentag,
      beginn: k.beginn,
      raum: k.raum,
      termine: k.termine,
      termineOhneSatz: k.termineOhneSatz,
      hatSaetze: k.hatSaetze,
      einnahmen: jeKurs.jeKurs.get(k.kursId) ?? 0,
      miete: k.miete,
      honorar: k.honorar,
    }))
    .filter((k) => k.termine > 0 || k.einnahmen !== 0);

  // --- Der Verlauf ---------------------------------------------------------
  const verlauf: TrendPoint[] = buckets.map((bucket) => {
    const kosten = kostenSumme(kostenImZeitraum(kursTermine, bucket.from, bucket.to));
    return {
      key: bucket.key,
      label: bucket.label,
      value: summeImZeitraum(jeTag, bucket.from, bucket.to),
      secondValue:
        kosten.miete + kosten.honorar + ausgabenSumme(posten, bucket.from, bucket.to),
    };
  });

  const ergebnis = einnahmen.summe - ausgabenGesamt;
  const nurZukunft = period.from > heute;
  const leer =
    einnahmen.summe === 0 &&
    ausgabenGesamt === 0 &&
    einnahmen.hinweise.size === 0 &&
    jeKurs.nichtKursbezogen === 0 &&
    jeKurs.nichtZugeordnet === 0 &&
    kursErgebnisse.length === 0;

  return (
    <div className="space-y-6">
      <Kopf />

      <PeriodFilter from={period.from} to={period.to} isCustom={isCustom} />

      {nurZukunft ? (
        <div className="rounded-card border border-dashed px-4 py-8 text-sm">
          <p className="font-medium">Dieser Zeitraum liegt in der Zukunft.</p>
          <p className="mt-1 text-muted-foreground">
            Die Kosten je Termin ließen sich vorausrechnen, die Einnahmen nicht — der Vergleich
            sähe verheerend aus, obwohl nichts passiert ist. Deshalb steht hier nichts.
          </p>
        </div>
      ) : leer ? (
        <div className="rounded-card border border-dashed px-4 py-8 text-sm">
          <p className="font-medium">In diesem Zeitraum ist noch nichts verbucht.</p>
          <p className="mt-1 text-muted-foreground">
            Kein Zahlungseingang, keine Ausgabe, kein Kurstermin. Das ist etwas anderes als ein
            Ergebnis von 0 € — deshalb steht hier keine Zahl. Wähle einen anderen Zeitraum, oder
            trage die{" "}
            <Link href="/admin/finanzen/kurskosten" className="underline">
              Kurskosten
            </Link>{" "}
            und die{" "}
            <Link href="/admin/finanzen/ausgaben" className="underline">
              laufenden Ausgaben
            </Link>{" "}
            ein.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <MetricTile
              label="Einnahmen im Zeitraum"
              value={EUR.format(einnahmen.summe)}
              secondaryLabel={`Lastschrift ${EUR.format(einnahmen.gruppen.lastschrift)} · Barzahlung ${EUR.format(einnahmen.gruppen.barzahlung)}`}
            />
            <MetricTile
              label="Ausgaben im Zeitraum"
              value={EUR.format(ausgabenGesamt)}
              secondaryLabel={`Kurskosten ${EUR.format(miete + honorar)} · Einzelposten ${EUR.format(postenSumme)}`}
            />
            <MetricTile
              label="Ergebnis"
              value={EUR.format(ergebnis)}
              secondaryLabel={
                ergebnis >= 0 ? "Einnahmen über Ausgaben" : "Ausgaben über Einnahmen"
              }
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <EinnahmenKarte
              jeArt={[...einnahmen.jeArt].map(([art, betrag]) => ({ art, betrag }))}
              hinweise={[...einnahmen.hinweise].map(([art, betrag]) => ({ art, betrag }))}
              summe={einnahmen.summe}
              lastschrift={einnahmen.gruppen.lastschrift}
              barzahlung={einnahmen.gruppen.barzahlung}
            />
            <AusgabenKarte
              kategorien={kategorieZeilen}
              summe={ausgabenGesamt}
              termineOhneSatz={termineOhneSatz}
            />
          </div>

          <Kursliste
            kurse={kursErgebnisse}
            nichtKursbezogen={jeKurs.nichtKursbezogen}
            nichtZugeordnet={jeKurs.nichtZugeordnet}
            einzelposten={postenSumme}
          />
        </>
      )}

      <TrendChart
        title={
          trendGranularity(trendWindow) === "month"
            ? "Einnahmen & Ausgaben je Monat"
            : "Einnahmen & Ausgaben je Tag"
        }
        data={verlauf}
        color={FARBE_EINNAHMEN}
        valueLabel="Einnahmen"
        valueFormat="currency"
        secondSeries={{ label: "Ausgaben", color: FARBE_AUSGABEN }}
      />
    </div>
  );
}

function Kopf() {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-heading text-xl font-bold">Finanzüberblick</h2>
        <p className="text-sm text-muted-foreground">
          Einnahmen und Ausgaben im Vergleich. Gezählt wird der Zahlungseingang: Lastschriften,
          Tickets, Barzahlungen und die Showgruppe. Eine Rückbuchung mindert den Zeitraum, in dem
          sie kam — nicht den des Einzugs. Alle Beträge brutto.
        </p>
      </div>
      <div className="flex shrink-0 gap-2 text-sm">
        <Link href="/admin/finanzen/kurskosten" className="underline">
          Kurskosten
        </Link>
        <Link href="/admin/finanzen/ausgaben" className="underline">
          Ausgaben pflegen
        </Link>
      </div>
    </div>
  );
}

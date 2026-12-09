import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const EUR = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

/** Die Namen der Einnahmearten, in der Reihenfolge der Anzeige. */
const ART_NAMEN: Record<string, string> = {
  abo_lastschrift: "Abos (Lastschrift)",
  tickets: "Tickets",
  sonstige_rechnungen: "Sonstige Rechnungen",
  nachzahlungen: "Nachzahlungen",
  rueckbuchungen: "Rückbuchungen",
  stornos: "Ausgezahlte Stornos",
  barzahler: "Barzahler",
  showgruppe: "Showgruppe",
  guthaben_verrechnet: "Mit Guthaben verrechnet",
};

const LASTSCHRIFT_ARTEN = [
  "abo_lastschrift",
  "tickets",
  "sonstige_rechnungen",
  "nachzahlungen",
  "rueckbuchungen",
  "stornos",
];
const BARZAHLUNG_ARTEN = ["barzahler", "showgruppe"];

export type ArtBetrag = { art: string; betrag: number };

export type KategorieBetrag = {
  name: string;
  /** Gesamt im Zeitraum. */
  betrag: number;
  /** Aus Kursterminen gerechnet (nur bei Miete und Honorar). */
  gerechnet: number;
  /** Aus eingetragenen Posten. */
  eingetragen: number;
  /** 'miete' oder 'honorar' — diese beiden stehen oben. */
  role: string | null;
};

function Zeile({
  name,
  betrag,
  eingerueckt = false,
  hinweis,
  kennung,
}: {
  name: string;
  betrag: number;
  eingerueckt?: boolean;
  hinweis?: string;
  /** Griff fuer die Pruefungen — eine Zeile ist sonst nur Text neben Text. */
  kennung?: string;
}) {
  return (
    <div
      data-testid={kennung}
      className={`flex items-baseline justify-between gap-4 py-1 text-sm ${eingerueckt ? "pl-4" : ""}`}
    >
      <span className={eingerueckt ? "text-muted-foreground" : "font-medium"}>
        {name}
        {hinweis && <span className="block text-xs text-muted-foreground">{hinweis}</span>}
      </span>
      <span className="shrink-0 tabular-nums">{EUR.format(betrag)}</span>
    </div>
  );
}

/**
 * Einnahmen je Art (PROJ-110).
 *
 * Rückbuchungen und ausgezahlte Stornos stehen **innerhalb** der Lastschrift
 * und nicht als eigener Block darunter: Dort sind sie entstanden, und die
 * Zwischensumme ist damit genau die Zahl, die auch die Umsatz-Kachel auf dem
 * Dashboard unter „Lastschrift" nennt. Zwei verschiedene Lastschrift-Summen in
 * derselben App wären genau der Zustand, den dieses Feature beendet.
 */
export function EinnahmenKarte({
  jeArt,
  hinweise,
  summe,
  lastschrift,
  barzahlung,
}: {
  jeArt: ArtBetrag[];
  hinweise: ArtBetrag[];
  summe: number;
  lastschrift: number;
  barzahlung: number;
}) {
  const betrag = (art: string) => jeArt.find((z) => z.art === art)?.betrag ?? 0;
  // Nur Zeilen, auf denen etwas steht. Die Zwischensummen bleiben immer —
  // „Barzahlung € 0,00" ist eine Aussage, eine fehlende Zeile wäre keine.
  const zeilen = (arten: string[]) =>
    arten.map((art) => ({ art, betrag: betrag(art) })).filter((z) => z.betrag !== 0);

  return (
    <Card role="region" aria-labelledby="finanz-einnahmen-titel">
      <CardHeader className="pb-2">
        <CardTitle id="finanz-einnahmen-titel" className="font-heading text-lg">
          Einnahmen je Art
        </CardTitle>
        <CardDescription>
          Gezählt wird der Zahlungseingang — eine Rückbuchung mindert den Zeitraum, in dem sie
          kam, nicht den des Einzugs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          <div className="pb-1">
            <Zeile name="Lastschrift" betrag={lastschrift} kennung="einnahme-lastschrift" />
            {zeilen(LASTSCHRIFT_ARTEN).map((z) => (
              <Zeile
                key={z.art}
                name={ART_NAMEN[z.art] ?? z.art}
                betrag={z.betrag}
                eingerueckt
                kennung={`einnahme-${z.art}`}
              />
            ))}
          </div>
          <div className="py-1">
            <Zeile name="Barzahlung" betrag={barzahlung} kennung="einnahme-barzahlung" />
            {zeilen(BARZAHLUNG_ARTEN).map((z) => (
              <Zeile
                key={z.art}
                name={ART_NAMEN[z.art] ?? z.art}
                betrag={z.betrag}
                eingerueckt
                kennung={`einnahme-${z.art}`}
              />
            ))}
          </div>
          <div className="pt-2">
            <div
              data-testid="einnahmen-gesamt"
              className="flex items-baseline justify-between gap-4 font-semibold"
            >
              <span>Einnahmen gesamt</span>
              <span className="shrink-0 tabular-nums">{EUR.format(summe)}</span>
            </div>
          </div>
        </div>

        {hinweise.length > 0 && (
          <div className="mt-3 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            {hinweise.map((h) => (
              <p key={h.art}>
                <span className="font-medium">{ART_NAMEN[h.art] ?? h.art}:</span>{" "}
                {EUR.format(Math.abs(h.betrag))} — zählt hier <strong>nicht</strong> mit. Die
                Lastschrift war schon um diesen Betrag kleiner; ein zweiter Abzug würde die
                Einnahmen zu niedrig zeigen.
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Ausgaben je Kategorie (PROJ-110).
 *
 * Miete und Honorar stehen oben und sind die einzigen gerechneten Zeilen: Sie
 * entstehen aus Satz mal Termine. Alles darunter ist eingetragen.
 */
export function AusgabenKarte({
  kategorien,
  summe,
  termineOhneSatz,
}: {
  kategorien: KategorieBetrag[];
  summe: number;
  termineOhneSatz: number;
}) {
  const gezeigt = kategorien.filter((k) => k.betrag !== 0);

  return (
    <Card role="region" aria-labelledby="finanz-ausgaben-titel">
      <CardHeader className="pb-2">
        <CardTitle id="finanz-ausgaben-titel" className="font-heading text-lg">
          Ausgaben je Kategorie
        </CardTitle>
        <CardDescription>
          Miete und Honorar sind aus den Kursterminen gerechnet, alles andere eingetragen.
          Beträge brutto — die Umsatzsteuer bleibt außen vor.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {gezeigt.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            In diesem Zeitraum ist keine Ausgabe erfasst. Trage die{" "}
            <Link href="/admin/finanzen/kurskosten" className="underline">
              Kurskosten
            </Link>{" "}
            und die{" "}
            <Link href="/admin/finanzen/ausgaben" className="underline">
              laufenden Posten
            </Link>{" "}
            ein, sonst ist das Ergebnis zu schön.
          </p>
        ) : (
          <div className="divide-y">
            <div className="pb-1">
              {gezeigt.map((k) => (
                <Zeile
                  key={k.name}
                  name={k.name}
                  betrag={k.betrag}
                  kennung={`ausgabe-${k.name}`}
                  hinweis={
                    k.gerechnet !== 0 && k.eingetragen !== 0
                      ? `${EUR.format(k.gerechnet)} aus Kursterminen · ${EUR.format(k.eingetragen)} eingetragen`
                      : undefined
                  }
                />
              ))}
            </div>
            <div className="pt-2">
              <div
                data-testid="ausgaben-gesamt"
                className="flex items-baseline justify-between gap-4 font-semibold"
              >
                <span>Ausgaben gesamt</span>
                <span className="shrink-0 tabular-nums">{EUR.format(summe)}</span>
              </div>
            </div>
          </div>
        )}

        {termineOhneSatz > 0 && (
          <div className="mt-3 rounded-md border border-mango/40 bg-mango/10 px-3 py-2 text-xs">
            <strong>
              {termineOhneSatz === 1
                ? "Ein Termin hat keine hinterlegten Kosten"
                : `${termineOhneSatz} Termine haben keine hinterlegten Kosten`}
            </strong>{" "}
            — sie fehlen in dieser Summe, und das Ergebnis ist um diesen Betrag zu gut.{" "}
            <Link href="/admin/finanzen/kurskosten" className="underline">
              Kurskosten nachtragen
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

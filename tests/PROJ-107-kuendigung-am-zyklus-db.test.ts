import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { angemeldetAls } from "./anmeldung";

/**
 * PROJ-107 Stufe 2: Die Kündigung hängt am eingetragenen Zyklus.
 *
 * Bis hierher rechnete `abo_kuendigungsfenster` selbst — letzter Einzug plus
 * vier Unterrichtswochen, Frist am letzten Sonntag davor. Dieselbe Rechnung
 * stand damit zweimal im Projekt, und die Migration zu PROJ-96 warnte im
 * Kommentar selbst davor.
 *
 * Geprüft werden **alle** Wege, denn alle sind lebendiger Code:
 *
 * 1. **Mit eingetragenem Zyklus**: Das Ende kommt aus `billing_cycles`,
 *    wirksam ist der Tag danach, und eine eigene Frist gibt es nicht mehr.
 * 2. **Fortgerechnet** (Stufe 3, Migration 20261211170000): Liegt heute in
 *    keinem eingetragenen Zyklus, wird vom letzten in 28-Tage-Schritten
 *    weitergerechnet — begrenzt auf den Tag vor dem nächsten eingetragenen
 *    Zyklus. Für alle Kunden dasselbe Datum.
 * 3. **Kaltstart**: die Rechnung aus PROJ-96, unverändert. Sie gilt nur noch,
 *    wenn überhaupt kein Zyklus eingetragen ist, der vor heute endet.
 *
 * Angemeldet als **Kunde**, nicht mit dem Dienstschlüssel: Die Funktion ist
 * `security definer` und prüft selbst, wer fragt. Mit dem Dienstschlüssel
 * geprüft wäre der Rechteteil nie geprüft (docs/troubleshooting-tests.md).
 *
 * Der Zyklus dieses Tests umfasst **heute** — er würde anderen Prüfungen unter
 * den Füßen liegen. Das ist hier sicher, weil `vitest.config.ts`
 * `fileParallelism: false` setzt und die Datenbanktests nacheinander laufen;
 * angelegt wird er erst in der Prüfung, die ihn braucht, und sofort wieder
 * entfernt.
 *
 * Braucht die Migrationen 20261117230000_proj107_kuendigung_am_zyklus.sql und
 * 20261211170000_proj107_kuendigung_immer_am_zyklus.sql.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PASSWORT = "CorrectPassword123!";

const marke = Date.now();
const KUNDE = `proj107k-${marke}@viennasalsastudio.test`;
// Ein zweiter Kunde. Mit nur einem waere „fuer alle gemeinsam“ (PROJ-107 B4)
// nicht geprueft: Ein Fehler, der das Fenster am Konto statt am Zyklus
// festmacht, waere unsichtbar, solange alle Abos demselben Konto gehoeren.
const KUNDE_B = `proj107kb-${marke}@viennasalsastudio.test`;

let service: SupabaseClient;
let alsKunde: SupabaseClient;
let alsKundeB: SupabaseClient;
let heute = "";

const abos: string[] = [];
const konten: string[] = [];
const zyklen: string[] = [];

const TAG_MS = 86_400_000;

function tagePlus(datum: string, tage: number): string {
  return new Date(Date.parse(`${datum}T00:00:00Z`) + tage * TAG_MS).toISOString().slice(0, 10);
}

/** Der Wochentag nach ISO: Montag 1 bis Sonntag 7. */
function isoWochentag(datum: string): number {
  const tag = new Date(`${datum}T00:00:00Z`).getUTCDay();
  return tag === 0 ? 7 : tag;
}

type Fenster = {
  zyklusschluss: string;
  frist: string;
  wirksam_zum: string;
  frist_abgelaufen: boolean;
};

async function fenster(aboId: string, client: SupabaseClient = alsKunde): Promise<Fenster> {
  const { data, error } = await client.rpc("abo_kuendigungsfenster", {
    p_subscription_id: aboId,
  });
  if (error || !data?.[0]) throw new Error(`PROJ-107 Fenster: ${error?.message}`);
  return data[0] as Fenster;
}

async function legeZyklusAn(von: string, bis: string): Promise<string> {
  const { data, error } = await service
    .from("billing_cycles")
    .insert({ starts_on: von, ends_on: bis })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-107 Zyklus: ${error.message}`);
  zyklen.push(data!.id);
  return data!.id;
}

async function entferneZyklus(id: string) {
  const { error } = await service.from("billing_cycles").delete().eq("id", id);
  if (error) throw new Error(`PROJ-107 Zyklus löschen: ${error.message}`);
  const stelle = zyklen.indexOf(id);
  if (stelle >= 0) zyklen.splice(stelle, 1);
}

async function abo(kundeId: string, anker: string): Promise<string> {
  const { data, error } = await service
    .from("subscriptions")
    .insert({
      customer_id: kundeId,
      course_id: null,
      status: "active",
      name: `E2E107K ${marke}`,
      price: 60,
      cycle_anchor_date: anker,
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-107 Abo: ${error.message}`);
  abos.push(data!.id);
  return data!.id;
}

beforeAll(async () => {
  service = createClient(URL, SERVICE, { auth: { persistSession: false } });

  const { data: tag, error: tagFehler } = await service.rpc("heute_wien");
  if (tagFehler || !tag) throw new Error(`PROJ-107 heute_wien: ${tagFehler?.message}`);
  heute = String(tag);

  const { data: konto, error: kontoFehler } = await service.auth.admin.createUser({
    email: KUNDE,
    password: PASSWORT,
    email_confirm: true,
  });
  if (kontoFehler || !konto.user) throw new Error(`PROJ-107 Konto: ${kontoFehler?.message}`);
  konten.push(konto.user.id);

  alsKunde = await angemeldetAls(URL, ANON, KUNDE, PASSWORT);

  const { data: kontoB, error: kontoBFehler } = await service.auth.admin.createUser({
    email: KUNDE_B,
    password: PASSWORT,
    email_confirm: true,
  });
  if (kontoBFehler || !kontoB.user) throw new Error(`PROJ-107 Konto B: ${kontoBFehler?.message}`);
  konten.push(kontoB.user.id);

  alsKundeB = await angemeldetAls(URL, ANON, KUNDE_B, PASSWORT);
});

afterAll(async () => {
  for (const id of abos) await service.from("subscriptions").delete().eq("id", id);
  for (const id of zyklen) await service.from("billing_cycles").delete().eq("id", id);
  for (const id of konten) await service.auth.admin.deleteUser(id);
});

describe("PROJ-107: Das Kündigungsfenster mit eingetragenem Zyklus", () => {
  it("nennt das Zyklusende und den Tag danach", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -14));
    // 28 Tage: die kürzeste Länge, die die Regel aus
    // 20261118190000_proj107_zykluslaenge_plausibel.sql zulässt (erster und
    // letzter Tag zählen beide mit).
    const bis = tagePlus(heute, 27);
    const zyklus = await legeZyklusAn(heute, bis);
    try {
      const f = await fenster(aboId);
      expect(f.zyklusschluss).toBe(bis);
      // Wirksam ist der erste Tag, der nicht mehr bezahlt ist.
      expect(f.wirksam_zum).toBe(tagePlus(heute, 28));
      // Eine eigene Frist gibt es nicht mehr: „kündigen bis" ist das Zyklusende.
      expect(f.frist).toBe(bis);
      expect(f.frist_abgelaufen).toBe(false);
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  it("gilt auch am letzten Tag des Zyklus — es gibt keine Frist mehr", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -14));
    // Der Zyklus endet heute: Unter der alten Regel wäre die Frist der letzte
    // Sonntag davor, und heute könnte sie abgelaufen sein.
    const zyklus = await legeZyklusAn(tagePlus(heute, -27), heute);
    try {
      const f = await fenster(aboId);
      expect(f.zyklusschluss).toBe(heute);
      expect(f.wirksam_zum).toBe(tagePlus(heute, 1));
      expect(f.frist_abgelaufen).toBe(false);
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  it("schreibt beim Kündigen genau dieses Datum an das Abo", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -14));
    const bis = tagePlus(heute, 22);
    const zyklus = await legeZyklusAn(tagePlus(heute, -5), bis);
    try {
      const { error } = await alsKunde.rpc("self_schedule_subscription_change", {
        p_subscription_id: aboId,
        p_new_pending_status: "cancelled",
      });
      expect(error).toBeNull();

      const { data } = await service
        .from("subscriptions")
        .select("pending_status, pending_effective_date")
        .eq("id", aboId)
        .single();
      expect(data?.pending_status).toBe("cancelled");
      expect(data?.pending_effective_date).toBe(tagePlus(heute, 23));
    } finally {
      await entferneZyklus(zyklus);
    }
  });
});

describe("PROJ-107: Im Kaltstart gilt die Rechnung aus PROJ-96", () => {
  it("fällt auf den Sonntag vor dem Zyklusschluss zurück", async () => {
    // Der Kaltstart greift nur, wenn **gar kein** Zyklus eingetragen ist, der
    // vor heute endet — sonst wird fortgerechnet (Stufe 3). Beide Bedingungen
    // werden geprüft, nicht angenommen: Eine liegengebliebene Zyklus-Zeile aus
    // einer anderen Prüfung würde diesen Test sonst mit einer falschen
    // Begründung rot machen.
    const { data: umfasstHeute } = await service
      .from("billing_cycles")
      .select("id")
      .lte("starts_on", heute)
      .gte("ends_on", heute);
    expect(umfasstHeute ?? []).toEqual([]);
    const { data: vorHeute } = await service
      .from("billing_cycles")
      .select("id")
      .lt("ends_on", heute);
    expect(vorHeute ?? [], "liegengebliebener Zyklus vor heute").toEqual([]);

    const aboId = await abo(konten[0], tagePlus(heute, -14));
    const f = await fenster(aboId);
    expect(isoWochentag(f.frist)).toBe(7);
    expect(f.frist <= f.zyklusschluss).toBe(true);
    // Die Invariante der alten Regel: Innerhalb der Frist wirkt es zum
    // Zyklusschluss, danach später — und die Markierung muss mit dem Datum
    // übereinstimmen. Beides auseinander wäre eine Auskunft, die sich selbst
    // widerspricht.
    expect(f.wirksam_zum >= f.zyklusschluss).toBe(true);
    expect(f.frist_abgelaufen).toBe(f.wirksam_zum > f.zyklusschluss);
  });
});

describe("PROJ-107: Verschiebt der Betreiber das Zyklusende, verschiebt es sich fuer alle", () => {
  /**
   * Die beiden offenen Bedingungen aus Stufe 2, dort wo sie entstehen.
   *
   * B3: „Der Betreiber verschiebt ein kuenftiges Zyklusende, dann nennt das
   * Profil das verschobene Datum“ — hier geprueft an der Auskunft, aus der das
   * Profil seinen Satz baut. Dass der Satz im Profil wirklich daraus entsteht,
   * prueft tests/PROJ-107-kuendigung-im-profil.spec.ts im Browser.
   *
   * B4: „Das Studio schliesst fuer eine Woche, dann verschieben sich Einzug und
   * Kuendigungsfrist fuer alle gemeinsam“ — die Haelfte mit dem Einzug steht
   * als Einheitentest in src/lib/sepa/ausgelassen.test.ts; hier geht es um die
   * Kuendigung, und „fuer alle“ heisst: zwei Konten, drei Abos, drei
   * verschiedene Beitrittstage, ein Datum.
   */
  it("nennt fuer jedes Abo dasselbe Ende — egal wann es beigetreten ist", async () => {
    const frueh = await abo(konten[0], tagePlus(heute, -200));
    const mitten = await abo(konten[0], tagePlus(heute, -3));
    const anderesKonto = await abo(konten[1], tagePlus(heute, -40));
    const bis = tagePlus(heute, 20);
    const zyklus = await legeZyklusAn(tagePlus(heute, -7), bis);
    try {
      const a = await fenster(frueh);
      const b = await fenster(mitten);
      const c = await fenster(anderesKonto, alsKundeB);
      for (const [name, f] of [["frueh", a], ["mitten", b], ["Konto B", c]] as const) {
        expect(f.zyklusschluss, `Zyklusschluss ${name}`).toBe(bis);
        expect(f.wirksam_zum, `wirksam_zum ${name}`).toBe(tagePlus(heute, 21));
        expect(f.frist_abgelaufen, `frist_abgelaufen ${name}`).toBe(false);
      }
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  it("nennt nach dem Verschieben das neue Ende, fuer beide Konten zugleich", async () => {
    const eines = await abo(konten[0], tagePlus(heute, -200));
    const anderes = await abo(konten[1], tagePlus(heute, -3));
    const vorher = tagePlus(heute, 20);
    // Eine Schliesswoche: sieben Tage spaeter. Geaendert wird **eine** Zeile.
    const nachher = tagePlus(heute, 27);
    const zyklus = await legeZyklusAn(tagePlus(heute, -7), vorher);
    try {
      expect((await fenster(eines)).zyklusschluss).toBe(vorher);
      expect((await fenster(anderes, alsKundeB)).zyklusschluss).toBe(vorher);

      const { error } = await service
        .from("billing_cycles")
        .update({ ends_on: nachher })
        .eq("id", zyklus);
      // In diesem Zyklus wurde nicht eingezogen — das Verschieben ist erlaubt.
      // Waere es abgelehnt, stuende die Bedingung B3 nicht nur ungeprueft da,
      // sondern waere unerfuellbar.
      expect(error, `Verschieben abgelehnt: ${error?.message}`).toBeNull();

      const a = await fenster(eines);
      const b = await fenster(anderes, alsKundeB);
      expect(a.zyklusschluss).toBe(nachher);
      expect(b.zyklusschluss).toBe(nachher);
      expect(a.wirksam_zum).toBe(tagePlus(heute, 28));
      expect(b.wirksam_zum).toBe(tagePlus(heute, 28));
      // Keine Frist davor, auch nach dem Verschieben nicht.
      expect(a.frist).toBe(nachher);
      expect(a.frist_abgelaufen).toBe(false);
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  it("schreibt beim Kuendigen nach dem Verschieben das neue Datum an das Abo", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -10));
    const vorher = tagePlus(heute, 20);
    const nachher = tagePlus(heute, 27);
    const zyklus = await legeZyklusAn(tagePlus(heute, -7), vorher);
    try {
      const { error: schiebFehler } = await service
        .from("billing_cycles")
        .update({ ends_on: nachher })
        .eq("id", zyklus);
      expect(schiebFehler).toBeNull();

      const { error } = await alsKunde.rpc("self_schedule_subscription_change", {
        p_subscription_id: aboId,
        p_new_pending_status: "cancelled",
      });
      expect(error).toBeNull();

      const { data } = await service
        .from("subscriptions")
        .select("pending_effective_date")
        .eq("id", aboId)
        .single();
      // Der Tag nach dem **verschobenen** Ende. Stuende hier der Tag nach dem
      // alten Ende, haette der Kunde eine Woche bezahlt, die es nicht gab.
      expect(data?.pending_effective_date).toBe(tagePlus(heute, 28));
    } finally {
      await entferneZyklus(zyklus);
    }
  });
});

describe("PROJ-107 Stufe 3: In der Luecke wird der gemeinsame Zyklus fortgerechnet", () => {
  /**
   * Entschieden vom Betreiber am 2026-12-11: Das Kuendigungsdatum kommt immer
   * vom gemeinsamen Zyklus. Vorher griff in einer Luecke die Rechnung aus
   * PROJ-96 — am Beitrittstag des **einzelnen** Abos, also fuer jeden Kunden
   * ein anderes Datum. Genau das sollte dieses Vorhaben abschaffen.
   *
   * Alle Pruefungen hier legen nur Zyklen an, die **vor heute** enden (oder
   * danach beginnen), und raeumen sie wieder ab. Ein liegengebliebener Zyklus
   * wuerde den Kaltstart-Test oben rot machen.
   */
  it("rechnet 28 Tage vom letzten eingetragenen Zyklus weiter", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -14));
    // Der letzte Zyklus endete vor zehn Tagen, der naechste ist nicht
    // eingetragen. 28 Tage weiter liegt heute + 18.
    const zyklus = await legeZyklusAn(tagePlus(heute, -37), tagePlus(heute, -10));
    try {
      const f = await fenster(aboId);
      expect(f.zyklusschluss).toBe(tagePlus(heute, 18));
      expect(f.frist).toBe(tagePlus(heute, 18));
      expect(f.wirksam_zum).toBe(tagePlus(heute, 19));
      // Keine Frist, wie im eingetragenen Zyklus: Es ist derselbe Fall.
      expect(f.frist_abgelaufen).toBe(false);
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  it("rechnet so viele Schritte weiter, wie es braucht", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -14));
    // Vierzig Tage her: ein Schritt reicht nicht (heute - 12), zwei schon
    // (heute + 16). Ohne Schleife stuende hier ein Datum in der Vergangenheit.
    const zyklus = await legeZyklusAn(tagePlus(heute, -67), tagePlus(heute, -40));
    try {
      const f = await fenster(aboId);
      expect(f.zyklusschluss).toBe(tagePlus(heute, 16));
      expect(f.wirksam_zum).toBe(tagePlus(heute, 17));
      expect(f.zyklusschluss >= heute).toBe(true);
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  it("nennt dasselbe Datum fuer Abos mit verschiedenen Beitrittstagen, auf zwei Konten", async () => {
    // Das ist der Kern der Entscheidung. Unter der alten Regel haette jedes
    // dieser drei Abos ein eigenes Datum bekommen.
    const frueh = await abo(konten[0], tagePlus(heute, -200));
    const mitten = await abo(konten[0], tagePlus(heute, -3));
    const anderesKonto = await abo(konten[1], tagePlus(heute, -40));
    const zyklus = await legeZyklusAn(tagePlus(heute, -37), tagePlus(heute, -10));
    try {
      const a = await fenster(frueh);
      const b = await fenster(mitten);
      const c = await fenster(anderesKonto, alsKundeB);
      for (const [name, f] of [["frueh", a], ["mitten", b], ["Konto B", c]] as const) {
        expect(f.zyklusschluss, `Zyklusschluss ${name}`).toBe(tagePlus(heute, 18));
        expect(f.wirksam_zum, `wirksam_zum ${name}`).toBe(tagePlus(heute, 19));
        expect(f.frist_abgelaufen, `frist_abgelaufen ${name}`).toBe(false);
      }
    } finally {
      await entferneZyklus(zyklus);
    }
  });

  it("geht nie ueber den naechsten eingetragenen Zyklus hinaus", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -14));
    // Der haeufigste Verzugsfall: Der letzte Zyklus endete vor drei Tagen, der
    // naechste ist eingetragen und beginnt in fuenf Tagen. Fortgerechnet waere
    // der Schluss heute + 25 — ein Datum **mitten** im eingetragenen Zyklus.
    // Dann wuerde der Lauf fuer diesen Zyklus den Kunden noch einziehen und ihn
    // danach mitten im bezahlten Zeitraum beenden.
    const alt = await legeZyklusAn(tagePlus(heute, -30), tagePlus(heute, -3));
    const neu = await legeZyklusAn(tagePlus(heute, 5), tagePlus(heute, 32));
    try {
      const f = await fenster(aboId);
      expect(f.zyklusschluss).toBe(tagePlus(heute, 4));
      // Wirksam ist der erste Tag des neuen Zyklus — genau der Lauf, der dann
      // ohne diesen Kunden angelegt wird.
      expect(f.wirksam_zum).toBe(tagePlus(heute, 5));
      expect(f.frist_abgelaufen).toBe(false);
    } finally {
      await entferneZyklus(neu);
      await entferneZyklus(alt);
    }
  });

  it("schreibt beim Kuendigen das fortgerechnete Datum an das Abo", async () => {
    const aboId = await abo(konten[0], tagePlus(heute, -14));
    const zyklus = await legeZyklusAn(tagePlus(heute, -37), tagePlus(heute, -10));
    try {
      const { error } = await alsKunde.rpc("self_schedule_subscription_change", {
        p_subscription_id: aboId,
        p_new_pending_status: "cancelled",
      });
      expect(error).toBeNull();

      const { data } = await service
        .from("subscriptions")
        .select("pending_status, pending_effective_date")
        .eq("id", aboId)
        .single();
      expect(data?.pending_status).toBe("cancelled");
      // Der Tag nach dem fortgerechneten Schluss. Ein `null` hier waere der
      // schlimmste Ausgang: Der Lauf vergleicht `pending_effective_date <=
      // faelligkeitsdatum`, und mit `null` wuerde weiter eingezogen.
      expect(data?.pending_effective_date).toBe(tagePlus(heute, 19));
    } finally {
      await entferneZyklus(zyklus);
    }
  });
});

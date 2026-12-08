import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { angemeldetAls } from "./anmeldung";

/**
 * PROJ-109: Die Barzahler laufen im gemeinsamen Zyklus.
 *
 * Geprüft werden die vier Dinge, die diese Änderung ausmacht:
 *
 * 1. **Die Zyklusgrenzen** kommen aus `billing_cycles` — und der Rückfall auf
 *    die Rechnung aus PROJ-98 gilt weiter, wo kein Zyklus eingetragen ist. Der
 *    Rückfall ist kein Restbestand, sondern der Normalfall in dieser
 *    Testdatenbank: Hier steht absichtlich kein Zyklus.
 * 2. **Die Lesestelle** der Anwesenheitsliste: zahlt bar ja/nein, und der Stand
 *    in den beiden letzten Zyklen. Als **Lehrkraft** geprüft, nicht mit dem
 *    Dienstschlüssel — sonst wäre der Rechteteil nie geprüft
 *    (docs/troubleshooting-tests.md).
 * 3. **Das nachlaufende Archiv**: Es entsteht von selbst, ist idempotent und
 *    entfernt keinen Eintrag mehr. Das ist der Bruch mit PROJ-98.
 * 4. **„Hört auf"**: Kursplatz und Eintrag in einem Vorgang, Warteliste rückt
 *    nach, Zahlungen bleiben.
 *
 * **Zyklen und Barzahler-Liste sind globaler Zustand.** `cash_entries` gilt für
 * das ganze Studio, und ein liegengelassener `billing_cycles`-Eintrag
 * entscheidet in anderen Testdateien still mit, zu welchem Zyklus eine Zahlung
 * gehört — im vollen Prüflauf vom 2026-11-18 kostete genau das 25 rote
 * Prüfungen. Deshalb: Jeder Zyklus wird in der Prüfung angelegt, die ihn
 * braucht, und sofort wieder entfernt; `afterAll` räumt auf jeden Fall nach.
 *
 * Braucht die Migration 20261208120000_proj109_barzahler_gemeinsame_zyklen.sql.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PASSWORT = "CorrectPassword123!";
const ADMIN = "e2e8-admin@viennasalsastudio.test";
const LEHRER = "e2e13-lehrer-a@viennasalsastudio.test";
const FREMDER_LEHRER = "e2e13-lehrer-b@viennasalsastudio.test";

const marke = Date.now();

let service: SupabaseClient;
let alsAdmin: SupabaseClient;
let alsLehrer: SupabaseClient;
let alsFremderLehrer: SupabaseClient;

let kursId = "";
let flatKursId = "";
const konten: string[] = [];
const abos: string[] = [];
const zyklen: string[] = [];

/** Die vier Menschen dieser Datei. */
const kunde: Record<string, string> = {};
const abo: Record<string, string> = {};

const TAG_MS = 86_400_000;

/** Ein Wiener Kalendertag, um `versatz` Tage verschoben. */
function tag(versatz: number): string {
  const jetzt = new Date();
  jetzt.setUTCDate(jetzt.getUTCDate() + versatz);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(jetzt);
}

function tagePlus(datum: string, tage: number): string {
  return new Date(Date.parse(`${datum}T00:00:00Z`) + tage * TAG_MS).toISOString().slice(0, 10);
}

const HEUTE = tag(0);
/** Der laufende Zyklus: 28 Tage, heute am Tag 8. Die Länge muss 28–84 sein. */
const LAUFEND_VON = tag(-7);
const LAUFEND_BIS = tagePlus(LAUFEND_VON, 27);
/** Der vorige: 28 Tage, lückenlos davor. */
const VORHER_VON = tagePlus(LAUFEND_VON, -28);
const VORHER_BIS = tagePlus(LAUFEND_VON, -1);

async function konto(kennung: string, name: string): Promise<string> {
  const { data, error } = await service.auth.admin.createUser({
    email: `proj109-${kennung}-${marke}@viennasalsastudio.test`,
    password: PASSWORT,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`PROJ-109 Konto: ${error?.message}`);
  konten.push(data.user.id);
  await service.from("profiles").update({ full_name: name }).eq("id", data.user.id);
  return data.user.id;
}

async function aboAnlegen(kundeId: string, courseId: string | null, preis: number): Promise<string> {
  const { data, error } = await service
    .from("subscriptions")
    .insert({
      customer_id: kundeId,
      course_id: courseId,
      status: "active",
      name: courseId ? `E2E109 Kursabo ${marke}` : `E2E109 Flatrate ${marke}`,
      price: preis,
      cycle_anchor_date: "2026-01-07",
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-109 Abo: ${error.message}`);
  abos.push(data!.id);
  return data!.id;
}

async function legeZyklusAn(von: string, bis: string): Promise<string> {
  const { data, error } = await service
    .from("billing_cycles")
    .insert({ starts_on: von, ends_on: bis })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-109 Zyklus ${von}–${bis}: ${error.message}`);
  zyklen.push(data!.id);
  return data!.id;
}

async function entferneZyklen(): Promise<void> {
  if (zyklen.length === 0) return;
  const { error } = await service.from("billing_cycles").delete().in("id", zyklen);
  if (error) throw new Error(`PROJ-109 Zyklus löschen: ${error.message}`);
  zyklen.length = 0;
}

/**
 * Liste und Archiv leeren — auch fremde Einträge.
 *
 * `barzyklen_nachziehen` schreibt die **ganze** Liste ab; ein Eintrag aus einer
 * anderen Testdatei würde die Zahlen hier verschieben.
 */
async function leereAlles(): Promise<void> {
  // Zahlungen nur die eigenen — fremde mit entferntem Eintrag tragen `null` und
  // verschieben hier nichts. Einträge und Zyklen dagegen alle: Das Nachziehen
  // schreibt die **ganze** Liste ab.
  const eigene = Object.values(abo);
  if (eigene.length > 0) {
    await service.from("cash_payments").delete().in("subscription_id", eigene);
  }
  await service.from("cash_entries").delete().not("id", "is", null);
  await service.from("cash_cycles").delete().not("id", "is", null);
}

/**
 * Die vier Menschen und ihre Plätze auf den Anfangszustand zurück.
 *
 * Das Austragen beendet Abos und Kursplätze — und anders als Einträge und
 * Zyklen wachsen die nicht nach. Ohne diesen Rückbau hinge jeder Prüfpunkt
 * daran, welcher vor ihm lief: Der Flatkurs hat **einen** Platz, und ein
 * beendeter Platz ließe die Warteliste ins Leere rücken, während eine
 * nachgerückte offene Anfrage ihn umgekehrt besetzt hielte.
 */
async function stelleFixturesHer(): Promise<void> {
  await service.from("waitlist_entries").delete().in("course_id", [kursId, flatKursId]);
  // Eine nachgerückte Anfrage zählt in `kurs_belegung` mit, auch als offene.
  await service.from("course_bookings").delete().in("course_id", [kursId, flatKursId]);
  await service
    .from("notification_queue")
    .delete()
    .in("customer_id", Object.values(kunde));
  if (abos.length > 0) {
    await service
      .from("subscriptions")
      .update({
        status: "active",
        cancelled_at: null,
        pending_status: null,
        pending_effective_date: null,
      })
      .in("id", abos);
  }
  await service.from("course_memberships").delete().in("course_id", [kursId, flatKursId]);
  const { error } = await service.from("course_memberships").insert({
    customer_id: kunde.flat,
    course_id: flatKursId,
    subscription_id: abo.flat,
    started_on: "2026-01-07",
  });
  if (error) throw new Error(`PROJ-109 Kursplatz zurücksetzen: ${error.message}`);
}

async function eintragAnlegen(schluessel: string, betrag: number): Promise<string> {
  const { data, error } = await service
    .from("cash_entries")
    .insert({
      customer_id: kunde[schluessel],
      subscription_id: abo[schluessel],
      amount_due: betrag,
    })
    .select("id")
    .single();
  if (error) throw new Error(`PROJ-109 Eintrag (${schluessel}): ${error.message}`);
  return data!.id;
}

async function zahlungAnlegen(
  schluessel: string,
  eintragId: string | null,
  betrag: number,
  paidOn: string
): Promise<void> {
  const { error } = await service.from("cash_payments").insert({
    subscription_id: abo[schluessel],
    customer_id: kunde[schluessel],
    entry_id: eintragId,
    amount: betrag,
    paid_on: paidOn,
  });
  if (error) throw new Error(`PROJ-109 Zahlung (${schluessel}): ${error.message}`);
}

type Stand = {
  customer_id: string;
  subscription_id: string;
  zahlt_bar: boolean;
  ist_flatrate: boolean;
  hat_eintrag: boolean;
  betrag: number | null;
  bezahlt: number | null;
  betrag_vorher: number | null;
  bezahlt_vorher: number | null;
  zyklus_von: string | null;
  zyklus_bis: string | null;
  vorher_von: string | null;
  vorher_bis: string | null;
};

async function zahlungsstand(
  client: SupabaseClient = alsLehrer,
  courseId: string = kursId
): Promise<Stand[]> {
  const { data, error } = await client.rpc("get_course_payment_state", { p_course_id: courseId });
  if (error) throw new Error(`PROJ-109 Zahlungsstand: ${error.message}`);
  return (data ?? []) as Stand[];
}

function standVon(staende: Stand[], schluessel: string): Stand | undefined {
  return staende.find((s) => s.subscription_id === abo[schluessel]);
}

async function grenzen(): Promise<{ beginn: string | null; ende: string | null; vorher: string | null }> {
  const [b, e, v] = await Promise.all([
    alsAdmin.rpc("laufender_barzyklus_beginn"),
    alsAdmin.rpc("laufender_barzyklus_ende"),
    alsAdmin.rpc("letztes_barzyklus_ende"),
  ]);
  if (b.error || e.error || v.error) {
    throw new Error(
      `PROJ-109 Grenzen: ${b.error?.message ?? ""} ${e.error?.message ?? ""} ${v.error?.message ?? ""}`
    );
  }
  return {
    beginn: b.data as string | null,
    ende: e.data as string | null,
    vorher: v.data as string | null,
  };
}

beforeAll(async () => {
  service = createClient(URL, SERVICE, { auth: { persistSession: false } });

  const { data: raum } = await service.from("rooms").select("id").limit(1).single();

  const { data: kurs, error: kursFehler } = await service
    .from("courses")
    .insert({ name: `E2E109 Barzyklus ${marke}`, room_id: raum!.id, price: 60 })
    .select("id")
    .single();
  if (kursFehler) throw new Error(`PROJ-109 Kurs: ${kursFehler.message}`);
  kursId = kurs!.id;

  // Ein zweiter Kurs mit **einem Platz** — daran wird das Nachrücken geprüft.
  const { data: flatKurs, error: flatFehler } = await service
    .from("courses")
    .insert({
      name: `E2E109 Flatkurs ${marke}`,
      room_id: raum!.id,
      price: 60,
      max_participants: 1,
    })
    .select("id")
    .single();
  if (flatFehler) throw new Error(`PROJ-109 Flatkurs: ${flatFehler.message}`);
  flatKursId = flatKurs!.id;

  const { data: lehrer } = await service
    .from("profiles")
    .select("id")
    .eq("full_name", "E2E13 Lehrer A")
    .single();
  await service.from("course_teachers").insert([
    { course_id: kursId, teacher_id: lehrer!.id },
    { course_id: flatKursId, teacher_id: lehrer!.id },
  ]);

  // Vier Menschen:
  //   bar      — Kursabo, nie ein Mandat: der echte Barzahler.
  //   mandat   — Kursabo mit gültigem Mandat: Lastschrift.
  //   widerruf — Kursabo mit widerrufenem Mandat: trotzdem Lastschrift, nicht Bar.
  //   flat     — Flatrate ohne Mandat, Kursplatz im Flatkurs.
  //   fremd    — Flatrate ohne Mandat und **ohne** Kursplatz hier: der Mensch,
  //              den eine Lehrkraft dieses Kurses nicht anfassen darf.
  kunde.bar = await konto("bar", `E2E109 Bea Bar ${marke}`);
  kunde.mandat = await konto("mandat", `E2E109 Lars Lastschrift ${marke}`);
  kunde.widerruf = await konto("widerruf", `E2E109 Wido Widerruf ${marke}`);
  kunde.flat = await konto("flat", `E2E109 Flora Flat ${marke}`);
  kunde.fremd = await konto("fremd", `E2E109 Fred Fremd ${marke}`);
  kunde.warteliste = await konto("warteliste", `E2E109 Willi Warte ${marke}`);

  abo.bar = await aboAnlegen(kunde.bar, kursId, 60);
  abo.mandat = await aboAnlegen(kunde.mandat, kursId, 60);
  abo.widerruf = await aboAnlegen(kunde.widerruf, kursId, 60);
  abo.flat = await aboAnlegen(kunde.flat, null, 90);
  abo.fremd = await aboAnlegen(kunde.fremd, null, 90);

  const { error: mandatFehler } = await service.from("sepa_mandates").insert([
    {
      customer_id: kunde.mandat,
      mandate_reference: `E2E109-M-${marke}`,
      iban: "AT611904300234573201",
      account_holder_name: `E2E109 Lars Lastschrift ${marke}`,
      consented_at: "2026-01-07T10:00:00Z",
    },
    {
      customer_id: kunde.widerruf,
      mandate_reference: `E2E109-W-${marke}`,
      iban: "AT611904300234573201",
      account_holder_name: `E2E109 Wido Widerruf ${marke}`,
      consented_at: "2026-01-07T10:00:00Z",
      revoked_at: "2026-06-01",
    },
  ]);
  if (mandatFehler) throw new Error(`PROJ-109 Mandat: ${mandatFehler.message}`);

  const { error: platzFehler } = await service.from("course_memberships").insert({
    customer_id: kunde.flat,
    course_id: flatKursId,
    subscription_id: abo.flat,
    started_on: "2026-01-07",
  });
  if (platzFehler) throw new Error(`PROJ-109 Kursplatz: ${platzFehler.message}`);

  alsAdmin = await angemeldetAls(URL, ANON, ADMIN, PASSWORT);
  alsLehrer = await angemeldetAls(URL, ANON, LEHRER, PASSWORT);
  alsFremderLehrer = await angemeldetAls(URL, ANON, FREMDER_LEHRER, PASSWORT);
}, 180_000);

beforeEach(async () => {
  await leereAlles();
  await entferneZyklen();
  await stelleFixturesHer();
});

afterAll(async () => {
  // Zuerst die Zyklen — aus demselben Grund wie in PROJ-98: Eine
  // liegengelassene Zyklus-Zeile entscheidet in anderen Testdateien still mit.
  await entferneZyklen().catch(() => {});
  await leereAlles().catch(() => {});
  await service.from("waitlist_entries").delete().in("course_id", [kursId, flatKursId]);
  await service.from("course_memberships").delete().in("course_id", [kursId, flatKursId]);
  await service.from("notification_queue").delete().in("customer_id", Object.values(kunde));
  await service.from("sepa_mandates").delete().in("customer_id", Object.values(kunde));
  if (abos.length > 0) await service.from("subscriptions").delete().in("id", abos);
  for (const id of [kursId, flatKursId]) {
    if (!id) continue;
    await service.from("course_teachers").delete().eq("course_id", id);
    await service.from("course_bookings").delete().eq("course_id", id);
    await service.from("courses").delete().eq("id", id);
  }
  for (const id of konten) await service.auth.admin.deleteUser(id).catch(() => {});
});

describe("PROJ-109: Die Zyklusgrenzen kommen aus den gemeinsamen Zyklen", () => {
  it("nimmt Beginn und Ende des eingetragenen Zyklus, in dem heute liegt", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    const g = await grenzen();
    expect(g.beginn).toBe(LAUFEND_VON);
    // Das gab es vorher nicht: Der laufende Barzyklus war nach oben offen.
    expect(g.ende).toBe(LAUFEND_BIS);
  });

  it("nennt als vorigen Zyklus den jüngsten, der schon vorbei ist", async () => {
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    const g = await grenzen();
    expect(g.vorher).toBe(VORHER_BIS);
    expect(g.beginn).toBe(LAUFEND_VON);
  });

  it("fällt ohne eingetragenen Zyklus auf die Rechnung aus PROJ-98 zurück", async () => {
    // Kein `billing_cycles`-Eintrag — der Normalfall in dieser Testdatenbank.
    const { error } = await service
      .from("cash_cycles")
      .insert({ starts_on: VORHER_VON, ends_on: VORHER_BIS });
    expect(error, `Alter Barzyklus: ${error?.message}`).toBeNull();

    const g = await grenzen();
    expect(g.vorher).toBe(VORHER_BIS);
    expect(g.beginn).toBe(tagePlus(VORHER_BIS, 1));
    // Kein eingetragener Zyklus heißt: kein Ende. Die Anzeige sagt das, statt
    // zu raten.
    expect(g.ende).toBeNull();
  });

  it("nimmt das spätere Ende, wenn ein alter Barzyklus und ein gemeinsamer vorliegen", async () => {
    // Genau die Lage beim Umstieg: von Hand abgeschlossen bis VORHER_BIS, der
    // erste gemeinsame Zyklus läuft noch.
    await service.from("cash_cycles").insert({ starts_on: VORHER_VON, ends_on: VORHER_BIS });
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    const g = await grenzen();
    // Der gemeinsame läuft noch, ist also nicht „vorher" — der alte bleibt es.
    expect(g.vorher).toBe(VORHER_BIS);
    expect(g.beginn).toBe(LAUFEND_VON);
  });
});

describe("PROJ-109: Die Lesestelle der Anwesenheitsliste", () => {
  it("nennt nur den Barzahler als Barzahler", async () => {
    const staende = await zahlungsstand();

    expect(standVon(staende, "bar")?.zahlt_bar).toBe(true);
    expect(standVon(staende, "mandat")?.zahlt_bar).toBe(false);
    // Ein widerrufenes Mandat heißt Lastschrift, nicht Bar — es ist ein Fall
    // für den Lauf (PROJ-105), kein Mensch, bei dem kassiert wird.
    expect(standVon(staende, "widerruf")?.zahlt_bar).toBe(false);
  });

  it("gibt keine Namen und keine Geburtsdaten heraus", async () => {
    const staende = await zahlungsstand();
    expect(staende.length).toBeGreaterThan(0);
    const spalten = Object.keys(staende[0]);
    expect(spalten).not.toContain("full_name");
    expect(spalten).not.toContain("birthdate");
    expect(spalten).not.toContain("iban");
  });

  it("zählt nur die Zahlungen des laufenden Zyklus", async () => {
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    const eintrag = await eintragAnlegen("bar", 60);
    await zahlungAnlegen("bar", eintrag, 25, HEUTE);
    // Eine Zahlung aus dem vorigen Zyklus darf hier nicht mitzählen — sonst
    // stünde er als bezahlt da und die Lehrkraft sammelte nichts ein.
    await zahlungAnlegen("bar", eintrag, 60, VORHER_BIS);

    const stand = standVon(await zahlungsstand(), "bar")!;
    expect(stand.hat_eintrag).toBe(true);
    expect(Number(stand.betrag)).toBe(60);
    expect(Number(stand.bezahlt)).toBe(25);
    expect(stand.zyklus_von).toBe(LAUFEND_VON);
    expect(stand.zyklus_bis).toBe(LAUFEND_BIS);
  });

  it("sagt „kein Eintrag“ statt eines offenen Betrags", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    const stand = standVon(await zahlungsstand(), "bar")!;
    expect(stand.hat_eintrag).toBe(false);
    expect(stand.betrag).toBeNull();
    // Kein Eintrag heißt: schuldet für diesen Zyklus nichts. Eine Zahl hier
    // wäre eine erfundene Schuld.
    expect(stand.bezahlt).toBeNull();
  });

  it("nennt den vorigen Zyklus aus der Abschrift, nicht aus dem heutigen Betrag", async () => {
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    // Der vorige Zyklus: 60 € geschuldet, 20 € gezahlt, abgeschrieben.
    const alt = await eintragAnlegen("bar", 60);
    await zahlungAnlegen("bar", alt, 20, VORHER_BIS);
    const { data: nachgezogen, error } = await service.rpc("barzyklen_nachziehen");
    expect(error, `Nachziehen: ${error?.message}`).toBeNull();
    expect(Number(nachgezogen)).toBe(1);

    // Der Betrag wird inzwischen geändert — die Abschrift bleibt bei 60.
    await service.from("cash_entries").update({ amount_due: 75 }).eq("id", alt);

    const stand = standVon(await zahlungsstand(), "bar")!;
    expect(Number(stand.betrag)).toBe(75);
    expect(Number(stand.betrag_vorher)).toBe(60);
    expect(Number(stand.bezahlt_vorher)).toBe(20);
    expect(stand.vorher_von).toBe(VORHER_VON);
    expect(stand.vorher_bis).toBe(VORHER_BIS);
  });

  it("nennt ohne Abschrift keinen vorigen Zyklus", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    await eintragAnlegen("bar", 60);

    const stand = standVon(await zahlungsstand(), "bar")!;
    // Lieber eine Warnung einen Tag später als eine erfundene Schuld: Was im
    // vorigen Zyklus geschuldet wurde, weiß allein das Archiv.
    expect(stand.betrag_vorher).toBeNull();
    expect(stand.vorher_bis).toBeNull();
  });

  it("weist eine Lehrkraft ab, die diesen Kurs nicht unterrichtet", async () => {
    const { error } = await alsFremderLehrer.rpc("get_course_payment_state", {
      p_course_id: kursId,
    });
    expect(error?.message).toContain("not authorized");
  });
});

describe("PROJ-109: Das Archiv zieht nach", () => {
  it("schreibt die Liste eines vergangenen Zyklus ab, ohne einen Eintrag zu entfernen", async () => {
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    const eintrag = await eintragAnlegen("bar", 60);
    await zahlungAnlegen("bar", eintrag, 60, VORHER_BIS);

    const { data, error } = await service.rpc("barzyklen_nachziehen");
    expect(error, `Nachziehen: ${error?.message}`).toBeNull();
    expect(Number(data)).toBe(1);

    const { data: archiv } = await service
      .from("cash_cycle_entries")
      .select("subscription_id, amount_due")
      .eq("subscription_id", abo.bar);
    expect(archiv).toHaveLength(1);
    expect(Number(archiv![0].amount_due)).toBe(60);

    // Der Bruch mit PROJ-98: Wer bezahlt hat, bleibt stehen. Wenn alle für
    // denselben Zeitraum zahlen, verlässt niemand die Liste von selbst.
    const { data: liste } = await service
      .from("cash_entries")
      .select("id")
      .eq("subscription_id", abo.bar);
    expect(liste).toHaveLength(1);
  });

  it("legt beim zweiten Lauf nichts Neues an", async () => {
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    await eintragAnlegen("bar", 60);

    expect(Number((await service.rpc("barzyklen_nachziehen")).data)).toBe(1);
    expect(Number((await service.rpc("barzyklen_nachziehen")).data)).toBe(0);

    const { count } = await service
      .from("cash_cycles")
      .select("id", { count: "exact", head: true });
    expect(count).toBe(1);
  });

  it("holt mehrere versäumte Zyklen in einem Lauf nach", async () => {
    // Zwei vergangene Zyklen und der laufende. Tagelang hat niemand die Seite
    // geöffnet — das Archiv muss trotzdem vollständig werden.
    await legeZyklusAn(tagePlus(VORHER_VON, -28), tagePlus(VORHER_VON, -1));
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    await eintragAnlegen("bar", 60);

    expect(Number((await service.rpc("barzyklen_nachziehen")).data)).toBe(2);
  });

  it("lässt den laufenden Zyklus in Ruhe", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    await eintragAnlegen("bar", 60);

    expect(Number((await service.rpc("barzyklen_nachziehen")).data)).toBe(0);
  });

  it("lässt sich nicht von Hand aufrufen, auch nicht von der Verwaltung", async () => {
    // Nachlaufende Buchhaltung gehört dem Morgenlauf. Ohne diese Prüfung wäre
    // der einzige Hinweis darauf eine GRANT-Zeile in der Migration — und ein
    // Aufruf mit dem falschen Zugang gäbe still 0 zurück statt zu scheitern.
    const { error } = await alsAdmin.rpc("barzyklen_nachziehen");
    expect(error?.message).toContain("permission denied");
  });
});

describe("PROJ-109: Von Hand abschließen, wo die gemeinsamen Zyklen gelten", () => {
  it("weist den Abschluss ab, wenn für das Enddatum ein gemeinsamer Zyklus gilt", async () => {
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await eintragAnlegen("bar", 60);

    const { error } = await alsAdmin.rpc("close_cash_cycle", { p_ends_on: VORHER_BIS });
    expect(error?.message).toContain("cash cycles follow billing cycles");
  });

  it("lässt ihn zu, wo kein gemeinsamer Zyklus eingetragen ist", async () => {
    await eintragAnlegen("bar", 60);

    const { error } = await alsAdmin.rpc("close_cash_cycle", { p_ends_on: VORHER_BIS });
    expect(error, `Abschließen scheiterte: ${error?.message}`).toBeNull();
  });
});

describe("PROJ-109: „Hört auf“", () => {
  it("beendet bei einem Kursabo Abo, Kursplatz und Eintrag in einem Griff", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    const eintrag = await eintragAnlegen("bar", 60);
    await zahlungAnlegen("bar", eintrag, 30, HEUTE);

    const { data, error } = await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: kursId,
      p_subscription_id: abo.bar,
    });
    expect(error, `Austragen scheiterte: ${error?.message}`).toBeNull();

    const ergebnis = (data ?? [])[0] as Record<string, unknown>;
    expect(ergebnis.platz_beendet).toBe(true);
    expect(ergebnis.eintrag_entfernt).toBe(true);
    // Beim Kursabo ist der Kursplatz das Abo — beides endet zusammen, heute.
    expect(ergebnis.abo_beendet).toBe(true);
    expect(ergebnis.abo_endet_am).toBe(HEUTE);

    const { data: danach } = await service
      .from("subscriptions")
      .select("status, cancelled_at")
      .eq("id", abo.bar)
      .single();
    expect(danach!.status).toBe("cancelled");
    expect(danach!.cancelled_at).toBe(HEUTE);

    // Er steht nicht mehr in der Anwesenheitsliste — das war die Beschwerde.
    expect(standVon(await zahlungsstand(), "bar")).toBeUndefined();

    // Die Zahlung bleibt: Sie ist passiert.
    const { data: zahlungen } = await service
      .from("cash_payments")
      .select("amount, entry_id")
      .eq("subscription_id", abo.bar);
    expect(zahlungen).toHaveLength(1);
    expect(zahlungen![0].entry_id).toBeNull();
  });

  it("nimmt einer Flatrate nur diesen Kursplatz, nicht das Abo", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    await eintragAnlegen("flat", 90);

    const { data, error } = await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: flatKursId,
      p_subscription_id: abo.flat,
    });
    expect(error, `Austragen scheiterte: ${error?.message}`).toBeNull();

    const ergebnis = (data ?? [])[0] as Record<string, unknown>;
    expect(ergebnis.platz_beendet).toBe(true);
    expect(ergebnis.abo_beendet).toBe(false);
    // Der Eintrag gehört zur Flatrate, nicht zu diesem Kurs — er bleibt.
    expect(ergebnis.eintrag_entfernt).toBe(false);

    const { data: danach } = await service
      .from("subscriptions")
      .select("status")
      .eq("id", abo.flat)
      .single();
    expect(danach!.status).toBe("active");
  });

  it("kündigt bei „hört ganz auf“ zum Ende des laufenden Zyklus", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    await eintragAnlegen("flat", 90);

    const { data, error } = await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: flatKursId,
      p_subscription_id: abo.flat,
      p_ganz: true,
    });
    expect(error, `Austragen scheiterte: ${error?.message}`).toBeNull();

    const ergebnis = (data ?? [])[0] as Record<string, unknown>;
    expect(ergebnis.abo_beendet).toBe(true);
    // Der erste nicht mehr bezahlte Tag, wie in PROJ-107 entschieden — der
    // Kursplatz endet heute, die Kündigung zum Zyklusende.
    expect(ergebnis.abo_endet_am).toBe(tagePlus(LAUFEND_BIS, 1));
    expect(ergebnis.eintrag_entfernt).toBe(true);

    const { data: danach } = await service
      .from("subscriptions")
      .select("status, pending_status, pending_effective_date")
      .eq("id", abo.flat)
      .single();
    expect(danach!.status).toBe("active");
    expect(danach!.pending_status).toBe("cancelled");
    expect(danach!.pending_effective_date).toBe(tagePlus(LAUFEND_BIS, 1));
  });

  it("lässt die Warteliste nachrücken", async () => {
    // Der Flatkurs hat einen Platz, und er ist belegt. Willi wartet.
    const { error: warteFehler } = await service.from("waitlist_entries").insert({
      course_id: flatKursId,
      customer_id: kunde.warteliste,
      chosen_date: HEUTE,
      desired_plan: "single_course",
    });
    expect(warteFehler, `Warteliste: ${warteFehler?.message}`).toBeNull();

    const { data, error } = await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: flatKursId,
      p_subscription_id: abo.flat,
    });
    expect(error, `Austragen scheiterte: ${error?.message}`).toBeNull();
    expect(Number((data ?? [])[0].nachgeruckt)).toBe(1);

    const { count } = await service
      .from("waitlist_entries")
      .select("id", { count: "exact", head: true })
      .eq("course_id", flatKursId);
    expect(count).toBe(0);
  });

  it("endet beim zweiten Mal ohne Fehler", async () => {
    await eintragAnlegen("bar", 60);
    await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: kursId,
      p_subscription_id: abo.bar,
    });

    const { data, error } = await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: kursId,
      p_subscription_id: abo.bar,
    });
    // Der Zustand ist schon erreicht — das ist kein Defekt, und es darf nicht
    // wie einer aussehen.
    expect(error, `Zweiter Griff scheiterte: ${error?.message}`).toBeNull();
    expect((data ?? [])[0].platz_beendet).toBe(false);
  });

  it("weist jemanden mit Mandat ab", async () => {
    const { error } = await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: kursId,
      p_subscription_id: abo.mandat,
    });
    // Eine Lehrkraft beendet keine Lastschrift-Abos: Daran hängen
    // Lastschriftlauf und offene Posten.
    expect(error?.message).toContain("not a cash payer");
  });

  it("weist eine Lehrkraft ab, die diesen Kurs nicht unterrichtet", async () => {
    const { error } = await alsFremderLehrer.rpc("barzahler_austragen", {
      p_course_id: kursId,
      p_subscription_id: abo.bar,
    });
    expect(error?.message).toContain("not authorized");
  });

  it("weist ein kursloses Abo ohne Platz in diesem Kurs ab", async () => {
    // Gefunden beim Rotteam-Blick der Abnahme (2026-12-08): Beim kurslosen Abo
    // fehlte die Prüfung, ob es überhaupt zu diesem Kurs gehört. Eine Lehrkraft
    // hätte mit `p_ganz` die Flatrate eines beliebigen Barzahlers kündigen und
    // seinen Eintrag löschen können — über die Oberfläche nicht erreichbar,
    // über die Serveraktion schon.
    const eintrag = await eintragAnlegen("fremd", 90);

    const { error } = await alsLehrer.rpc("barzahler_austragen", {
      p_course_id: flatKursId,
      p_subscription_id: abo.fremd,
      p_ganz: true,
    });
    expect(error?.message).toContain("subscription not in this course");

    // Der Schaden, der nicht eintreten durfte: Das Abo läuft unverändert …
    const { data: danach } = await service
      .from("subscriptions")
      .select("status, pending_status")
      .eq("id", abo.fremd)
      .single();
    expect(danach!.status).toBe("active");
    expect(danach!.pending_status).toBeNull();

    // … und sein Eintrag steht noch.
    const { data: eintraege } = await service
      .from("cash_entries")
      .select("id")
      .eq("id", eintrag);
    expect(eintraege).toHaveLength(1);
  });

  it("lässt die Verwaltung ein kursloses Abo mit Platz weiter austragen", async () => {
    // Die Gegenprobe zum Zaun: Der Zaun soll den falschen Fall abweisen, nicht
    // den richtigen mitnehmen. Flora hat einen Platz im Flatkurs.
    const { data, error } = await alsAdmin.rpc("barzahler_austragen", {
      p_course_id: flatKursId,
      p_subscription_id: abo.flat,
    });
    expect(error, `Austragen scheiterte: ${error?.message}`).toBeNull();
    expect((data ?? [])[0].platz_beendet).toBe(true);
  });
});

describe("PROJ-109: Die Funktionen, die mitgeändert wurden", () => {
  it("meldet eine nachlaufend entstandene Abschrift als nicht zurücknehmbar", async () => {
    await legeZyklusAn(VORHER_VON, VORHER_BIS);
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);
    await eintragAnlegen("bar", 60);
    await service.rpc("barzyklen_nachziehen");

    const { data, error } = await alsAdmin.rpc("get_cash_cycles");
    expect(error, `Zyklen: ${error?.message}`).toBeNull();
    const zeile = (data ?? [])[0] as Record<string, unknown>;
    expect(zeile.ends_on).toBe(VORHER_BIS);
    // Eine Schaltfläche, die immer scheitert, ist schlimmer als keine.
    expect(zeile.kann_zurueck).toBe(false);

    const { error: zurueck } = await alsAdmin.rpc("undo_cash_cycle");
    expect(zurueck?.message).toContain("cash cycles follow billing cycles");
  });

  it("gibt das Kündigungsfenster unverändert heraus und prüft weiter die Rechte", async () => {
    await legeZyklusAn(LAUFEND_VON, LAUFEND_BIS);

    // Die Verwaltung darf fremde Abos fragen — die Rechnung steht jetzt im
    // Kern, die Prüfung in der Hülle.
    const { data, error } = await alsAdmin.rpc("abo_kuendigungsfenster", {
      p_subscription_id: abo.bar,
    });
    expect(error, `Fenster: ${error?.message}`).toBeNull();
    const fenster = (data ?? [])[0] as Record<string, unknown>;
    expect(fenster.zyklusschluss).toBe(LAUFEND_BIS);
    expect(fenster.wirksam_zum).toBe(tagePlus(LAUFEND_BIS, 1));

    // Eine Lehrkraft ist nicht die Verwaltung und nicht der Kunde.
    const { error: abgewiesen } = await alsLehrer.rpc("abo_kuendigungsfenster", {
      p_subscription_id: abo.bar,
    });
    expect(abgewiesen?.message).toContain("not authorized");
  });
});

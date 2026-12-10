import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { angemeldetAls } from "./anmeldung";

/**
 * PROJ-111: Endet der Rabatt wirklich nach der ersten Abbuchung?
 *
 * Diese Frage entscheidet sich in der Datenbank, in `release_collection_run` —
 * dem Vorgang, der aus Lastschriftpositionen Rechnungen macht (PROJ-61). Nur
 * dort ist zu sehen, ob der Merker greift, ob er abgeraeumt wird und ob ein
 * Preis von Hand ihn sticht. Eine Oberflaechenpruefung kaeme hier nie hin:
 * Die Freigabe ist ein Knopf, und was danach am Abo steht, steht in der
 * Datenbank.
 *
 * Geprueft wird die Freigabe als **Admin** mit zweiter Stufe — der
 * Dienstschluessel ist fuer `current_role() = 'admin'` kein Admin, und die
 * Funktion lehnt ihn ab.
 *
 * Die Faelligkeitsdaten liegen im Jahr 2030, weit hinter allem, was andere
 * Pruefungen anlegen.
 *
 * Braucht die Migration 20261209233000_proj111_gutschein_art_und_erste_abbuchung.sql.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ADMIN = "e2e8-admin@viennasalsastudio.test";
const PASSWORT = "CorrectPassword123!";

const marke = Date.now();
const KUNDE = `proj111-kunde-${marke}@viennasalsastudio.test`;
/** Fuer die Gutscheinpruefung: Sie antwortet nur, wo es noch kein Abo gibt. */
const FRISCHER = `proj111-frisch-${marke}@viennasalsastudio.test`;

const FAELLIG_FREIGEGEBEN = "2030-03-14";
const FAELLIG_OFFEN = "2030-03-15";

const RABATTIERT = 48;
const REGULAER = 65;
const VON_HAND = 70;

let service: SupabaseClient;
let alsAdmin: SupabaseClient;
let alsFrischerKunde: SupabaseClient;
/** Der Kunde, dem die Abos dieser Pruefung gehoeren — fuer die Rechte. */
let alsEigentuemer: SupabaseClient;

let kundeId = "";
let frischerId = "";
const konten: string[] = [];
const abos: Record<string, string> = {};
const laeufe: string[] = [];
const gutscheine: string[] = [];

/** Ein Abo mit Merker. `preis` kann davon abweichen — das ist der Prüffall. */
async function legeAboAn(
  name: string,
  preis: number,
  merker: { intro: number; regulaer: number } | null
): Promise<string> {
  const { data, error } = await service
    .from("subscriptions")
    .insert({
      customer_id: kundeId,
      name,
      price: preis,
      status: "active",
      cycle_anchor_date: "2030-03-01",
      intro_price: merker?.intro ?? null,
      intro_regular_price: merker?.regulaer ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(`${name}: ${error.message}`);
  abos[name] = data.id;
  return data.id;
}

/** Ein Lauf mit je einer Position pro Abo, Betrag = Preis des Abos. */
async function legeLaufAn(faellig: string, aboIds: string[]): Promise<string> {
  const { data: lauf, error } = await service
    .from("sepa_collection_runs")
    .insert({ due_date: faellig })
    .select("id")
    .single();
  if (error) throw new Error(`Lauf ${faellig}: ${error.message}`);
  laeufe.push(lauf.id);

  // So baut die Anwendung die Positionen (sepa-collections.ts: `amount:
  // s.price`) — mit dem Preis, der gerade am Abo steht. Beim Merker ist das
  // der rabattierte, und genau darueber muss die Rechnung lauten.
  const { data: preise } = await service.from("subscriptions").select("id, price").in("id", aboIds);
  const { error: posFehler } = await service.from("sepa_collection_items").insert(
    (preise ?? []).map((abo, i) => ({
      run_id: lauf.id,
      customer_id: kundeId,
      subscription_id: abo.id,
      amount: abo.price as number,
      iban: "AT611904300234573201",
      account_holder_name: "E2E111 Pruefung",
      mandate_reference: `E2E111-${marke}-${i}`,
    }))
  );
  if (posFehler) throw new Error(`Positionen ${faellig}: ${posFehler.message}`);
  return lauf.id;
}

async function abo(name: string) {
  const { data, error } = await service
    .from("subscriptions")
    .select("price, intro_price, intro_regular_price")
    .eq("id", abos[name])
    .single();
  if (error) throw new Error(`${name} nicht lesbar: ${error.message}`);
  return {
    preis: Number(data.price),
    intro: data.intro_price === null ? null : Number(data.intro_price),
    regulaer: data.intro_regular_price === null ? null : Number(data.intro_regular_price),
  };
}

/**
 * Die Antwort von `check_coupon_code`. Der Dienstclient dieses Tests ist nicht
 * gegen die erzeugten Typen gebunden, also steht die Satzform hier — und wenn
 * die Migration sie aendert, meldet sich die Pruefung.
 */
type Pruefantwort = {
  valid: boolean;
  code_kind: string | null;
  discount_type: string | null;
  discount_amount: number | null;
  rate_limited: boolean;
  discount_scope: string | null;
};

async function pruefeCode(code: string): Promise<{ antwort: Pruefantwort | null; fehler: string | null }> {
  const { data, error } = await alsFrischerKunde.rpc("check_coupon_code", { p_code: code }).maybeSingle();
  return { antwort: (data ?? null) as Pruefantwort | null, fehler: error?.message ?? null };
}

async function rechnungFuer(name: string) {
  const { data } = await service
    .from("invoices")
    .select("gross_amount, sepa_collection_items!inner(subscription_id)")
    .eq("sepa_collection_items.subscription_id", abos[name])
    .maybeSingle();
  return data === null ? null : Number(data.gross_amount);
}

beforeAll(async () => {
  service = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

  for (const mail of [KUNDE, FRISCHER]) {
    const { data, error } = await service.auth.admin.createUser({
      email: mail,
      password: PASSWORT,
      email_confirm: true,
    });
    if (error || !data.user) throw new Error(`PROJ-111 Konto ${mail}: ${error?.message}`);
    konten.push(data.user.id);
    if (mail === KUNDE) kundeId = data.user.id;
    else frischerId = data.user.id;
  }

  alsAdmin = await angemeldetAls(URL, ANON, ADMIN, PASSWORT);
  alsFrischerKunde = await angemeldetAls(URL, ANON, FRISCHER, PASSWORT);
  alsEigentuemer = await angemeldetAls(URL, ANON, KUNDE, PASSWORT);

  await legeAboAn("E2E111 Merker", RABATTIERT, { intro: RABATTIERT, regulaer: REGULAER });
  await legeAboAn("E2E111 Preis von Hand", VON_HAND, { intro: RABATTIERT, regulaer: REGULAER });
  await legeAboAn("E2E111 Lauf offen", RABATTIERT, { intro: RABATTIERT, regulaer: REGULAER });
  await legeAboAn("E2E111 Ohne Lauf", RABATTIERT, { intro: RABATTIERT, regulaer: REGULAER });
  await legeAboAn("E2E111 Dauerrabatt", RABATTIERT, null);

  // Zwei Gutscheine für die Prüfung der Kundenauskunft.
  const { data: codes, error: codeFehler } = await service
    .from("coupons")
    .insert([
      {
        code: `E2E111DAUER${marke}`,
        discount_type: "percent",
        discount_amount: 20,
        max_redemptions: 9,
        discount_scope: "permanent",
      },
      {
        code: `E2E111ERSTE${marke}`,
        discount_type: "fixed",
        discount_amount: 17,
        max_redemptions: 9,
        discount_scope: "first_charge",
      },
    ])
    .select("id");
  if (codeFehler) throw new Error(`Gutscheine: ${codeFehler.message}`);
  for (const c of codes ?? []) gutscheine.push(c.id);
});

afterAll(async () => {
  // In der Reihenfolge der Abhängigkeiten.
  for (const id of laeufe) {
    await service.from("notification_queue").delete().like("dedupe_key", `%:${id}`);
    const { data: rechnungen } = await service
      .from("invoices")
      .select("id, sepa_collection_items!inner(run_id)")
      .eq("sepa_collection_items.run_id", id);
    for (const r of rechnungen ?? []) await service.from("invoices").delete().eq("id", r.id);
    await service.from("sepa_collection_items").delete().eq("run_id", id);
    await service.from("sepa_collection_runs").delete().eq("id", id);
  }
  for (const id of Object.values(abos)) await service.from("subscriptions").delete().eq("id", id);
  for (const id of gutscheine) await service.from("coupons").delete().eq("id", id);
  for (const id of konten) await service.auth.admin.deleteUser(id);

  // Nachsehen, dass nichts liegen bleibt: Eine vergessene Zeile hat in PROJ-107
  // fünfundzwanzig Prüfungen verdorben.
  const { data: resteAbos } = await service
    .from("subscriptions")
    .select("id")
    .like("name", "E2E111%");
  const { data: resteCodes } = await service.from("coupons").select("id").like("code", "E2E111%");
  if ((resteAbos ?? []).length > 0 || (resteCodes ?? []).length > 0) {
    throw new Error(
      `PROJ-111: Reste nach dem Aufräumen — ${(resteAbos ?? []).length} Abos, ${(resteCodes ?? []).length} Gutscheine`
    );
  }
});

describe("PROJ-111: Die Datenbank schützt den Merker", () => {
  it("lehnt einen halben Merker ab", async () => {
    const { error } = await service.from("subscriptions").insert({
      customer_id: kundeId,
      name: "E2E111 Halber Merker",
      price: 48,
      status: "active",
      intro_price: 48,
    });
    expect(error?.message ?? "", "Ein halber Merker wäre eine Falle").toContain(
      "subscriptions_intro_beides_oder_nichts"
    );
  });

  it("lehnt einen regulären Preis unter dem rabattierten ab", async () => {
    const { error } = await service.from("subscriptions").insert({
      customer_id: kundeId,
      name: "E2E111 Verdreht",
      price: 48,
      status: "active",
      intro_price: 65,
      intro_regular_price: 48,
    });
    expect(error?.message ?? "", "Ein Merker darf den Beitrag nicht senken").toContain(
      "subscriptions_intro_beides_oder_nichts"
    );
  });

  it("lässt genau zwei Gutschein-Arten zu", async () => {
    const { error } = await service.from("coupons").insert({
      code: `E2E111DREISTUFIG${marke}`,
      discount_type: "fixed",
      discount_amount: 5,
      max_redemptions: 1,
      discount_scope: "drei_zyklen",
    });
    expect(error?.code, "Eine dritte Art gibt es nicht").toBe("23514");
  });
});

describe("PROJ-111: Die Gutscheinprüfung nennt die Art", () => {
  it("sagt beim Dauerrabatt „permanent“", async () => {
    const { antwort, fehler } = await pruefeCode(`E2E111DAUER${marke}`);
    expect(fehler, "Prüfung fehlgeschlagen").toBeNull();
    expect(antwort?.valid, "Code sollte gelten").toBe(true);
    expect(antwort?.discount_scope).toBe("permanent");
  });

  it("sagt bei „nur erste Abbuchung“ first_charge, mit Betrag", async () => {
    const { antwort, fehler } = await pruefeCode(`E2E111ERSTE${marke}`);
    expect(fehler, "Prüfung fehlgeschlagen").toBeNull();
    expect(antwort?.valid).toBe(true);
    expect(antwort?.discount_scope).toBe("first_charge");
    expect(Number(antwort?.discount_amount)).toBe(17);
    expect(antwort?.discount_type).toBe("fixed");
  });

  it("verrät bei einem unbekannten Code keine Art", async () => {
    const { antwort } = await pruefeCode(`E2E111GIBTESNICHT${marke}`);
    expect(antwort?.valid).toBe(false);
    expect(antwort?.discount_scope).toBeNull();
  });

  it("antwortet einem Unangemeldeten gar nicht", async () => {
    const anonym = createClient(URL, ANON, { auth: { persistSession: false } });
    const { error } = await anonym.rpc("check_coupon_code", { p_code: `E2E111DAUER${marke}` });
    expect(error?.message ?? "", "Ohne Anmeldung keine Auskunft").toContain("not authenticated");
  });
});

describe("PROJ-111: Der Rabatt endet mit der ersten Abbuchung", () => {
  it("hält den Merker, solange der Lauf nicht freigegeben ist", async () => {
    await legeLaufAn(FAELLIG_OFFEN, [abos["E2E111 Lauf offen"]]);

    // Angelegt, Datei erzeugt, nicht bestätigt: Abgebucht ist erst, was eine
    // Rechnung hat (PROJ-47/61).
    const stand = await abo("E2E111 Lauf offen");
    expect(stand.preis, "Der Preis darf sich nicht bewegen").toBe(RABATTIERT);
    expect(stand.intro, "Der Merker gehört noch dem Kunden").toBe(RABATTIERT);
    expect(stand.regulaer).toBe(REGULAER);
  });

  it("stellt bei der Freigabe auf den regulären Preis um und räumt den Merker ab", async () => {
    const laufId = await legeLaufAn(FAELLIG_FREIGEGEBEN, [
      abos["E2E111 Merker"],
      abos["E2E111 Preis von Hand"],
      abos["E2E111 Dauerrabatt"],
    ]);

    const { error } = await alsAdmin.rpc("release_collection_run", { p_run_id: laufId });
    expect(error?.message ?? null, "Freigabe fehlgeschlagen").toBeNull();

    const stand = await abo("E2E111 Merker");
    expect(stand.preis, "Ab jetzt läuft das Abo regulär").toBe(REGULAER);
    expect(stand.intro, "Der Merker ist verbraucht").toBeNull();
    expect(stand.regulaer).toBeNull();
  });

  it("stellt die Rechnung über den rabattierten Betrag", async () => {
    // Die Rechnung ist der Beleg dieser einen Abbuchung — sie muss den Rabatt
    // tragen, obwohl das Abo danach regulär weiterläuft.
    expect(await rechnungFuer("E2E111 Merker")).toBe(RABATTIERT);
  });

  it("lässt einen Preis von Hand stehen und räumt den Merker nur ab", async () => {
    // Dieselbe Regel wie in PROJ-102: Wer den Preis selbst gesetzt hat — von
    // Hand oder durch ein Flatrate-Upgrade (PROJ-87/88) —, hat entschieden.
    const stand = await abo("E2E111 Preis von Hand");
    expect(stand.preis, "Der eigene Preis sticht den Merker").toBe(VON_HAND);
    expect(stand.intro, "Stehen bleiben darf er trotzdem nicht").toBeNull();
    expect(stand.regulaer).toBeNull();
  });

  it("lässt ein Abo ohne Merker unangetastet", async () => {
    const stand = await abo("E2E111 Dauerrabatt");
    expect(stand.preis, "Ein Dauerrabatt bleibt ein Dauerrabatt").toBe(RABATTIERT);
    expect(stand.intro).toBeNull();
  });

  it("lässt ein Abo außerhalb des Laufs unangetastet", async () => {
    // Steht dafür, was bei einem gekündigten oder pausierten Abo passiert: Es
    // kommt in keinen Lauf, also bleibt sein Merker, wo er ist.
    const stand = await abo("E2E111 Ohne Lauf");
    expect(stand.preis).toBe(RABATTIERT);
    expect(stand.intro).toBe(RABATTIERT);
    expect(stand.regulaer).toBe(REGULAER);
  });

  it("hält den Merker auch, wenn der offene Lauf verworfen wird", async () => {
    // Der zweite Teil derselben Zusage: Eine abgelehnte Bankdatei darf den
    // Kunden seinen Rabatt nicht kosten (PROJ-47).
    const { data: lauf } = await service
      .from("sepa_collection_runs")
      .select("id")
      .eq("due_date", FAELLIG_OFFEN)
      .single();
    await service.from("sepa_collection_items").delete().eq("run_id", lauf!.id);
    await service.from("sepa_collection_runs").delete().eq("id", lauf!.id);

    const stand = await abo("E2E111 Lauf offen");
    expect(stand.intro, "Verworfen heißt nicht abgebucht").toBe(RABATTIERT);
    expect(stand.regulaer).toBe(REGULAER);
    expect(stand.preis).toBe(RABATTIERT);
  });

  it("gibt denselben Lauf nicht zweimal frei", async () => {
    const { data: lauf } = await service
      .from("sepa_collection_runs")
      .select("id")
      .eq("due_date", FAELLIG_FREIGEGEBEN)
      .single();
    const { error } = await alsAdmin.rpc("release_collection_run", { p_run_id: lauf!.id });
    expect(error?.message ?? "", "Eine zweite Freigabe wäre ein zweiter Rechnungssatz").toContain(
      "already released"
    );
  });
});

describe("PROJ-111: Wer den Merker und die Art ändern darf", () => {
  // Eine Sperre durch RLS liefert **leer statt Fehler**. Geprüft wird deshalb
  // nie nur „es gab keinen Fehler“, sondern immer der Inhalt danach — sonst
  // meldete ein Test grün, der ein Verbot messen wollte.

  it("lässt einen Kunden die Gutscheintabelle nicht lesen", async () => {
    const { data, error } = await alsEigentuemer.from("coupons").select("code, discount_scope");
    expect(error?.message ?? null, "Kein Fehler erwartet, sondern Leere").toBeNull();
    expect(data ?? [], "Die Art eines Codes ist Betreibersache").toEqual([]);
  });

  it("lässt einen Kunden die Art eines Gutscheins nicht umstellen", async () => {
    const vorher = await service
      .from("coupons")
      .select("discount_scope")
      .eq("id", gutscheine[1])
      .single();
    expect(vorher.data?.discount_scope, "Aufbau falsch: erwartet first_charge").toBe("first_charge");

    await alsEigentuemer
      .from("coupons")
      .update({ discount_scope: "permanent" })
      .eq("id", gutscheine[1]);

    const nachher = await service
      .from("coupons")
      .select("discount_scope")
      .eq("id", gutscheine[1])
      .single();
    expect(nachher.data?.discount_scope, "Ein Kunde hat seine Rabattart umgeschrieben").toBe(
      "first_charge"
    );
  });

  it("zeigt dem Kunden den Merker an seinem eigenen Abo", async () => {
    // Gewollt: Im Profil steht, was nach der ersten Abbuchung gilt. Diese
    // Prüfung belegt zugleich, dass die nächste am **Schreibrecht** scheitert
    // und nicht schon am Leserecht.
    const { data, error } = await alsEigentuemer
      .from("subscriptions")
      .select("id, intro_price, intro_regular_price")
      .eq("id", abos["E2E111 Ohne Lauf"])
      .maybeSingle();
    expect(error?.message ?? null).toBeNull();
    expect(Number(data?.intro_price), "Sein eigener Rabatt darf ihm nicht verborgen sein").toBe(
      RABATTIERT
    );
  });

  it("lässt einen Kunden den Merker an seinem eigenen Abo nicht setzen", async () => {
    // Der gefährliche Versuch: einen Merker so legen, dass die nächste Freigabe
    // den Preis senkt. Die CHECK-Bedingung verbietet schon die Richtung, aber
    // scheitern soll es eine Stufe früher — am Schreibrecht.
    await alsEigentuemer
      .from("subscriptions")
      .update({ intro_price: 10, intro_regular_price: 10 })
      .eq("id", abos["E2E111 Ohne Lauf"]);

    const nachher = await abo("E2E111 Ohne Lauf");
    expect(nachher.intro, "Ein Kunde hat seinen eigenen Rabattmerker gesetzt").toBe(RABATTIERT);
    expect(nachher.regulaer).toBe(REGULAER);
    expect(nachher.preis).toBe(RABATTIERT);
  });

  it("lässt einen Kunden einen Lauf nicht freigeben", async () => {
    // Der kürzeste Weg zum eigenen Vorteil wäre, die Umstellung selbst
    // auszulösen — oder einen fremden Lauf abzurechnen.
    const { data: lauf } = await service
      .from("sepa_collection_runs")
      .select("id")
      .eq("due_date", FAELLIG_FREIGEGEBEN)
      .maybeSingle();
    if (!lauf) throw new Error("Aufbau falsch: freigegebener Lauf nicht gefunden");

    const { error } = await alsEigentuemer.rpc("release_collection_run", { p_run_id: lauf.id });
    expect(error?.message ?? "", "Ein Kunde darf keinen Lastschriftlauf freigeben").toContain(
      "not authorized"
    );
  });
});

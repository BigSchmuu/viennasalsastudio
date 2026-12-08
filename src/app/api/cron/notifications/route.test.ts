import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const runDailyChecks = vi.fn();
const runFollowupChecks = vi.fn();
const runEveningChecks = vi.fn();
const drainPendingQueue = vi.fn();
const vollzieheFaelligeAenderungen = vi.fn();
const vollzieheFaelligeUmwandlungen = vi.fn();
const fuehreStudentenpreisLaufDurch = vi.fn();
const ergaenzeSerienTermine = vi.fn();
const raeumeVerwaisteBilder = vi.fn();
const zieheBarzyklenNach = vi.fn();

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: vi.fn(() => ({})),
}));
vi.mock("@/lib/subscriptions/faellige-aenderungen", () => ({
  vollzieheFaelligeAenderungen: (...args: unknown[]) => vollzieheFaelligeAenderungen(...args),
}));
vi.mock("@/lib/subscriptions/studentenpreis", () => ({
  fuehreStudentenpreisLaufDurch: (...args: unknown[]) => fuehreStudentenpreisLaufDurch(...args),
}));
vi.mock("@/lib/courses/umwandlungen", () => ({
  vollzieheFaelligeUmwandlungen: (...args: unknown[]) => vollzieheFaelligeUmwandlungen(...args),
}));
vi.mock("@/lib/events/termine-nachlegen", () => ({
  ergaenzeSerienTermine: (...args: unknown[]) => ergaenzeSerienTermine(...args),
}));
vi.mock("@/lib/events/bilder-aufraeumen", () => ({
  raeumeVerwaisteBilder: (...args: unknown[]) => raeumeVerwaisteBilder(...args),
}));
vi.mock("@/lib/barzahlungen/nachziehen", () => ({
  zieheBarzyklenNach: (...args: unknown[]) => zieheBarzyklenNach(...args),
}));
vi.mock("@/lib/notifications/dispatch", () => ({
  runDailyChecks: (...args: unknown[]) => runDailyChecks(...args),
  runFollowupChecks: (...args: unknown[]) => runFollowupChecks(...args),
  runEveningChecks: (...args: unknown[]) => runEveningChecks(...args),
  drainPendingQueue: (...args: unknown[]) => drainPendingQueue(...args),
}));

describe("GET /api/cron/notifications", () => {
  beforeEach(() => {
    vi.resetModules();
    runDailyChecks.mockReset().mockResolvedValue({ reminders: 2, effective: 1 });
    runFollowupChecks.mockReset().mockResolvedValue({ followup: 1 });
    runEveningChecks.mockReset().mockResolvedValue({ evening: 4 });
    drainPendingQueue.mockReset().mockResolvedValue({ processed: 3 });
    vollzieheFaelligeAenderungen
      .mockReset()
      .mockResolvedValue({ vollzogen: 2, gekuendigt: 1, freigewordeneKurse: [] });
    vollzieheFaelligeUmwandlungen.mockReset().mockResolvedValue({ angekuendigt: 1, umgewandelt: 1 });
    fuehreStudentenpreisLaufDurch
      .mockReset()
      .mockResolvedValue({ angekuendigt: 0, umgestellt: 0, uebersprungen: 0, ohneGeburtsdatum: 0 });
    ergaenzeSerienTermine.mockReset().mockResolvedValue({ serien: 2, termine: 3 });
    raeumeVerwaisteBilder.mockReset().mockResolvedValue({ verwaist: 1 });
    zieheBarzyklenNach.mockReset().mockResolvedValue({ barzyklen: 1 });
    process.env.CRON_SECRET = "test-secret";
  });

  it("rejects requests without the correct bearer token", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications");
    const response = await GET(request);
    expect(response.status).toBe(401);
    expect(runDailyChecks).not.toHaveBeenCalled();
  });

  it("rejects requests with a wrong bearer token", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer wrong-secret" },
    });
    const response = await GET(request);
    expect(response.status).toBe(401);
  });

  it("runs the morning checks (daily + PROJ-29 followup) and drains the queue by default", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(runDailyChecks).toHaveBeenCalledTimes(1);
    expect(runFollowupChecks).toHaveBeenCalledTimes(1);
    expect(runEveningChecks).not.toHaveBeenCalled();
    expect(drainPendingQueue).toHaveBeenCalledTimes(1);
    // Der Morgenlauf vollzieht faellige Abo-Aenderungen; die freigewordenen
    // Kurse gehoeren in die Nachrueckung, nicht in die Antwort.
    expect(vollzieheFaelligeAenderungen).toHaveBeenCalledTimes(1);
    expect(vollzieheFaelligeUmwandlungen).toHaveBeenCalledTimes(1);
    // PROJ-54: Der Morgenlauf legt fehlende Serientermine nach.
    expect(ergaenzeSerienTermine).toHaveBeenCalledTimes(1);
    // PROJ-55: Der Morgenlauf raeumt Bilddateien ohne Eintrag weg.
    expect(raeumeVerwaisteBilder).toHaveBeenCalledTimes(1);
    // PROJ-102: Der Morgenlauf prueft den Studierendenpreis.
    expect(fuehreStudentenpreisLaufDurch).toHaveBeenCalledTimes(1);
    // PROJ-109: Der Morgenlauf zieht das Barzahler-Archiv nach.
    expect(zieheBarzyklenNach).toHaveBeenCalledTimes(1);
    expect(body).toEqual({
      reminders: 2,
      effective: 1,
      followup: 1,
      vollzogen: 2,
      gekuendigt: 1,
      freigewordeneKurse: [],
      angekuendigt: 1,
      umgewandelt: 1,
      serien: 2,
      termine: 3,
      verwaist: 1,
      barzyklen: 1,
      // PROJ-102: eigene Namen, weil die Kursumwandlung ebenfalls
      // `angekuendigt` meldet — flach gemischt haette der eine Wert den
      // anderen verdeckt.
      studentenpreisAngekuendigt: 0,
      studentenpreisUmgestellt: 0,
      studentenpreisUebersprungen: 0,
      studentenpreisOhneGeburtsdatum: 0,
      processed: 3,
    });
  });

  it("leert bei ?run=queue nur die Warteschlange und nichts sonst", async () => {
    // Der kurze Lauf. Liefe hier versehentlich ein Tagesschritt mit,
    // verschickte er Erinnerungen sechsmal pro Stunde — deshalb steht diese
    // Prüfung auf *jedem* anderen Schritt einzeln.
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications?run=queue", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(drainPendingQueue).toHaveBeenCalledTimes(1);
    expect(runDailyChecks).not.toHaveBeenCalled();
    expect(runFollowupChecks).not.toHaveBeenCalled();
    expect(runEveningChecks).not.toHaveBeenCalled();
    expect(vollzieheFaelligeAenderungen).not.toHaveBeenCalled();
    expect(vollzieheFaelligeUmwandlungen).not.toHaveBeenCalled();
    expect(ergaenzeSerienTermine).not.toHaveBeenCalled();
    expect(raeumeVerwaisteBilder).not.toHaveBeenCalled();
    // Nur das Ergebnis der Warteschlange, keine Nullwerte der übrigen Schritte:
    // Ein Lauf soll nicht so aussehen, als hätte er etwas geprüft.
    expect(body).toEqual({ processed: 3 });
  });

  it("meldet einen Fehler in der Warteschlange auch im Viertelstundenlauf", async () => {
    // Vercel zeigt in der Übersicht nur den Statuscode. Ein stiller 200er wäre
    // hier besonders tückisch: Der Lauf käme alle 10 Minuten wieder und
    // scheiterte jedes Mal unbemerkt.
    drainPendingQueue.mockRejectedValueOnce(new Error("SMTP weg"));
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications?run=queue", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.fehler).toBeTruthy();
  });

  it("runs only the PROJ-29 evening check when ?run=evening, not the morning checks", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications?run=evening", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(runEveningChecks).toHaveBeenCalledTimes(1);
    expect(runDailyChecks).not.toHaveBeenCalled();
    expect(runFollowupChecks).not.toHaveBeenCalled();
    expect(drainPendingQueue).toHaveBeenCalledTimes(1);
    // Der Abendlauf vollzieht nichts: Ein Stichtag gehoert an den Tagesanfang,
    // und zweimal taeglich braucht es nicht.
    expect(vollzieheFaelligeAenderungen).not.toHaveBeenCalled();
    expect(vollzieheFaelligeUmwandlungen).not.toHaveBeenCalled();
    // Ein heute Nacht angelegter Termin liegt vier Wochen in der Zukunft —
    // zweimal taeglich nachlegen braucht es dafuer nicht.
    expect(ergaenzeSerienTermine).not.toHaveBeenCalled();
    expect(raeumeVerwaisteBilder).not.toHaveBeenCalled();
    // PROJ-102: Ein Stichtag gehoert an den Tagesanfang — der Abendlauf
    // kuendigt nichts an und stellt nichts um.
    expect(fuehreStudentenpreisLaufDurch).not.toHaveBeenCalled();
    // PROJ-109: Ein Zyklus endet an einem Tag, nicht an einer Stunde.
    expect(zieheBarzyklenNach).not.toHaveBeenCalled();
    expect(body).toEqual({
      evening: 4,
      vollzogen: 0,
      gekuendigt: 0,
      angekuendigt: 0,
      umgewandelt: 0,
      serien: 0,
      termine: 0,
      verwaist: 0,
      barzyklen: 0,
      studentenpreisAngekuendigt: 0,
      studentenpreisUmgestellt: 0,
      studentenpreisUebersprungen: 0,
      studentenpreisOhneGeburtsdatum: 0,
      processed: 3,
    });
  });

  it("still requires the bearer token on the evening run", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications?run=evening");
    const response = await GET(request);
    expect(response.status).toBe(401);
    expect(runEveningChecks).not.toHaveBeenCalled();
  });
  // Bis September 2026 lief der Tageslauf ungeschuetzt durch: warf ein Schritt,
  // blieb alles danach ungetan -- auch der Vollzug faelliger Kuendigungen, und
  // das heisst im Klartext, dass weiter abgebucht wird.
  it("laesst den Rest des Laufs weiterlaufen, wenn der Tageslauf ausfaellt", async () => {
    runDailyChecks.mockRejectedValue(new Error("Verbindung abgebrochen"));
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await GET(request);
    const body = await response.json();

    expect(runFollowupChecks).toHaveBeenCalledTimes(1);
    expect(vollzieheFaelligeAenderungen).toHaveBeenCalledTimes(1);
    expect(drainPendingQueue).toHaveBeenCalledTimes(1);
    expect(body.vollzogen).toBe(2);
    expect(body.processed).toBe(3);
    expect(body.fehler).toEqual(["tageslauf: Verbindung abgebrochen"]);
  });

  it("meldet einen ausgefallenen Schritt mit Statuscode 500", async () => {
    // Vercel zeigt in der Cron-Uebersicht nur den Statuscode -- ein halb
    // gelungener Lauf darf dort nicht wie ein gelungener aussehen.
    drainPendingQueue.mockRejectedValue(new Error("Warteschlange klemmt"));
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await GET(request);

    expect(response.status).toBe(500);
    expect((await response.json()).fehler).toEqual(["warteschlange: Warteschlange klemmt"]);
  });

  it("haelt die Warteschlange am Laufen, wenn der Abo-Vollzug ausfaellt", async () => {
    vollzieheFaelligeAenderungen.mockRejectedValue(new Error("Sperre"));
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer test-secret" },
    });
    const response = await GET(request);
    const body = await response.json();

    expect(drainPendingQueue).toHaveBeenCalledTimes(1);
    expect(body.processed).toBe(3);
    expect(body.vollzogen).toBe(0);
    expect(body.fehler).toEqual(["abo-vollzug: Sperre"]);
  });

  it("haelt den Rest am Laufen, wenn die Kursumwandlung ausfaellt", async () => {
    // PROJ-51: Eine klemmende Umwandlung darf nicht den Abo-Vollzug mitnehmen —
    // der entscheidet darueber, ob weiter abgebucht wird.
    vollzieheFaelligeUmwandlungen.mockRejectedValue(new Error("Sperre"));
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer test-secret" },
    });
    const body = await (await GET(request)).json();

    expect(body.vollzogen).toBe(2);
    expect(body.processed).toBe(3);
    expect(body.umgewandelt).toBe(0);
    expect(body.fehler).toEqual(["kursumwandlung: Sperre"]);
  });

  it("haelt den Rest am Laufen, wenn das Nachlegen der Serientermine ausfaellt", async () => {
    // PROJ-54: Fehlende Termine sind aergerlich, aber der Abo-Vollzug und die
    // Warteschlange duerfen nicht daran haengen.
    ergaenzeSerienTermine.mockRejectedValue(new Error("Serie klemmt"));
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer test-secret" },
    });
    const body = await (await GET(request)).json();

    expect(body.vollzogen).toBe(2);
    expect(body.processed).toBe(3);
    expect(body.termine).toBe(0);
    expect(body.fehler).toEqual(["serientermine: Serie klemmt"]);
  });

  it("nennt jeden ausgefallenen Schritt, nicht nur den ersten", async () => {
    runFollowupChecks.mockRejectedValue(new Error("eins"));
    drainPendingQueue.mockRejectedValue(new Error("zwei"));
    const { GET } = await import("./route");
    const request = new NextRequest("http://localhost/api/cron/notifications", {
      headers: { authorization: "Bearer test-secret" },
    });
    const body = await (await GET(request)).json();

    expect(body.fehler).toEqual(["nachfassen: eins", "warteschlange: zwei"]);
  });
});

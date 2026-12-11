import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  jsDayToWeekday,
  formatDateLocal,
  tagDavor,
  upcomingOccurrences,
  pastOccurrences,
  occurrencesBetween,
  daysUntil,
  selfCheckinWindow,
} from "./dates";
import { UNBEFRISTET } from "./ferien";
import { SELF_CHECKIN_VORLAUF_MINUTEN } from "@/lib/constants/checkin";

describe("jsDayToWeekday", () => {
  it("maps JS Sunday (0) to app Sonntag (6)", () => {
    expect(jsDayToWeekday(0)).toBe(6);
  });

  it("maps JS Monday (1) to app Montag (0)", () => {
    expect(jsDayToWeekday(1)).toBe(0);
  });

  it("maps JS Saturday (6) to app Samstag (5)", () => {
    expect(jsDayToWeekday(6)).toBe(5);
  });
});

describe("formatDateLocal", () => {
  it("formats a local-midnight date without shifting to a different day", () => {
    // Regression test for the toISOString() UTC-shift bug found during PROJ-8 QA:
    // a date constructed at local midnight must not shift back a day when
    // the local timezone is ahead of UTC (e.g. Europe/Vienna in summer).
    const date = new Date(2026, 7, 17); // August 17 2026, local midnight (month is 0-indexed)
    expect(formatDateLocal(date)).toBe("2026-08-17");
  });

  it("pads single-digit month and day with a leading zero", () => {
    const date = new Date(2026, 0, 5); // January 5 2026
    expect(formatDateLocal(date)).toBe("2026-01-05");
  });
});

describe("upcomingOccurrences", () => {
  beforeEach(() => {
    // Sunday 2026-08-16 (app weekday 6)
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 16, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the next N Mondays when today is Sunday", () => {
    const dates = upcomingOccurrences(0, { count: 3 , zeitraum: UNBEFRISTET, ferien: [] });
    expect(dates).toEqual(["2026-08-17", "2026-08-24", "2026-08-31"]);
  });

  it("includes today itself when today matches the requested weekday", () => {
    const dates = upcomingOccurrences(6, { count: 2 , zeitraum: UNBEFRISTET, ferien: [] }); // Sonntag = 6, today is Sunday
    expect(dates).toEqual(["2026-08-16", "2026-08-23"]);
  });

  it("skips dates present in pauseDates while keeping the requested count", () => {
    const dates = upcomingOccurrences(0, { count: 3, pauseDates: ["2026-08-17"] , zeitraum: UNBEFRISTET, ferien: [] });
    expect(dates).toEqual(["2026-08-24", "2026-08-31", "2026-09-07"]);
  });
});

describe("pastOccurrences", () => {
  beforeEach(() => {
    // Sunday 2026-08-16 (app weekday 6)
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 16, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the last N Mondays before today when today is Sunday", () => {
    const dates = pastOccurrences(0, { count: 3 , zeitraum: UNBEFRISTET, ferien: [] });
    expect(dates).toEqual(["2026-08-10", "2026-08-03", "2026-07-27"]);
  });

  it("excludes today even when today matches the requested weekday (PROJ-13: attendance for today comes from the upcoming list, not past)", () => {
    const dates = pastOccurrences(6, { count: 2 , zeitraum: UNBEFRISTET, ferien: [] }); // Sonntag = 6, today is Sunday
    expect(dates).toEqual(["2026-08-09", "2026-08-02"]);
  });

  it("skips dates present in pauseDates while keeping the requested count", () => {
    const dates = pastOccurrences(0, { count: 3, pauseDates: ["2026-08-10"] , zeitraum: UNBEFRISTET, ferien: [] });
    expect(dates).toEqual(["2026-08-03", "2026-07-27", "2026-07-20"]);
  });

  it("returns dates in most-recent-first order", () => {
    const dates = pastOccurrences(0, { count: 2 , zeitraum: UNBEFRISTET, ferien: [] });
    expect(new Date(dates[0]).getTime()).toBeGreaterThan(new Date(dates[1]).getTime());
  });

  it("continues further into the past from an explicit `before` anchor (PROJ-13 'Mehr laden')", () => {
    const initial = pastOccurrences(0, { count: 3 , zeitraum: UNBEFRISTET, ferien: [] }); // 2026-08-10, 08-03, 07-27
    const oldest = new Date(initial[initial.length - 1] + "T00:00:00");
    const more = pastOccurrences(0, { count: 2, before: oldest , zeitraum: UNBEFRISTET, ferien: [] });
    expect(more).toEqual(["2026-07-20", "2026-07-13"]);
  });
});

describe("daysUntil", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Ausdrücklich in UTC vorgegeben: 16.08. 12:00 UTC ist in Wien der 16.08.
    // um 14:00. Eine Vorgabe in Ortszeit wäre mehrdeutig, seit die Rechnung
    // den Wiener Kalendertag nimmt und nicht den des Servers.
    vi.setSystemTime(new Date("2026-08-16T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 0 for today", () => {
    expect(daysUntil("2026-08-16")).toBe(0);
  });

  it("zählt um 00:30 Wiener Zeit bereits den neuen Tag, obwohl es in UTC noch gestern ist", () => {
    // Der Fall, der die Fristen betraf: 22:30 UTC ist in Wien 00:30 am
    // Folgetag. Ein Kurs an diesem Folgetag ist dann „heute" — und damit
    // nicht mehr stornierbar.
    vi.setSystemTime(new Date("2026-08-16T22:30:00Z"));
    expect(daysUntil("2026-08-17")).toBe(0);
    expect(daysUntil("2026-08-18")).toBe(1);
    vi.setSystemTime(new Date("2026-08-16T12:00:00Z"));
  });

  it("returns 1 for tomorrow", () => {
    expect(daysUntil("2026-08-17")).toBe(1);
  });

  it("returns a negative number for a past date", () => {
    expect(daysUntil("2026-08-15")).toBe(-1);
  });
});

describe("selfCheckinWindow", () => {
  // PROJ-25: course start_time/end_time are entered and displayed as Vienna
  // wall-clock time everywhere in the app, not UTC — the window must
  // interpret them that way (regression guard for a Vienna/UTC offset bug).
  it("interprets start/end as Vienna local time in summer (CEST, UTC+2)", () => {
    const { opensAt, endsAt } = selfCheckinWindow("2026-08-18", "18:00:00", "19:00:00");
    // 18:00 Wien = 16:00 UTC, minus 6 Stunden Vorlauf = 10:00 UTC.
    expect(opensAt.toISOString()).toBe("2026-08-18T10:00:00.000Z");
    expect(endsAt.toISOString()).toBe("2026-08-18T17:00:00.000Z"); // 19:00 Vienna = 17:00 UTC
  });

  it("interprets start/end as Vienna local time in winter (CET, UTC+1)", () => {
    const { opensAt, endsAt } = selfCheckinWindow("2026-01-18", "18:00:00", "19:00:00");
    // 18:00 Wien = 17:00 UTC, minus 6 Stunden Vorlauf = 11:00 UTC.
    expect(opensAt.toISOString()).toBe("2026-01-18T11:00:00.000Z");
    expect(endsAt.toISOString()).toBe("2026-01-18T18:00:00.000Z"); // 19:00 Vienna = 18:00 UTC
  });

  it("öffnet genau den eingestellten Vorlauf vor dem Wiener Beginn", () => {
    // Gegen die Zahl aus der Konstanten geprüft, nicht gegen eine zweite
    // Kopie davon: Sonst müsste man bei jeder Änderung an zwei Stellen denken —
    // und genau das ist bei dieser Frist schon einmal schiefgegangen.
    const { opensAt } = selfCheckinWindow("2026-08-18", "18:00:00", "19:00:00");
    const start = selfCheckinWindow("2026-08-18", "18:00:00", "18:00:00").endsAt;
    expect(start.getTime() - opensAt.getTime()).toBe(SELF_CHECKIN_VORLAUF_MINUTEN * 60 * 1000);
  });
});

describe("Kurszeitraum und Ferien (PROJ-51)", () => {
  // 2026-08-27 ist ein Donnerstag; Wochentagskonvention 0=Montag..6=Sonntag.
  const DONNERSTAG = 3;
  const JETZT = new Date("2026-08-27T06:00:00Z");

  it("liefert keine Termine nach dem Kursende", () => {
    const dates = upcomingOccurrences(DONNERSTAG, {
      count: 4,
      zeitraum: { von: null, bis: "2026-09-10" },
      ferien: [],
      jetzt: JETZT,
    });
    expect(dates).toEqual(["2026-08-27", "2026-09-03", "2026-09-10"]);
  });

  it("liefert nichts, wenn der Kurs bereits ausgelaufen ist", () => {
    // Ohne Abbruchbedingung würde die Suche hier endlos weiterlaufen.
    expect(
      upcomingOccurrences(DONNERSTAG, {
        count: 4,
        zeitraum: { von: null, bis: "2026-08-01" },
        ferien: [],
        jetzt: JETZT,
      })
    ).toEqual([]);
  });

  it("beginnt erst mit dem Kursstart", () => {
    const dates = upcomingOccurrences(DONNERSTAG, {
      count: 2,
      zeitraum: { von: "2026-09-05", bis: null },
      ferien: [],
      jetzt: JETZT,
    });
    expect(dates).toEqual(["2026-09-10", "2026-09-17"]);
  });

  it("lässt Termine in den Ferien aus", () => {
    const dates = upcomingOccurrences(DONNERSTAG, {
      count: 3,
      zeitraum: { von: null, bis: null },
      ferien: [{ von: "2026-09-01", bis: "2026-09-08" }],
      jetzt: JETZT,
    });
    // Der 3.9. fällt in die Ferien und wird übersprungen.
    expect(dates).toEqual(["2026-08-27", "2026-09-10", "2026-09-17"]);
  });

  it("zählt einen Ferientag nicht doppelt, wenn er auch ein Ausfalltag ist", () => {
    const dates = upcomingOccurrences(DONNERSTAG, {
      count: 2,
      pauseDates: ["2026-09-03"],
      zeitraum: { von: null, bis: null },
      ferien: [{ von: "2026-09-01", bis: "2026-09-08" }],
      jetzt: JETZT,
    });
    expect(dates).toEqual(["2026-08-27", "2026-09-10"]);
  });

  it("lässt auch in der Rückschau Ferien und Zeitraum aus", () => {
    // Für eine Stunde, die nie stattfand, kann keine Anwesenheit fehlen.
    const dates = pastOccurrences(DONNERSTAG, {
      count: 3,
      zeitraum: { von: "2026-08-06", bis: null },
      ferien: [{ von: "2026-08-10", bis: "2026-08-16" }],
      before: new Date("2026-08-27T00:00:00"),
    });
    // 20.8. und 6.8. bleiben; der 13.8. liegt in den Ferien.
    expect(dates).toEqual(["2026-08-20", "2026-08-06"]);
  });
});

describe("PROJ-72: occurrencesBetween", () => {
  const OHNE = { zeitraum: { von: null, bis: null }, ferien: [] };

  it("listet alle Termine des Wochentags im Fenster", () => {
    // 2026-10-05 ist ein Montag (Wochentag 0 in der Zählung des Projekts).
    expect(
      occurrencesBetween(0, { von: "2026-10-01", bis: "2026-10-31", ...OHNE })
    ).toEqual(["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"]);
  });

  it("nimmt beide Grenzen mit", () => {
    expect(occurrencesBetween(0, { von: "2026-10-05", bis: "2026-10-12", ...OHNE })).toEqual([
      "2026-10-05",
      "2026-10-12",
    ]);
  });

  it("lässt Pausen und Ferien aus", () => {
    expect(
      occurrencesBetween(0, {
        von: "2026-10-01",
        bis: "2026-10-31",
        pauseDates: ["2026-10-12"],
        zeitraum: { von: null, bis: null },
        ferien: [{ von: "2026-10-19", bis: "2026-10-25" }],
      })
    ).toEqual(["2026-10-05", "2026-10-26"]);
  });

  it("achtet auf den Kurszeitraum", () => {
    expect(
      occurrencesBetween(0, {
        von: "2026-10-01",
        bis: "2026-10-31",
        zeitraum: { von: "2026-10-12", bis: "2026-10-19" },
        ferien: [],
      })
    ).toEqual(["2026-10-12", "2026-10-19"]);
  });

  it("gibt bei verdrehten Grenzen nichts zurück", () => {
    expect(occurrencesBetween(0, { von: "2026-10-31", bis: "2026-10-01", ...OHNE })).toEqual([]);
  });
});

describe("tagDavor", () => {
  it("geht einen Tag zurueck", () => {
    expect(tagDavor("2027-01-11")).toBe("2027-01-10");
  });

  it("geht ueber den Monatsanfang zurueck", () => {
    expect(tagDavor("2027-01-01")).toBe("2026-12-31");
  });

  it("geht ueber den Monatsanfang eines kurzen Monats zurueck", () => {
    expect(tagDavor("2026-03-01")).toBe("2026-02-28");
  });

  it("kennt den Schalttag", () => {
    expect(tagDavor("2028-03-01")).toBe("2028-02-29");
  });

  it("verschiebt sich nicht durch die Zeitzone", () => {
    // Der Tag der Zeitumstellung in Wien: Die Nacht hat 23 Stunden. Rechnet man
    // in Millisekunden, landet man hier auf dem falschen Tag.
    expect(tagDavor("2027-03-29")).toBe("2027-03-28");
    expect(tagDavor("2027-10-31")).toBe("2027-10-30");
  });
});

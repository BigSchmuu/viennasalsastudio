# PROJ-17: Admin-Analytics-Dashboard

## Status: Deployed
**Created:** 2026-08-18
**Last Updated:** 2026-12-10

## Dependencies
- Requires: PROJ-2 (Auth & Kundenprofil) — Admin muss eingeloggt sein
- Requires: PROJ-3 (Admin: Kurse, Levels, Locations & Tanzstile verwalten) — Kurse und maximale Teilnehmerzahl für die Auslastungs-Berechnung
- Requires: PROJ-8 (Kursbuchung) — Buchungsanfragen für die Auslastungs-Berechnung
- Requires: PROJ-9 (Abo-Verwaltung Self-Service) — Abos für Auslastung und Kündigungs-Kennzahl
- Requires: PROJ-10 (Rechnungsarchiv) — Rechnungen als Umsatz-Datenquelle

## User Stories
- Als Admin möchte ich beim Einloggen sofort einen Überblick über Umsatz, Auslastung und Kündigungen sehen, ohne extra navigieren zu müssen.
- Als Admin möchte ich den Umsatz für den laufenden Monat sehen und im Vergleich zu den letzten 12 Monaten einordnen können.
- Als Admin möchte ich sehen, welche Kurse gut ausgelastet sind und welche noch freie Plätze haben, um gezielt zu werben oder Kurse anzupassen.
- Als Admin möchte ich sehen, wie viele Kunden in einem Zeitraum endgültig gekündigt haben, um Trends frühzeitig zu erkennen.
- Als Admin möchte ich einen eigenen Zeitraum wählen können, um Kennzahlen für einen bestimmten Abschnitt zu prüfen (z.B. Monatsvergleich, Quartalsauswertung).

## Out of Scope
- **CSV-Export der Kennzahlen** — der bestehende Rechnungsarchiv-Export (PROJ-10) deckt den Rohdaten-Bedarf bereits ab; dieses Dashboard dient dem schnellen visuellen Überblick.
- **Auslastung für vergangene Zeiträume** — Auslastung zeigt immer den aktuellen Stand, unabhängig vom gewählten Zeitraum. Weder Kursbuchungen noch Abo-Pausierungen/-Reaktivierungen haben einen gespeicherten Verlauf, eine rückwirkende Berechnung wäre nicht verlässlich (siehe Decision Log).
- **Churn als Prozentsatz/Rate** — nur die absolute Anzahl endgültiger Kündigungen wird gezeigt.
- **Pausierungen als Churn** — werden als eigene, getrennte Kennzahl ausgewiesen, zählen nicht zur Kündigungs-Zahl.
- **Kurse ohne maximale Teilnehmerzahl** in der Auslastungs-Berechnung — eine Prozentangabe wäre bei unbegrenzter Kapazität nicht aussagekräftig.
- **Admin-Benachrichtigungen bei Kennzahl-Schwellenwerten** (z.B. Alert bei Umsatzeinbruch) — kein Alerting-System in diesem Feature, nur die reine Anzeige.
- **Weitere Aufschlüsselungen** (Umsatz nach Tanzstil, nach Lehrer, nach Standort etc.) — nur die drei in der PRD genannten Kernkennzahlen (Umsatz, Auslastung, Churn).
- **Rücklastschriften als eigene Kennzahl** — fließen nur indirekt ein, indem sie vom Umsatz abgezogen werden (siehe Decision Log).

## Acceptance Criteria

**Format:** Angenommen [Vorbedingung] / Wenn [Aktion] / Dann [Ergebnis]

> **Nachtrag vom 2026-12-10 — die erste Kachel heißt nicht mehr „Umsatz“.**
> PROJ-110 (Finanzüberblick, ausgeliefert am 2026-12-09) hat sie in
> **„Einnahmen im Zeitraum“** umbenannt und ihr eine Unterzeile
> „Lastschrift … · Barzahlung …“ gegeben; der Graph heißt jetzt
> **„Einnahmen-Verlauf“**. Das ist nicht nur ein Wort: Gezählt wird seither der
> **Geldeingang** aus `finanz_zahlungsstrom_intern` (Lastschrift, Barzahlung,
> Rückbuchungen) und nicht mehr die Summe der Rechnungen. Die Bedingungen
> unten stehen im Wortlaut von 2026-08-18; wo sie „Umsatz“ sagen, gilt die
> Festlegung aus PROJ-110. Aufgefallen im Volllauf am 2026-12-10, in dem acht
> Prüfungen aus PROJ-17 und PROJ-32 am alten Wortlaut scheiterten.

- [ ] Angenommen ein Admin loggt sich ein, wenn der Login erfolgreich ist, dann landet er direkt auf dem Analytics-Dashboard (statt wie bisher auf „Standorte")
- [ ] Angenommen das Dashboard wird geöffnet, dann zeigt eine Kennzahl-Kachel ~~den Umsatz des laufenden Monats (Summe der Rechnungen ohne zurückgebuchte)~~ **die Einnahmen des laufenden Monats (Geldeingang, seit PROJ-110)**
- [ ] Angenommen das Dashboard wird geöffnet, dann zeigt ein Trend-Chart den ~~Umsatz-Verlauf~~ **Einnahmen-Verlauf** der letzten 12 Monate
- [ ] Angenommen das Dashboard wird geöffnet, dann zeigt eine Kennzahl-Kachel die aktuelle Gesamt-Auslastung (belegte Plätze ÷ Gesamtkapazität, jetzt gerade) über alle Kurse mit gesetzter maximaler Teilnehmerzahl
- [ ] Angenommen das Dashboard wird geöffnet, dann zeigt eine Liste alle Kurse mit gesetzter maximaler Teilnehmerzahl, sortiert nach aktueller Auslastung absteigend
- [ ] Angenommen ein Admin wählt einen eigenen Zeitraum, dann bleiben die Auslastungs-Kachel und die Auslastungs-Liste unverändert (zeigen weiterhin den aktuellen Stand, nicht den gewählten Zeitraum)
- [ ] Angenommen das Dashboard wird geöffnet, dann zeigt eine Kennzahl-Kachel die Anzahl endgültig gekündigter Abos im laufenden Monat, getrennt von einer Kennzahl für pausierte Abos
- [ ] Angenommen das Dashboard wird geöffnet, dann zeigt ein Trend-Chart die Anzahl der Kündigungen pro Monat der letzten 12 Monate
- [ ] Angenommen ein Admin wählt einen eigenen Zeitraum (Start- und Enddatum), wenn der Zeitraum bestätigt wird, dann aktualisieren sich sowohl die Kennzahl-Kacheln (~~Umsatz~~ **Einnahmen**, Kündigungen) als auch beide Trend-Charts für diesen Zeitraum
- [ ] Angenommen ein Admin wählt ein Enddatum vor dem Startdatum, wenn er den Zeitraum bestätigt, dann erscheint eine Validierungsfehlermeldung und der vorherige Zeitraum bleibt aktiv
- [ ] Angenommen für den gewählten Zeitraum liegen keine Rechnungen oder Kündigungen vor, dann zeigen die Kennzahl-Kacheln „€0" bzw. „0" und die Trend-Charts einen Hinweistext statt einer leeren Grafik
- [ ] Angenommen ein Kunde ohne Admin-Rolle versucht, die Dashboard-Route direkt aufzurufen, dann wird der Zugriff verweigert (bestehendes `requireAdmin`-Muster)

## Edge Cases
- Neues Studio ganz ohne Daten (keine Rechnungen, keine Abos) → alle Kacheln zeigen 0/€0, Charts zeigen den Hinweistext „Noch keine Daten für diesen Zeitraum" statt eines Fehlers
- Eine Rechnung wird nach dem Laden des Dashboards nachträglich als „Rückgebucht" markiert → die Umsatz-Zahl aktualisiert sich erst beim nächsten Laden der Seite, kein Live-Update nötig
- Ein Kurs wird gelöscht, während er zuvor in der Auslastungs-Liste stand → beim nächsten Laden verschwindet er einfach aus der Liste, kein Fehlerzustand
- Ein Abo wird pausiert und im selben Zeitraum wieder reaktiviert → zählt zu keinem Zeitpunkt als Kündigung, nur tatsächliche „gekündigt"-Übergänge zählen als Churn
- Sehr langer eigener Zeitraum gewählt (z.B. mehrere Jahre) → Trend-Charts zeigen weiterhin nachvollziehbare Zeiteinheiten (genaue Granularität wird in `/architecture` festgelegt)
- Ein Kurs hat sowohl aktive Abos als auch offene reguläre Buchungsanfragen für denselben Zeitraum → beide zählen zur Auslastung, wie bereits bei der automatischen Wartelisten-Nachrückung (PROJ-12) gehandhabt

## Technical Requirements (optional)
- Security: Nur die Admin-Rolle hat Zugriff auf das Dashboard (bestehendes `requireAdmin`-Muster wie bei allen anderen `/admin`-Routen)

## Open Questions
- [x] Zeiteinheiten-Granularität der Trend-Charts — gelöst in `/architecture`: Gruppierung nach Monat ab 2 Monaten Zeitraum, sonst nach Tag (siehe Technical Decisions)

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Dashboard wird die neue Standard-Startseite für Admins (statt Weiterleitung zu „Standorte") | Admin soll sofortigen Geschäfts-Überblick beim Login bekommen, statt erst navigieren zu müssen | 2026-08-18 |
| Umsatz schließt zurückgebuchte Rechnungen (Rücklastschrift) aus | Zeigt den tatsächlichen Geldeingang statt nur den fakturierten Betrag | 2026-08-18 |
| Die Kachel heißt „Einnahmen im Zeitraum“ und zählt Geldeingang, nicht Rechnungen | Konsequenz aus PROJ-110: Der Finanzüberblick rechnet den Zahlungsstrom, und zwei verschiedene Wahrheiten zum Geld auf zwei Seiten wären schlimmer als eine geänderte Überschrift. Die Absicht von 2026-08-18 war schon damals der tatsächliche Geldeingang — PROJ-110 macht sie exakt. Hier nachgetragen, nachdem der Volllauf am 2026-12-10 den alten Wortlaut aufgedeckt hat | 2026-12-10 |
| Auslastung zeigt immer den aktuellen Stand, unabhängig vom gewählten Zeitraum (revidiert gegenüber der ursprünglichen Interview-Entscheidung) | Bei der Umsetzung festgestellt: Abo-Pausierungen und -Reaktivierungen haben ebenso wenig einen gespeicherten Verlauf wie Kursbuchungen — nicht nur Kursbuchungen wie ursprünglich angenommen. Eine „genaue" Abo-Rekonstruktion war ein Irrtum; eine belastbare Rückrechnung ist mit den aktuellen Daten für keine der beiden Quellen möglich. Eine irreführende Schätzung wurde einer ehrlichen, immer-aktuellen Kennzahl vorgezogen | 2026-08-18 |
| Kurse ohne gesetzte maximale Teilnehmerzahl werden aus der Auslastungs-Berechnung ausgeschlossen | Eine Prozentangabe wäre bei unbegrenzter Kapazität nicht aussagekräftig | 2026-08-18 |
| Churn = nur absolute Anzahl endgültiger Kündigungen; Pausierungen werden als eigene, getrennte Kennzahl ausgewiesen | Ein pausierter Kunde ist kein endgültiger Verlust und kann jederzeit zurückkehren — eine vermischte Kennzahl wäre irreführend | 2026-08-18 |
| Absolute Anzahl statt Kündigungsrate (%) für Churn | Explizite Nutzerentscheidung — einfacher zu verstehen als eine Rate | 2026-08-18 |
| 12-Monats-Trend-Charts für Umsatz UND Kündigungen, nicht nur Umsatz | Explizite Nutzerentscheidung — Kündigungs-Muster über Zeit (z.B. saisonale Häufungen) sind ebenfalls aussagekräftig | 2026-08-18 |
| Ein individuell gewählter Zeitraum beeinflusst sowohl die Kennzahl-Kacheln als auch beide Trend-Charts | Explizite Nutzerentscheidung für konsistentes Verhalten der gesamten Ansicht | 2026-08-18 |
| Kein CSV-Export in diesem Feature | Bestehender Rechnungsarchiv-Export (PROJ-10) deckt den Rohdaten-Bedarf bereits ab; Zweck dieses Dashboards ist der schnelle visuelle Überblick | 2026-08-18 |

### Technical Decisions
<!-- Added by /architecture -->
| Decision | Rationale | Date |
|----------|-----------|------|
| Fast kein neues Backend nötig — eine Ausnahme: neue Spalte `cancelled_at` auf Abos | Der Admin hat über die bestehenden Berechtigungen (RLS-Regel „eigene Zeile ODER Admin") bereits vollen Lesezugriff auf Rechnungen, Abos, Kursbuchungen und Kurse. Bei der Umsetzung festgestellt: die bestehende „Jetzt übernehmen"-Aktion (PROJ-9) LÖSCHT das geplante Wirksamkeitsdatum einer Kündigung, sobald sie angewendet wird — dadurch geht das einzige Datum verloren, das für die Kündigungs-Kennzahl gebraucht wird. Kleinstmögliche Korrektur: eine neue Spalte `cancelled_at`, die dieses Datum dauerhaft festhält, plus eine einzeilige Anpassung der bestehenden Aktion. Alles andere (Summenbildung, Gruppierung) bleibt reine Leseabfrage direkt in der Seite | 2026-08-18 |
| Aktuelle Auslastung nutzt die bestehende Funktion aus PROJ-12 (`get_course_occupancy`), die bereits „aktive Abos + offene Buchungen pro Kurs" liefert | Vermeidet doppelte Logik — dieselbe Berechnung, die schon für die öffentliche „Ausgebucht"-Anzeige verwendet wird | 2026-08-18 |
| Zeitraum wird über URL-Parameter gesteuert (z.B. `?von=...&bis=...`), Standard = laufender Monat | Macht die Ansicht direkt teil-/verlinkbar (z.B. „schau dir den Juli-Wert an") und folgt dem bestehenden Server-Component-Muster des Projekts statt komplexem Client-State | 2026-08-18 |
| Diagramm-Bibliothek: shadcn/ui-Charts (auf Basis von Recharts) | Fügt sich nahtlos in das bestehende shadcn/ui-Design-System ein, keine neue UI-Sprache oder komplett neue Bibliothek nötig | 2026-08-18 |
| Trend-Charts gruppieren nach Monat, sofern der gewählte Zeitraum mindestens 2 Monate umfasst; bei kürzeren, individuell gewählten Zeiträumen wird nach Tag gruppiert | Löst die offene Frage aus dem Spec-Interview: bei einem 2-Wochen-Zeitraum wäre eine Monats-Gruppierung sinnlos (nur 1 Datenpunkt), bei einem Mehrjahres-Zeitraum wäre eine Tages-Gruppierung unlesbar | 2026-08-18 |
| Kündigungs-Datum für die Churn-Zählung ist das geplante Wirksamkeitsdatum der Kündigung (jetzt dauerhaft in `cancelled_at` gesichert), nicht der Zeitpunkt, an dem der Status-Wechsel technisch gespeichert wurde | Der Status eines Abos wechselt laut PROJ-9 erst, wenn ein Admin die fällige Änderung aktiv „übernimmt" (Button „Jetzt übernehmen") — das kann zeitlich vom eigentlichen Kündigungsdatum abweichen. Das ursprünglich geplante Wirksamkeitsdatum spiegelt den tatsächlichen Entscheidungszeitpunkt des Kunden wider und ist daher die aussagekräftigere Grundlage für die Kennzahl | 2026-08-18 |
| Kündigungen, die vor Einführung von `cancelled_at` bereits angewendet wurden, bleiben ohne Datum und fließen in keinen Zeitraum ein | Das ursprüngliche Wirksamkeitsdatum wurde von der bestehenden Aktion bereits gelöscht, bevor diese Spalte existierte — nicht rückwirkend rekonstruierbar. Zum jetzigen frühen Zeitpunkt der App (nur vereinzelte Test-Kündigungen) ist die Auswirkung minimal | 2026-08-18 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)

### A) Component Structure (Visual Tree)

```
/admin (neue Standard-Startseite, ersetzt bisherigen Redirect zu „Standorte")
+-- Zeitraum-Filter (oben, quer über die volle Breite)
|   +-- Schnellauswahl "Laufender Monat" (aktiv als Standard)
|   +-- Eigener Zeitraum (Start-/Enddatum-Auswahl)
+-- Kennzahl-Kacheln (3 nebeneinander)
|   +-- Umsatz-Kachel — Betrag für den gewählten Zeitraum
|   +-- Auslastungs-Kachel — Gesamt-Prozentsatz über alle Kurse mit Teilnehmerlimit
|   +-- Kündigungs-Kachel — Anzahl endgültig gekündigt + separat Anzahl pausiert
+-- Umsatz-Trend-Chart (Balken/Linie, Zeitraum-abhängige Gruppierung)
+-- Kündigungs-Trend-Chart (Balken/Linie, Zeitraum-abhängige Gruppierung)
+-- Auslastungs-Liste (immer aktueller Stand, unabhängig vom Zeitraum-Filter)
    +-- Tabelle: Kursname | belegte Plätze / Kapazität | Prozentsatz-Balken
    +-- Sortiert nach Auslastung absteigend

Admin-Navigation
+-- NEU: Nav-Link "Dashboard" als erster Eintrag, führt zu /admin
```

### B) Data Model (plain language)

Fast keine neuen Tabellen — eine neue Spalte. Das Dashboard liest überwiegend aus bereits bestehenden Daten:
- **Rechnungen** (für Umsatz) — Betrag, Datum, Rücklastschrift-Status
- **Abos** (für aktuelle Auslastung + Kündigung) — aktueller Status; NEU: `cancelled_at` (Datum, an dem eine Kündigung wirksam wurde) auf der bestehenden Abo-Tabelle
- **Kursbuchungen** (für aktuelle Auslastung) — aktueller Status, Kurs-Zuordnung
- **Kurse** (für Auslastung) — maximale Teilnehmerzahl

Alles wird zur Anzeigezeit direkt aus der Datenbank gelesen und in der Seite selbst summiert/gruppiert — nichts wird zwischengespeichert oder vorab berechnet.

### C) Tech Decisions (justified for PM)

- **Fast kein neues Backend nötig**: Der Admin darf schon heute alle relevanten Daten lesen (wie im Rechnungsarchiv) — das Dashboard ist im Kern „bestehende Daten neu zusammenstellen und visualisieren". Einzige Ausnahme: eine neue Spalte, die das Kündigungsdatum dauerhaft festhält (siehe Decision Log) — ohne sie gäbe es für die Kündigungs-Kennzahl gar kein Datum zum Auswerten.
- **Bestehende Auslastungs-Berechnung wiederverwendet**: Für den aktuellen Stand nutzt das Dashboard dieselbe Logik, die schon die öffentliche Kursseite für „Ausgebucht" verwendet — konsistent und ohne doppelten Code. Auslastung zeigt bewusst immer „jetzt gerade", nicht rückwirkend (siehe Decision Log).
- **Zeitraum in der URL**: Der gewählte Zeitraum steckt in der Web-Adresse, nicht nur im Browser-Speicher — ein Admin kann sich z.B. den Link für „Auswertung Juli" merken oder teilen.
- **shadcn/ui-Charts**: Passt sich automatisch an das bestehende Marken-Design (Salsa-Rot/Mango-Gold) an, statt eine visuell abweichende Diagramm-Bibliothek einzuführen.

### D) Dependencies (packages to install)
- `recharts` — Grundlage der shadcn/ui-Chart-Komponente, für die beiden Trend-Charts

## Implementation Notes

**Wichtige Korrektur während der Umsetzung:** Beim Implementieren stellte sich heraus, dass die in `/architecture` angenommene „genaue historische Rekonstruktion" für Abos nicht zutraf — die bestehende „Jetzt übernehmen"-Aktion (PROJ-9) löschte das Wirksamkeitsdatum einer Kündigung beim Anwenden vollständig, und Pausierungen/Reaktivierungen hatten ohnehin nie einen Verlauf. Zusammen mit dem Nutzer wurde entschieden: Auslastung zeigt jetzt durchgängig den aktuellen Stand (nicht mehr zeitraum-abhängig), und eine neue Spalte `subscriptions.cancelled_at` sichert ab sofort das Kündigungsdatum dauerhaft für die Churn-Kennzahl. Der Spec- und Architektur-Text wurde entsprechend aktualisiert (siehe Decision Log).

**Gebaut:**
- Migration `proj17_subscriptions_cancelled_at`: neue Spalte `subscriptions.cancelled_at` (date, nullable)
- `src/lib/actions/admin/subscriptions.ts` (`applyPendingChange`, bestehende PROJ-9-Aktion): setzt jetzt `cancelled_at` auf das ursprünglich geplante Wirksamkeitsdatum, wenn eine Kündigung angewendet wird — einzige Änderung an bestehendem Code
- `src/lib/analytics/period.ts` — reine Datums-/Bucket-Logik (Standard-Zeitraum, Zeitraum aus URL-Params validieren, Trend-Granularität, Monats-/Tages-Buckets), 13 Unit-Tests
- `src/components/admin/analytics/period-filter.tsx` — Von/Bis-Datumsfelder + „Anwenden"/„Laufender Monat", clientseitige Validierung (Enddatum vor Startdatum)
- `src/components/admin/analytics/metric-tile.tsx`, `trend-chart.tsx` (wiederverwendet für Umsatz UND Kündigungen), `occupancy-list.tsx`
- `src/app/admin/page.tsx` — komplett neu als Dashboard statt Redirect zu „Standorte"; eine Datenbank-Abfrage pro Quelle für das gesamte Trend-Fenster, Kachel-Summen und Bucket-Summen werden aus denselben Daten in der Seite berechnet (keine N+1-Abfragen)
- `src/components/admin/admin-nav.tsx` — neuer „Dashboard"-Link als erster Eintrag, aktiv-Erkennung auf Exact-Match für `/admin` korrigiert (sonst wäre er auf jeder Unterseite fälschlich aktiv gewesen)
- Aktuelle Auslastung nutzt weiterhin `get_course_occupancy` (PROJ-12), kein neuer Code dafür nötig
- shadcn/ui `chart`-Komponente installiert (Recharts); `calendar` testweise installiert, dann wieder entfernt (samt `react-day-picker`/`date-fns`) zugunsten einfacher `<input type="date">`-Felder — einfacher umzusetzen und macht die Validierungs-Regel (AC „Enddatum vor Startdatum") trivial

**Live verifiziert:**
- Admin-Login landet direkt auf `/admin` mit dem Dashboard (kein Redirect mehr zu „Standorte")
- Echte Rechnungsdaten (26 Stück, alle mit Datum in der Zukunft aus früheren Test-Fixtures) korrekt aggregiert und im Trend-Chart dargestellt, sobald ein Zeitraum gewählt wird, der sie einschließt
- Laufender Monat ohne Daten zeigt „€ 0,00" bzw. „Noch keine Daten für diesen Zeitraum" statt Fehler oder leerer Grafik
- Voller Kündigungs-Pfad über die echte Admin-UI: Abo mit fälliger Kündigung angelegt → „Jetzt übernehmen" geklickt → `cancelled_at` korrekt gesetzt → Dashboard zeigt die Kündigung sowohl in der Kachel als auch im Trend-Chart für den richtigen Monat
- Validierung „Enddatum vor Startdatum" verhindert Navigation und zeigt die Fehlermeldung, vorheriger Zeitraum bleibt sichtbar
- Auslastungs-Liste bleibt bei Zeitraum-Wechsel unverändert (aktueller Stand), wie in der korrigierten Spec festgelegt
- `npm run build`, `npm run lint`, `npm test` (148/148, inkl. 13 neuer Tests) alle sauber

## QA Test Results

**Tested:** 2026-08-18
**App URL:** http://localhost:3000 (live gegen die Produktions-Supabase-DB, kein Staging vorhanden)
**Tester:** QA Engineer (AI)

### Acceptance Criteria Status

#### AC1: Admin-Login landet direkt auf dem Dashboard
- [x] BUG-1 behoben: `signIn` gibt jetzt die Rolle zurück, `LoginForm` leitet Admins ohne expliziten `redirectTo` direkt auf `/admin` weiter

#### AC2: Umsatz-Kachel (laufender Monat, ohne Rücklastschriften)
- [x] Live verifiziert: €0,00 bei leerem Zeitraum, korrekte Summe (€955,00) bei einem Zeitraum mit echten Rechnungen; E2E-Test bestätigt

#### AC3: Umsatz-Trend-Chart (12 Monate)
- [x] E2E-Test + Unit-Tests (`trailing12MonthsPeriod`, `buildBuckets`) bestätigen Fenster und Bucket-Bildung; live mit echten Rechnungsdaten verifiziert, dass Balken korrekt erscheinen

#### AC4: Auslastungs-Kachel (aktueller Stand)
- [x] Live verifiziert (2/2 Plätze, 100%), E2E-Test bestätigt Sichtbarkeit

#### AC5: Auslastungs-Liste (nur Kurse mit Teilnehmerlimit, sortiert)
- [x] Live + E2E-Test bestätigt: nur die beiden Kurse mit gesetztem Limit erscheinen; ein Kurs ohne Limit („Salsa Beginner 1") erscheint nachweislich nicht in der Liste

#### AC6: Auslastung unverändert bei Zeitraum-Wechsel
- [x] Live + E2E-Test bestätigt: identischer Wert vor und nach Anwenden eines eigenen Zeitraums

#### AC7: Kündigungs-Kachel (Anzahl + getrennt pausiert)
- [x] Live verifiziert: 0 gekündigt / 2 pausiert im Ausgangszustand, korrekt auf 1 gestiegen nach einer über die echte Admin-UI angewendeten Kündigung

#### AC8: Kündigungs-Trend-Chart (12 Monate)
- [x] Live verifiziert: Balken erscheint korrekt im richtigen Monat, nachdem eine Kündigung über „Jetzt übernehmen" angewendet wurde

#### AC9: Eigener Zeitraum aktualisiert Kacheln UND beide Trend-Charts
- [x] Live + E2E-Test bestätigt für beide Seiten getrennt: Umsatz-Kachel+Chart UND Kündigungs-Kachel+Chart aktualisieren sich korrekt bei Navigation zu einem eigenen Zeitraum; Granularität wechselt dabei korrekt auf Tage (< 60 Tage Spanne)

#### AC10: Enddatum vor Startdatum → Validierungsfehler
- [x] Live + E2E-Test bestätigt: Fehlermeldung erscheint, keine Navigation, vorheriger Zeitraum bleibt sichtbar

#### AC11: Leerer Zeitraum → Nullwerte statt Fehler
- [x] Live + E2E-Test bestätigt: „€ 0,00", „0", Hinweistext statt leerer Grafik

#### AC12: Zugriffsschutz für Nicht-Admins
- [x] Live + E2E-Test bestätigt: Kunde wird von `/admin` weg auf „/" umgeleitet (bestehendes `requireAdmin`-Verhalten, redirect statt 403 — konsistent mit alle anderen Admin-Routen)

### Edge Cases Status

#### EC1: Neues Studio ganz ohne Daten
- [x] Live verifiziert (leerer Zeitraum in der Vergangenheit gewählt): Kacheln 0/€0, beide Charts zeigen Hinweistext

#### EC2: Rechnung wird nachträglich als Rückgebucht markiert
- [x] Kein Live-Update erforderlich laut Spec — durch serverseitiges Rendering ohnehin gegeben (kein Cache, jeder Seitenaufruf liest frisch)

#### EC3: Kurs wird gelöscht, während er in der Liste stand
- [x] Code-Review: Liste wird bei jedem Aufruf frisch aus der DB gebaut, ein gelöschter Kurs kann nicht mehr auftauchen — kein Fehlerzustand möglich

#### EC4: Abo wird pausiert und im selben Zeitraum reaktiviert
- [x] Code-Review + Datenmodell: nur `cancelled_at` wird für Churn ausgewertet, Pause/Reaktivierung setzt dieses Feld nie — kann nicht als Kündigung gezählt werden

#### EC5: Sehr langer eigener Zeitraum
- [x] Code-Review + Unit-Tests: `trendGranularity` schaltet ab 60 Tagen auf Monats-Buckets um, unabhängig von der Zeitraum-Länge (auch bei mehreren Jahren) — bleibt lesbar

#### EC6: Aktive Abos UND offene Buchungsanfragen für denselben Kurs
- [x] Nicht erneut getestet — nutzt unverändert `get_course_occupancy` aus PROJ-12, dort bereits abgedeckt

### Security Audit Results
- [x] Authentication/Authorization: `requireAdmin` im Layout schützt `/admin` und damit auch das Dashboard zuverlässig; live mit Kunden-Login bestätigt (Redirect weg von `/admin`)
- [x] Input-Validierung: `resolvePeriod` validiert `from`/`to` serverseitig strikt (Regex + Datums-Parse + `from <= to`); live mit `<script>`-Payload, SQL-artigem String, ungültigem Datum und Datums-Überlauf (`9999-99-99`) getestet — alle fallen sauber auf den Standard-Zeitraum zurück, kein Crash, keine Ausführung, kein Konsolen-Fehler
- [x] XSS: Kursnamen werden über reguläres JSX gerendert (kein `dangerouslySetInnerHTML`), React escaped automatisch
- [x] Keine sensiblen Daten in den Datenbank-Abfragen des Dashboards (nur Beträge, Daten, Status — keine Kundennamen oder IBANs abgefragt)
- [x] Keine neue Rate-Limiting-Lücke — konsistent mit dem Rest des Projekts (kein Rate-Limiting irgendwo vorhanden, keine Regression)

### Bugs Found

#### BUG-1: Regulärer Admin-Login landet auf „Mein Profil" statt auf dem Dashboard
- **Severity:** Medium
- **Steps to Reproduce:**
  1. Als Admin über die normale Login-Seite (`/login`, z.B. über den Nav-Link „Login", ohne vorherigen Redirect-Versuch auf eine geschützte Admin-Seite) einloggen
  2. Erwartet laut AC1: direkte Landung auf `/admin` (dem neuen Dashboard)
  3. Tatsächlich: `LoginForm` (`src/components/auth/login-form.tsx`) leitet nach jedem erfolgreichen Login unconditional auf `redirectTo || "/profil"` weiter — die Komponente kennt die Rolle des eingeloggten Nutzers nicht und behandelt Admins genauso wie Kunden
  4. Admin landet auf `/profil`, muss zusätzlich auf den Nav-Link „Admin" klicken, um das Dashboard zu sehen (ein Klick, aber nicht „direkt")
- **Priority:** Fix before deployment (widerspricht direkt der im Decision Log festgehaltenen Absicht „ohne erst navigieren zu müssen")

#### BUG-2: Admin-Navigation läuft bei 375px (Mobile) horizontal über den Bildschirmrand hinaus
- **Severity:** Medium
- **Steps to Reproduce:**
  1. Als Admin auf einem 375px-Viewport (Mobile) auf einer beliebigen `/admin/*`-Seite einloggen, inkl. dem neuen Dashboard
  2. Erwartet: Navigation bricht um oder scrollt innerhalb ihres eigenen Containers horizontal, Rest der Seite bleibt scrollfrei
  3. Tatsächlich: `AdminNav` (`src/components/admin/admin-nav.tsx`) hat weder `flex-wrap` noch einen eigenen `overflow-x-auto`-Container — bei jetzt 10 Einträgen (durch PROJ-17 kam „Dashboard" als zusätzlicher Link hinzu) überläuft die gesamte Seite horizontal (`body.scrollWidth: 1027px` bei 375px Viewport)
  4. Dashboard-Inhalte selbst (Kacheln, Charts, Tabelle) sind korrekt auf die Spaltenbreite beschränkt — der Überlauf kommt ausschließlich von der Nav-Leiste
- **Hinweis:** War vermutlich schon vorher mit 9 Links grenzwertig/vorhanden — PROJ-17s zusätzlicher Link hat es sichtbar gemacht bzw. verschärft. Betrifft die gemeinsame `AdminNav`-Komponente, nicht nur PROJ-17-Code
- **Priority:** Fix before deployment (einfache Korrektur: `overflow-x-auto` auf den Nav-Container)

### Fix Verification (2026-08-18, nach Nutzeranfrage „both")

Beide Bugs wurden behoben:

- **BUG-1 (Medium):** `signIn` (`src/lib/actions/auth.ts`) liest jetzt nach erfolgreichem Login die Rolle aus `profiles` und gibt sie zurück; `LoginForm` leitet bei fehlendem `redirectTo` jetzt rollenabhängig weiter (`/admin` für Admins, weiterhin `/profil` für alle anderen). Live verifiziert: regulärer Admin-Login landet direkt auf `/admin`; regulärer Kunden-Login landet weiterhin auf `/profil`; der bestehende `?redirect=`-Vorrang (z.B. von einer geschützten Seite kommend) bleibt unverändert erhalten — bestätigt durch den vollständigen PROJ-2-Regressionslauf (alle 9 Tests weiterhin grün, inkl. des Tests für „nach Login zurückgeleitet"). **outcome: fixed**
- **BUG-2 (Medium):** `AdminNav` (`src/components/admin/admin-nav.tsx`) hat jetzt `overflow-x-auto` auf dem Nav-Container sowie `shrink-0 whitespace-nowrap` auf den einzelnen Links. Live bei 375px verifiziert: `body.scrollWidth` jetzt exakt 375px (vorher 1027px) — die Navigation scrollt innerhalb ihres eigenen Rahmens, der Rest der Seite hat keinen horizontalen Überlauf mehr. **outcome: fixed**

**Regressionsprüfung nach den Fixes:** `npm run build`, `npm run lint`, `npm test` (148/148) sauber. `tests/PROJ-17-*.spec.ts` erneut vollständig grün (8/8). Zusätzlich `tests/PROJ-2-auth-kundenprofil.spec.ts` (Login/Auth-Kernfunktionalität, durch die BUG-1-Korrektur mitbetroffener Code) vollständig grün (9/9) — keine Regression im Login-Flow für Kunden oder beim bestehenden Redirect-Vorrang.

### Summary
- **Acceptance Criteria:** 12/12 bestanden
- **Bugs Found:** 2 total (0 critical, 0 high, 2 medium, 0 low) — **beide behoben**
- **Security:** Pass — keine Schwachstellen gefunden (Zugriffsschutz, Input-Validierung, XSS alle bestätigt robust)
- **Production Ready:** YES
- **Recommendation:** Deploy

## Deployment

**Production URL:** https://viennasalsastudio.vercel.app
**Deployed:** 2026-08-18
**Tag:** `v1.0.0-PROJ-17`

**Pre-Deployment Checks:**
- [x] `npm run build` erfolgreich
- [x] `npm run lint` sauber
- [x] QA freigegeben (Status: Approved, beide Bugs behoben)
- [x] Keine Critical/High-Bugs offen
- [x] Keine neuen Umgebungsvariablen — `.env.local.example` unverändert (Feature nutzt ausschließlich bestehenden Admin-Datenzugriff)
- [x] Keine Secrets committed
- [x] Migration bereits angewendet (`proj17_subscriptions_cancelled_at`)
- [x] Code committed und gepusht (`main`, 5 Commits)

**Post-Deployment-Verifikation (live gegen Produktion):**
- [x] Produktions-URL lädt korrekt (Startseite 200, `/admin` ohne Login korrekt 307-Redirect)
- [x] Admin-Login landet live direkt auf `/admin` mit dem vollständig gerenderten Dashboard (BUG-1-Fix in Produktion bestätigt)
- [x] Mobile Nav-Overflow-Fix in Produktion bestätigt: `body.scrollWidth` bei 375px exakt 375px (BUG-2-Fix in Produktion bestätigt)
- [x] Echte Kündigungs-Daten (permanente E2E17-Fixture) korrekt in Kachel und Trend-Chart sichtbar
- [x] Keine Browser-Konsolen- oder Seitenfehler beim Live-Test

**Bekannter, akzeptierter Zustand:** Keine neuen Produktions-Voraussetzungen — dieses Feature liest ausschließlich bereits vorhandene Daten und führt keine neuen externen Integrationen ein.

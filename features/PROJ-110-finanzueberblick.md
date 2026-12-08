# PROJ-110: Finanzüberblick — Einnahmen und Ausgaben gegenüberstellen

## Status: Planned
**Created:** 2026-12-08
**Last Updated:** 2026-12-08

## Dependencies
- Requires + **ändert**: PROJ-17 (Admin-Analytics) — Zeitraumfilter, Kacheln und Verlaufsgraph werden wiederverwendet; Umsatz-Kachel und Verlauf rechnen danach mit allen Einnahmen (`src/lib/analytics/period.ts`, `metric-tile.tsx`, `trend-chart.tsx`, `period-filter.tsx`)
- Requires: PROJ-7 + PROJ-61 (SEPA-Einzug, Bankupload bestätigen) — `invoices` entsteht erst beim bestätigten Einzug und ist damit die Lastschrift-Einnahme
- Requires: PROJ-37 (Offene Posten) — `invoices.bounced_at` ist der Abzug bei einer Rücklastschrift
- Requires: PROJ-84 / PROJ-98 / PROJ-109 (Barzahlungen) — `cash_payments.paid_on` ist die Bar-Einnahme
- Requires: PROJ-108 (Showgruppe) — `show_group_payments` bekommt für diesen Bereich einen Betrag
- Requires: PROJ-51 (Kurszeiträume, Ferien) — `occurrencesBetween` in `src/lib/scheduling/dates.ts` liefert die Termine, die wirklich stattfanden
- Requires: PROJ-50 + PROJ-93 (Flatrate, Stil-Pass) — `course_memberships` ist die Grundlage der Verteilung
- Requires: PROJ-44 (Empfehlungsprogramm) — `customer_credits` mindert die Einnahme beim Einlösen
- Requires: PROJ-56 (Ticketarten) — Ticket-Einnahmen hängen über `sepa_collection_items.event_ticket_id` an der Rechnung

## User Stories
- Als Betreiber will ich für einen Zeitraum Einnahmen und Ausgaben nebeneinander sehen, damit ich weiß, ob der Monat sich getragen hat.
- Als Betreiber will ich je Kurs sehen, was er einbringt und was er kostet, damit ich entscheiden kann, welchen Kurs ich behalte und welchen nicht.
- Als Betreiber will ich Miete und Honorar einmal am Kurs hinterlegen, damit die Kosten sich mit den Terminen von selbst mitrechnen, statt jeden Monat getippt zu werden.
- Als Betreiber will ich laufende Kosten wie Büromiete oder Versicherung einmal als Regel anlegen, damit kein Monat vergessen wird.
- Als Betreiber will ich die Ausgaben nach Kategorien aufgeschlüsselt sehen, damit ich erkenne, wohin das Geld geht.

## Out of Scope
- **Umsatzsteuer und Vorsteuer.** Der Bereich rechnet brutto — so, wie das Geld geflossen ist. Die Steuerrechnung macht der Betreiber selbst (seine Entscheidung im Spec-Interview). Es gibt deshalb auch keine USt-Zeile und kein Steuersatzfeld an der Ausgabe.
- **Export des Überblicks** (CSV/PDF für den Steuerberater) — PROJ-36 exportiert die Rechnungen schon mit Summen. Ob dieser Bereich einen eigenen Export braucht, entscheidet sich nach dem ersten Gebrauch (Open Question).
- **Belegdateien an einer Ausgabe** (Foto, PDF). PROJ-64 ist das Archiv für *Ausgangs*belege; Eingangsbelege wären ein eigenes Feature.
- **Zugriff für Lehrkräfte.** Der Bereich zeigt Honorare und bleibt deshalb dem Admin vorbehalten — auch einem Admin, der zugleich Lehrkraft ist (PROJ-40), aber nicht der Lehrer-Ansicht.
- **Rentabilität je Event.** Events haben keine wiederkehrenden Termine; ihre Einnahmen zählen im Gesamtvergleich mit, erscheinen in der Kursliste aber nur als „nicht kursbezogen".
- **Budget- und Planzahlen.** Der Bereich zeigt, was war — keine Vorschau, keine Soll-Werte.
- **Lohnverrechnung.** Das Honorar ist eine Zahl je Termin, keine Abrechnung je Lehrkraft (bewusst, siehe Product Decisions).
- **Aufteilung der Umsatz-Kachel über zwei Zahlen hinaus.** Die Kachel auf `/admin` zeigt künftig die vollständige Einnahme, getrennt in Lastschrift und Barzahlung (siehe Abnahmekriterien) — aber keine weitere Aufschlüsselung; wer mehr wissen will, geht in den Finanzüberblick.

## Acceptance Criteria

**Format:** Angenommen [Vorbedingung] / Wenn [Aktion] / Dann [Ergebnis]

### Einnahmen erfassen
- [ ] Angenommen im Zeitraum wurde eine Lastschrift eingezogen, wenn ich den Finanzüberblick öffne, dann zählt ihr Bruttobetrag mit dem `invoice_date` als Einnahme in der Zeile „Abos (Lastschrift)"
- [ ] Angenommen eine Rechnung hängt an einem Ticket (`event_ticket_id` gesetzt), wenn ich den Überblick öffne, dann zählt sie in der Zeile „Tickets" und nicht bei den Abos
- [ ] Angenommen eine Lastschrift wurde zurückgebucht, wenn das `bounced_at` im Zeitraum liegt, dann wird ihr Betrag in diesem Zeitraum abgezogen — auch wenn der Einzug in einem früheren Zeitraum lag
- [ ] Angenommen ein Barzahler hat im Zeitraum bezahlt, wenn ich den Überblick öffne, dann zählt der Betrag mit seinem `paid_on` in der Zeile „Barzahler"
- [ ] Angenommen ein Tänzer der Showgruppe wurde im Zeitraum abgehakt, wenn ich den Überblick öffne, dann zählt der am Eintrag festgehaltene Beitrag innerhalb der Gruppe Barzahlung in der Zeile „Showgruppe"
- [ ] Angenommen ein Kunde hat im Zeitraum Guthaben eingelöst, wenn ich den Überblick öffne, dann mindert der eingelöste Betrag die Einnahmen

### Ausgaben am Kurs
- [ ] Angenommen ein Kurs hat Miete 25 € und Honorar 60 € je Termin, wenn im Zeitraum vier Termine stattfanden, dann stehen bei diesem Kurs 100 € Miete und 240 € Honorar
- [ ] Angenommen in den Zeitraum fällt eine Ferienwoche, wenn ich den Überblick öffne, dann zählt dieser Termin nicht und der Kurs kostet in dieser Woche nichts
- [ ] Angenommen ein Kurs endet am 20. des Monats, wenn ich den ganzen Monat ansehe, dann zählen nur die Termine bis zum 20.
- [ ] Angenommen ich ändere Miete oder Honorar eines Kurses, wenn ich ein „gültig ab"-Datum angebe, dann bleiben die Zeiträume davor unverändert
- [ ] Angenommen ein Kurs hat keine Kosten hinterlegt, wenn er in der Kursliste erscheint, dann ist er als „keine Kosten hinterlegt" gekennzeichnet und wird nicht als Kurs mit 0 € Kosten dargestellt

### Einzelposten
- [ ] Angenommen ich trage eine einmalige Ausgabe mit Datum, Betrag und Kategorie ein, wenn das Datum im Zeitraum liegt, dann zählt sie dort
- [ ] Angenommen ich lege einen monatlichen Posten mit „gültig ab 01.01." an, wenn ich einen Zeitraum über drei Monate ansehe, dann zählt er dreimal
- [ ] Angenommen ein monatlicher Posten ist zum 31.03. beendet, wenn ich den April ansehe, dann zählt er nicht mehr
- [ ] Angenommen ein Zeitraum enthält den Fälligkeitstag eines monatlichen Postens nicht (z. B. 10.–20. bei Fälligkeit am 1.), wenn ich ihn ansehe, dann zählt der Posten in diesem Zeitraum nicht
- [ ] Angenommen ich habe einen monatlichen Posten angelegt, wenn ich die Ausgabenliste ansehe, dann ist er dort als Regel mit seiner Gültigkeit erkennbar und nicht als einmalige Ausgabe

### Kategorien
- [ ] Angenommen ich lege eine neue Kategorie an, wenn ich danach eine Ausgabe eintrage, dann kann ich sie auswählen
- [ ] Angenommen eine Kategorie ist in Ausgaben verwendet, wenn ich sie entfernen will, dann kann ich sie nur stilllegen, und die alten Ausgaben behalten ihre Zuordnung
- [ ] Angenommen eine Kategorie ist stillgelegt, wenn ich eine neue Ausgabe eintrage, dann erscheint sie nicht mehr in der Auswahl

### Die Umsatz-Kachel auf `/admin`
- [ ] Angenommen im Zeitraum gab es Lastschrift- und Bareinnahmen, wenn ich `/admin` öffne, dann zeigt die Kachel die **vollständige** Einnahme und darunter getrennt die Zahlen für Lastschrift und Barzahlung
- [ ] Angenommen ein Showgruppen-Beitrag wurde im Zeitraum abgehakt, wenn ich `/admin` öffne, dann steckt er in der Zahl für Barzahlung und nicht in der für Lastschrift
- [ ] Angenommen ich sehe den Umsatz-Verlauf auf `/admin`, wenn ich ihn mit der Kachel vergleiche, dann folgt er derselben Rechnung und enthält die Bareinnahmen ebenfalls
- [ ] Angenommen ich vergleiche die Kachel auf `/admin` mit der Einnahmensumme im Finanzüberblick, wenn beide denselben Zeitraum zeigen, dann nennen sie denselben Betrag

### Die Ansicht
- [ ] Angenommen im Zeitraum gab es Einnahmen und Ausgaben, wenn ich den Bereich öffne, dann sehe ich Einnahmen je Art, Ausgaben je Kategorie, beide Summen und die Differenz
- [ ] Angenommen ein Kunde hat eine Flatrate und drei eingetragene Kurse, wenn sein Beitrag eingegangen ist, dann wird der Betrag gleichmäßig auf die drei Kurse verteilt
- [ ] Angenommen ein Flatrate- oder Pass-Kunde hat keinen Kurs eingetragen, wenn sein Beitrag eingegangen ist, dann steht er in der Zeile „nicht zugeordnet" und fehlt nicht in der Gesamtsumme
- [ ] Angenommen es gab Einnahmen aus Tickets oder der Showgruppe, wenn ich die Kursliste ansehe, dann stehen sie unter „nicht kursbezogen" und werden keinem Kurs zugerechnet
- [ ] Angenommen ich wähle einen anderen Zeitraum, wenn die Seite neu lädt, dann ändern sich alle Summen, der Verlauf und die Kursliste entsprechend
- [ ] Angenommen im Zeitraum gibt es weder Einnahmen noch Ausgaben, wenn ich den Bereich öffne, dann sehe ich einen Leerzustand statt eines Ergebnisses von 0 €
- [ ] Angenommen eine der Abfragen scheitert, wenn ich den Bereich öffne, dann sehe ich eine Fehlermeldung — und keine Zahl, die zu niedrig ist, ohne es zu sagen
- [ ] Angenommen ich bin als Lehrkraft (ohne Admin-Rolle) angemeldet, wenn ich die Adresse des Finanzüberblicks aufrufe, dann werde ich abgewiesen

## Edge Cases
- **Kurs ohne hinterlegte Kosten.** Gefährlichster Fall: Ein Kurs mit Einnahmen und ohne Kosten sieht hochprofitabel aus. Deshalb ein eigener Hinweis an der Zeile, kein stilles 0 €.
- **Rücklastschrift über die Zeitraumgrenze.** Einzug im Januar, Rückbuchung im Februar: Der Januar bleibt unberührt, der Februar wird gemindert. Das ist die Folge der Kassensicht und muss in der Ansicht erklärt werden, sonst wirkt der Februar grundlos schlecht.
- **Rechnung ohne `collection_item_id`** (von Hand angelegt oder Gutschrift aus PROJ-46): zählt unter „Sonstige Rechnungen", nicht bei Abos.
- **Gutschrift/Storno aus PROJ-46**: mindert die Einnahmen an ihrem eigenen Datum, genau wie eine Rücklastschrift.
- **Flatrate mit Kursen in verschiedenen Zeiträumen.** Verteilt wird nach der Kursbelegung **zum Zeitpunkt des Zahlungseingangs**, nicht nach der heutigen — sonst verschieben sich alte Monate, wenn jemand einen Kurs verlässt.
- **Kurs mit mehreren Terminen pro Woche.** `occurrencesBetween` rechnet je Wochentag; ein Kurs mit zwei Terminen in der Woche kostet doppelt. Das muss beim Eintragen klar sein („je Termin", nicht „je Woche").
- **Zeitraum in der Zukunft.** Kosten je Termin ließen sich vorausrechnen, Einnahmen nicht. Zukünftige Zeiträume zeigen deshalb keinen Vergleich, sondern einen Hinweis.
- **Stillgelegte Kategorie mit alten Ausgaben.** Sie erscheint in der Aufschlüsselung alter Zeiträume weiter, nur nicht mehr in der Auswahl.
- **Showgruppen-Haken aus der Zeit vor diesem Feature.** Die bereits gesetzten Haken haben keinen Betrag. Sie bekommen den konfigurierten Beitrag einmalig nachgetragen, sonst zählt der laufende Zyklus nur halb.
- **Kurs gelöscht, Ausgaben bleiben.** Eine Kursausgabe hängt am Kurs; wird der Kurs entfernt, darf die Vergangenheit nicht verschwinden (kein `on delete cascade` ohne Ersatz).

## Technical Requirements
- **Nur Admin.** Neue Tabellen mit RLS und `current_role() = 'admin'` für alle vier Operationen, wie bei `show_group_payments`. Honorare sind sensibel; Lehrkräfte dürfen den Bereich nicht lesen.
- **Keine personenbezogenen Daten in der Ansicht.** Der Überblick zeigt Summen, Kategorien und Kursnamen — keine Kundennamen. Damit bleibt er auch für die Konversation mit Claude unverfänglich (CLAUDE.md, Datenschutz).
- **Kein stilles Scheitern.** Jede Abfrage, die leer zurückkommen kann, muss den Fehler werfen statt eine zu niedrige Summe zu zeigen (Projektregel aus PROJ-109, `src/lib/barzahlungen/laden.ts`).
- **Eine Rechnung, zwei Seiten.** Die Kachel auf `/admin`, der Verlaufsgraph und der Finanzüberblick nehmen ihre Einnahmen aus **derselben** Funktion. Zwei Rechenwege wären zwei Wahrheiten — genau der Zustand, den dieses Feature beendet.
- Wiederverwendung statt Neubau: `period.ts`, `period-filter.tsx`, `metric-tile.tsx`, `trend-chart.tsx`, `occurrencesBetween`.
- Beträge als `numeric`, Vergleiche in Cent; Darstellung über das bestehende `EUR`-Format (de-AT: „€ 60,00").

## Open Questions
- [ ] Braucht der Bereich einen eigenen Export (CSV für den Steuerberater), oder genügt PROJ-36? Entscheidung nach dem ersten Monat im Gebrauch.
- [ ] Sollen Eingangsbelege (Foto/PDF) später an einer Ausgabe hängen können? Wäre ein eigenes Feature.
- [x] Soll die Umsatz-Kachel auf `/admin` künftig die vollständige Einnahme zeigen? → Ja, vollständig und in zwei Zahlen getrennt: Lastschrift (`invoices`) und Barzahlung (Barzahler **und** Showgruppe). Der Verlaufsgraph folgt derselben Rechnung (2026-12-08)
- [ ] Gasttänzer (PROJ-60) zahlen nichts — bleibt das so, oder gibt es dort künftig Einnahmen?

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Ausgaben werden von Hand erfasst, nicht importiert | Es gibt keine Ausgabendaten in der App — keine einzige der über 50 Tabellen hat ein Kostenfeld. Ein CSV-Import wäre Zuordnungsarbeit bei jedem Lauf und vom Buchhaltungsprogramm abhängig | 2026-12-08 |
| Miete und Honorar stehen **je Termin** am Kurs | Der Betreiber mietet den Saal stundenweise — die Kosten entstehen also je Termin. `occurrencesBetween` kennt die Termine, die wirklich stattfanden, damit rechnen Ferien, Pausen und Kursende sich von selbst heraus | 2026-12-08 |
| Ein Honorarbetrag für den ganzen Kurs, nicht je Lehrkraft | Bei Paarunterricht wären zwei Sätze zu pflegen, und `course_teachers` ist die Dauerbesetzung — eine Vertretung würde falsch gerechnet. Ein Betrag je Termin ist die Zahl, die der Betreiber beim Eintragen sieht und verantwortet | 2026-12-08 |
| Kein Stundensatz am Lehrerprofil | Hätte Honorare an die Person gebunden und damit für jeden sichtbar gemacht, der Lehrerdaten sehen darf | 2026-12-08 |
| Einnahme = Zahlungseingang (Kassensicht) | Ausgaben werden beim Bezahlen erfasst; die Einnahmen müssen im selben Maß stehen, sonst vergleicht der Bereich Äpfel mit Birnen. Rücklastschrift und eingelöstes Guthaben mindern an ihrem eigenen Datum | 2026-12-08 |
| Showgruppe: Standardbeitrag in den Einstellungen, Betrag **beim Abhaken festgeschrieben** | `show_group_payments` hat heute keinen Betrag. Würde die Höhe nur in den Einstellungen stehen, änderte eine Beitragserhöhung rückwirkend alle alten Zyklen | 2026-12-08 |
| Bereits gesetzte Showgruppen-Haken bekommen den Betrag nachgetragen | Sonst zählt der laufende Zyklus nur zur Hälfte, und die erste Zahl im neuen Bereich wäre falsch | 2026-12-08 |
| „Regelmäßig" ist eine Regel mit Gültigkeit, keine automatisch angelegte Zeile | Es entstehen keine Zeilen von selbst, und kein Monat kann vergessen werden. Ein Nachtlauf, der Ausgaben anlegt, würde einen falschen Betrag still vervielfältigen | 2026-12-08 |
| Kursausgaben tragen ebenfalls ein „gültig ab" | Dieselbe Logik wie bei der Regel: Eine Honorarerhöhung darf die Monate davor nicht rückwirkend verfälschen | 2026-12-08 |
| Aufschlüsselung zweistufig: nach Art oben, je Kurs darunter | Der Betreiber will beides — den Gesamtvergleich und die Frage, welcher Kurs sich trägt | 2026-12-08 |
| Flatrate- und Pass-Beiträge werden gleichmäßig auf die eingetragenen Kurse verteilt | Entscheidung des Betreibers: Pass-Kunden haben im Regelfall alle besuchten Kurse eingetragen. Wer keinen Kurs eingetragen hat, landet sichtbar unter „nicht zugeordnet" statt die Verteilung zu verfälschen | 2026-12-08 |
| Verteilt wird nach der Kursbelegung zum Zahlungszeitpunkt | Sonst ändern sich abgeschlossene Monate, wenn jemand später einen Kurs verlässt | 2026-12-08 |
| Brutto, keine Umsatzsteuer im Bereich | Der Betreiber rechnet die Steuer selbst. Jede Zahl im Bereich ist damit eine Tatsache und braucht keine Steuerannahme — und ein falscher Vorsteuersatz (Honorare 0 %, Saalmiete oft steuerfrei) kann keinen stillen Rechenfehler erzeugen | 2026-12-08 |
| Kategorien als pflegbare Liste, Stilllegen statt Löschen | Eine feste Liste im Code bräuchte für jede neue Kategorie eine Migration (dieselbe Falle wie die CHECK-Liste bei den Benachrichtigungsarten). Freier Text macht aus „Werbung" und „Marketing" zwei Zeilen und die Aufschlüsselung mit der Zeit unbrauchbar | 2026-12-08 |
| Nur für Admins, kein Zugang für Lehrkräfte | Der Bereich zeigt Honorare | 2026-12-08 |
| Die Umsatz-Kachel auf `/admin` zeigt künftig alles, getrennt in Lastschrift und Barzahlung | Sie rechnet heute nur mit `invoices` und zeigt damit weniger, als eingenommen wurde. Zwei verschiedene Umsätze in derselben App wären schlimmer als eine unvollständige Zahl, die man kennt | 2026-12-08 |
| Die Showgruppe zählt zur Barzahlung, nicht als dritte Zahl | Entscheidung des Betreibers: Die Beiträge werden von Hand vereinnahmt wie die Barzahlungen. In der Aufschlüsselung bleibt die Showgruppe trotzdem eine eigene Zeile innerhalb der Gruppe | 2026-12-08 |
| Die Kachel bleibt Teil von PROJ-110, kein eigenes Feature | Sie braucht genau die Rechnung, die dieses Feature baut — und die Showgruppen-Beträge, die es erst anlegt. Getrennt ausgeliefert hätte sie entweder gar keine oder eine zweite, abweichende Rechnung | 2026-12-08 |

### Technical Decisions
<!-- Added by /architecture -->
| Decision | Rationale | Date |
|----------|-----------|------|

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)
_To be added by /architecture_

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_

# PROJ-110: Finanzüberblick — Einnahmen und Ausgaben gegenüberstellen

## Status: Deployed
**Created:** 2026-12-08
**Last Updated:** 2026-12-09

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
- [ ] Angenommen ein Kunde hat im Zeitraum Guthaben mit einer Lastschrift verrechnet, wenn ich den Überblick öffne, dann **mindert das die Einnahmen nicht** — die Lastschrift war schon um diesen Betrag kleiner; der Bereich nennt den verrechneten Betrag nur als Hinweis
- [ ] Angenommen eine Rechnung wurde storniert **und das Geld zurückgezahlt**, wenn ich den Überblick öffne, dann mindert der Storno die Einnahmen an seinem Datum
- [ ] Angenommen ein Storno wurde **nicht ausgezahlt, sondern als Guthaben gutgeschrieben**, wenn ich den Überblick öffne, dann mindert er die Einnahmen nicht — das Geld hat das Haus nicht verlassen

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
- **Gutschrift/Storno aus PROJ-46**: mindert die Einnahmen nur, wenn das Geld wirklich zurückgezahlt wurde (`refunded_externally`). Andernfalls ist daraus Guthaben geworden, und das Geld verlässt das Haus erst später — als kleinere Lastschrift.
- **Doppelte Minderung.** Zwei Fallen, die beim Bauen geprüft wurden und die jede für sich die Einnahmen zu niedrig zeigen würden: Verrechnetes Guthaben ist bereits in der kleineren Lastschrift enthalten (`redeem_customer_credit` senkt die Einzugsposition, und die Rechnung entsteht aus der gesenkten Position). Ein nicht ausgezahlter Storno wird zu Guthaben, das später dasselbe tut. Beide dürfen deshalb **nicht** zusätzlich abgezogen werden.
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
| Einnahmen rechnet eine Datenbankfunktion, die Termine rechnet die App | Die Einnahmen liegen in fünf Tabellen und brauchen die Kursbelegung zum Zahlungszeitpunkt; die Termin-Logik mit Kurszeitraum, Pausen und Ferien existiert dagegen nur im App-Teil und ist dort geprüft. In der Datenbank gibt es kein Gegenstück — es nachzubauen hieße, dieselbe Regel zweimal zu pflegen | 2026-12-08 |
| Keine gespeicherten Monatssummen | Die Anzeige rechnet frisch. Eine gespeicherte Summe veraltet, sobald eine Rückbuchung oder ein Storno nachkommt — dieselbe Linie wie bei den Barzahlern (PROJ-109) | 2026-12-08 |
| Die Einnahmenfunktion gibt nur Summen und Kurskennungen zurück | Keine Namen, keine Adressen — damit bleibt der Bereich ohne personenbezogene Daten auskunftsfähig (CLAUDE.md, Datenschutz) | 2026-12-08 |
| Kurskosten als neue Zeile mit Gültigkeit, nicht überschrieben | Sonst verändert eine Honorarerhöhung rückwirkend jeden vergangenen Monat | 2026-12-08 |
| Eine Ausgabenliste für einmalige und monatliche Posten, nicht zwei | Es ist dieselbe Sache in zwei Fälligkeitsformen; zwei Listen hießen zwei Formulare, zwei Abfragen und zwei Stellen, an denen etwas fehlen kann | 2026-12-08 |
| Der Fälligkeitstag eines monatlichen Postens ist einstellbar, Standard der Monatserste | Versicherungen und Mieten werden nicht alle am Ersten abgebucht. Ohne den Tag ließe sich nicht sagen, ob ein Posten in einen Teil-Zeitraum fällt | 2026-12-08 |
| Miete und Honorar stehen als Kategorien neben den übrigen | Dann bleibt die Aufschlüsselung eine einzige Liste, obwohl diese beiden gerechnet und die übrigen eingetragen werden | 2026-12-08 |
| Die Kurskosten werden im Finanzbereich gepflegt, nicht in der Kursmaske | Beim Einrichten füllt man alle Kurse auf einmal, und eine Änderung ist eine Geldentscheidung, die neben die Zahlen gehört. Der Hinweis auf fehlende Kosten verlinkt dorthin | 2026-12-08 |
| Die Kursliste zeigt nur Kurse mit Terminen oder Einnahmen im Zeitraum | Ein beendeter Kurs ohne Termine und ohne Einnahmen hätte nur Nullen und würde die Liste verlängern | 2026-12-08 |
| Zukünftige Zeiträume zeigen keinen Vergleich, sondern einen Hinweis | Die Kosten ließen sich vorausrechnen, die Einnahmen nicht — das Ergebnis sähe verheerend aus, obwohl nichts passiert ist | 2026-12-08 |
| Rechte wie bei der Showgruppe: alle vier Operationen nur für Admins | Der Bereich zeigt Honorare. Lehrkräfte dürfen die neuen Tabellen nicht lesen, auch nicht über eine Abfrage an der Oberfläche vorbei | 2026-12-08 |
| Keine neuen Pakete | Zeitraumfilter, Kacheln, Verlaufsgraph, Tabellen und Dialoge sind vorhanden (shadcn/ui und die Analytics-Bausteine aus PROJ-17) | 2026-12-08 |
| Eine dritte Funktion `finanz_einnahmen_je_tag` fuer den Verlauf | Ein Aufruf je Balken waere bei Tagesbalken bis zu 59 Scans; ein eigener Rechenweg fuer den Graphen waere eine zweite Wahrheit. Tagessummen aus derselben inneren Funktion loesen beides | 2026-12-09 |
| Rueckbuchungen und Stornos stehen in der Karte innerhalb der Lastschrift | Sonst nennt die Karte eine Lastschrift-Summe, die von der Dashboard-Kachel abweicht — zwei Zahlen mit demselben Namen | 2026-12-09 |
| Die Ferien werden im Finanzbereich mit Fehlerwurf gelesen, nicht ueber `ladeFerien` | Die gemeinsame Lesestelle gibt bei einem Fehler eine leere Liste zurueck. Im Stundenplan ist das vorsichtig, hier gefaehrlich: Jeder Ferientermin wuerde Kosten erzeugen, die nie angefallen sind | 2026-12-09 |
| Miete und Honorar sind nicht stilllegbar, nur umbenennbar | In sie fliessen die gerechneten Kurskosten; stillgelegt fehlte der groesste Teil der Ausgaben in der Aufschluesselung | 2026-12-09 |
| Ein Kurs ohne vollständige Sätze zeigt kein Ergebnis, statt eines zu schätzen | Eine Zahl dort wäre zu gut und stellte den Kurs ausgerechnet dorthin, wo der Betreiber nach seinen besten sucht. Die Bedingung ist `termineOhneSatz > 0` und nicht „keine Sätze“ — sie trifft auch den halben Fall und verschont den Kurs ohne Termine im Fenster | 2026-12-09 |
| Der Zeitraumfilter verwirft seinen Entwurf über einen `key`, nicht über `useEffect` | `react-hooks/set-state-in-effect` verbietet den Abgleich im Effekt, und ein Zustand, der einem Prop nachläuft, ist ein Zustand zu viel. Der Schlüssel behebt den Fehler für alle fünf Seiten mit diesem Filter, ohne eine Aufrufstelle anzufassen | 2026-12-09 |
| Kurskosten bleiben beim Löschen des Kurses stehen (`on delete set null`), statt das Löschen zu verbieten | Entscheidung des Betreibers. Ein Kurs, den nie jemand gebucht hat, soll löschbar bleiben — `on delete restrict` hätte das an der ersten eingetragenen Miete verhindert | 2026-12-09 |
| Der Kursname wird von einem `before delete`-Trigger festgehalten, nicht ständig mitgeführt | Beim Löschen ist der Name das letzte Mal zu haben. Eine zweite, dauernd gepflegte Spalte würde bei jeder Umbenennung auseinanderlaufen und eine zweite Wahrheit über den Kursnamen schaffen | 2026-12-09 |
| Aus einem gelöschten Kurs entstehen **keine** Ausgabenposten von selbst | Die Summe eines vergangenen Monats wäre nur zu retten, indem die Termine mitgespeichert werden (gegen den Grundsatz des Features) oder indem die App Geld von selbst bucht. Stattdessen sagt die Kurskostenseite, dass die Zeilen nicht mehr zählen, und verlinkt die Ausgaben — eintragen tut es der Betreiber | 2026-12-09 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)

### Der Aufbau

```
/admin/finanzen  (neuer Menüpunkt bei den Geldpunkten)
├── Zeitraum wählen ........................ vorhandener Filter, Standard: laufender Monat
├── Drei Kacheln ........................... Einnahmen · Ausgaben · Ergebnis
├── Verlauf über die Monate ................ vorhandener Graph, zwei Linien
├── Gegenüberstellung (zwei Spalten)
│   ├── Einnahmen je Art
│   │   ├── Lastschrift ......... Abos · Tickets · sonstige Rechnungen
│   │   ├── Barzahlung .......... Barzahler · Showgruppe
│   │   ├── abzüglich ........... Rückbuchungen · ausgezahlte Stornos
│   │   └── nur als Hinweis ..... mit Guthaben verrechnet (mindert nichts)
│   └── Ausgaben je Kategorie
│       ├── Miete ............... gerechnet aus den Kursterminen
│       ├── Honorar ............. gerechnet aus den Kursterminen
│       └── übrige Kategorien ... eingetragene Posten
├── Kursliste .............................. Kurs · Einnahmen · Miete · Honorar · Ergebnis
│   ├── Zeile „nicht kursbezogen" .......... Tickets, Showgruppe, Büromiete, Werbung
│   └── Zeile „nicht zugeordnet" ........... Flatrate/Pass ohne eingetragenen Kurs
└── Leerzustand und Fehlertext

/admin/finanzen/ausgaben  (pflegen)
├── Liste aller Posten ..................... einmalige mit Datum, monatliche mit Gültigkeit
├── Dialog „Ausgabe eintragen"
└── Kategorien verwalten ................... anlegen, umbenennen, stilllegen

/admin/finanzen/kurskosten
└── Eine Zeile je Kurs ..................... Miete je Termin · Honorar je Termin · gültig ab
    └── Kurse ohne hinterlegte Kosten stehen oben

/admin  (Dashboard, bestehende Kachel)
└── Umsatz im Zeitraum ..................... Gesamt, darunter Lastschrift und Barzahlung
```

### Was gespeichert wird

**Ausgabenkategorien** — eine Liste aus Namen, jede entweder in Gebrauch oder stillgelegt.
Startliste: Miete, Honorar, Werbung, Material, Versicherung, Gebühren, Sonstiges. Eine
benutzte Kategorie lässt sich nur stilllegen, nicht entfernen.

**Kurskosten** — je Kurs zwei Beträge, Miete je Termin und Honorar je Termin, dazu das
Datum, ab dem sie gelten. Eine Änderung legt eine neue Zeile an, statt die alte zu
überschreiben. Deshalb bleibt ein vergangener Monat richtig, auch wenn das Honorar heute
ein anderes ist.

**Ausgaben** — je Posten ein Betrag, eine Kategorie, eine Notiz, und entweder ein Datum
(einmalig) oder eine Gültigkeit mit Fälligkeitstag (monatlich). Beides steht in einer
Liste, weil es dieselbe Sache in zwei Fälligkeitsformen ist.

**Showgruppen-Beitrag** — ein Betrag in den Einstellungen. Zusätzlich hält jeder gesetzte
Haken den Betrag fest, der beim Abhaken galt. Eine Beitragserhöhung ändert dadurch keinen
alten Zyklus.

### Was nicht gespeichert wird

**Die Einnahmen.** Sie stehen längst in der App — in den Rechnungen, den Barzahlungen,
den Showgruppen-Haken und den Guthaben. Der Bereich rechnet sie bei jedem Aufruf frisch
zusammen. Dieselbe Linie wie bei den Barzahlern: die Anzeige rechnet, gespeichert wird
nur, was eingetragen wurde. Eine gespeicherte Monatssumme würde veralten, sobald eine
Rückbuchung nachkommt.

**Die Kurskosten eines Monats.** Sie entstehen aus Satz mal Termine, nicht als Zeile.

### Wer rechnet was — und warum geteilt

**Die Einnahmen rechnet die Datenbank.** Eine Funktion bekommt einen Zeitraum und gibt
Summen zurück: je Einnahmeart und je Kurs. Drei Gründe: Die Zahlen liegen in fünf
Tabellen, die verbunden werden müssen. Die Verteilung eines Flatrate-Beitrags braucht die
Kursbelegung zum Zahlungszeitpunkt, nicht die heutige. Und die Funktion gibt nur Summen
und Kurs-Kennungen zurück — keine Namen, keine Adressen; damit bleibt der Bereich auch
datenschutzrechtlich schlank.

**Die Termine rechnet die App.** Welche Termine ein Kurs in einem Zeitraum wirklich hatte,
weiß heute nur der App-Teil: Kurszeitraum, Pausen und Ferien sind dort zusammengerechnet
und durch Tests abgedeckt. In der Datenbank gibt es dazu kein Gegenstück — ich habe
nachgesehen. Es dort nachzubauen hieße, dieselbe Regel an zwei Stellen zu pflegen, und
genau solche Doppelungen laufen später auseinander.

Die Seite holt also die Einnahmesummen aus der Datenbank, multipliziert die Kurssätze mit
den Terminen und stellt beides gegenüber.

### Eine Rechnung für zwei Seiten

Die Umsatz-Kachel auf dem Dashboard, der Verlaufsgraph und der neue Bereich fragen
**dieselbe** Funktion. Zwei Rechenwege wären zwei Wahrheiten — und genau diesen Zustand
beendet das Feature.

### Was sich für den Betreiber ändert

**Einmal einrichten:** Miete und Honorar je Kurs (etwa 10 bis 20 Zeilen), den Beitrag der
Showgruppe, und die laufenden Kosten als Regeln. Danach fällt nur noch an, einmalige
Ausgaben einzutragen.

**Die Umsatz-Kachel zeigt ab dann eine höhere Zahl als bisher** — nicht weil mehr
eingenommen wird, sondern weil die Barzahlungen und die Showgruppe jetzt mitzählen. Das
ist der Sinn der Änderung, sieht aber wie ein Sprung aus; der Bereich sollte es benennen.

**Eine Migration** legt die neuen Tabellen an, ergänzt den Betrag an den
Showgruppen-Haken und trägt ihn für die bereits gesetzten Haken nach. Eingespielt wird
sie wie immer vom Betreiber.

### Reihenfolge beim Bauen

1. Die Migration — Tabellen, Betrag am Showgruppen-Haken, Nachtrag
2. Die Einnahmen-Funktion samt Prüfungen — damit steht die Zahl, bevor etwas sie anzeigt
3. Die Pflegeseiten: Kurskosten und Ausgaben
4. Der Überblick selbst
5. Die Kachel auf dem Dashboard auf die neue Funktion umstellen

Schritt 5 zuletzt, weil die Kachel erst dann eine vollständige Zahl zeigen kann, wenn die
Showgruppen-Beträge und die Funktion existieren.

### Neue Pakete

Keine. Zeitraumfilter, Kacheln, Verlaufsgraph, Tabellen und Dialoge sind vorhanden.

## Umsetzung: Backend

### Die Migration

`supabase/migrations/20261208230000_proj110_finanzueberblick.sql` — vier neue
Tabellen, zwei Spalten an bestehenden Tabellen, vier Funktionen, acht Teile.

| Teil | Was | Wofür |
|---|---|---|
| 1 | `expense_categories` | Startliste mit sieben Kategorien; `role` hält „miete“ und „honorar“ fest, damit ein Umbenennen in „Saalmiete“ den Code nicht abhängt. **Keine DELETE-Richtlinie** — Stilllegen ist die einzige Möglichkeit, und zwar in der Datenbank, nicht nur in der Oberfläche |
| 2 | `course_costs` | Miete und Honorar je Termin, mit `valid_from`/`valid_to`. Ein Trigger weist überlappende Zeiträume ab, damit ein Datum genau einen Satz ergibt |
| 3 | `expenses` | Einmalig (`due_on`) oder monatlich (`valid_from`, `due_day`), erzwungen über zwei CHECK-Beschränkungen. `due_day` reicht nur bis 28 |
| 4 | `show_group_settings` + `show_group_payments.amount` | Der Beitrag, und der am Haken festgehaltene Betrag |
| 5 | `invoices.settled_kind` | bezahlt oder abgeschrieben |
| 6 | `finanz_zahlungsstrom_intern` | Eine Zeile je Geldbewegung, vorzeichenbehaftet |
| 7 | `finanz_einnahmen_je_art`, `finanz_einnahmen_je_kurs` | Die beiden Aggregationen darüber |
| 8 | Rechte | Entzug für `public`/`anon`, EXECUTE nur für `authenticated` — und für die innere Funktion gar nicht |

### Zwei Doppelzählfallen, beide gefunden und geschlossen

Beim Lesen des bestehenden Codes stellte sich heraus, dass **ein
Abnahmekriterium meiner eigenen Spezifikation falsch war**. Es verlangte, dass
eingelöstes Guthaben die Einnahmen mindert. Das wäre eine zweite Minderung
derselben Sache: `redeem_customer_credit` senkt die Einzugsposition, und die
Rechnung entsteht aus der gesenkten Position — die Lastschrift war also schon
um diesen Betrag kleiner. Das Kriterium ist berichtigt; das Guthaben läuft
jetzt als Hinweis mit (`zaehlt = false`) und mindert nichts.

Die Gegenrichtung hat dieselbe Falle: Ein **Storno, der nicht ausgezahlt**
wurde, erzeugt Guthaben (`origin = 'storno'`), und das mindert später von sich
aus die Lastschrift. Gezählt wird ein Storno deshalb nur mit
`refunded_externally = true`. Beide Fallen hätten die Einnahmen zu niedrig
gezeigt, und keine davon hätte sich von außen bemerkbar gemacht.

### Erledigt heißt bezahlt oder abgeschrieben

`invoices.settled_at` sagt nur „erledigt“. Auf die Frage, ob dabei immer Geld
kommt, lautete die Antwort des Betreibers: **beides kommt vor.** Ohne
Unterscheidung müsste die Einnahmenrechnung raten, und beide Antworten wären
falsch — entweder fehlt Geld, das wirklich kam, oder es erscheint Geld, das nie
kam. Deshalb:

- Neue Spalte `settled_kind` (bezahlt | abgeschrieben), nur zusammen mit
  `settled_at` erlaubt
- `setSettled` nimmt die Art statt eines Schalters; die Liste „Offene Posten“
  hat jetzt zwei Knöpfe statt einem
- Gezählt wird nur „bezahlt“, und zwar samt Mahngebühr am Tag des Hakens
- **Haken aus der Zeit davor tragen NULL** und lösen keine Einnahme aus. Das
  ist die vorsichtige Richtung: Lieber eine Einnahme, die der Betreiber
  nachträgt, als eine, die die App erfindet

### Was die Datenbank rechnet, und was nicht

Die Einnahmen rechnet die Datenbank, die Termine die App — wie im Entwurf. Dazu
kamen zwei weitere Teilungen:

- **Die Ausgaben rechnet die App** (`src/lib/finanzen/ausgaben.ts`). Ein
  monatlicher Posten ist eine Regel, und welche Fälligkeitstage in einen
  Zeitraum fallen, ist dieselbe Art Datumsrechnung wie bei den Kursterminen.
  Gerechnet wird in Zeichenketten der Form JJJJ-MM-TT, nicht mit `Date`: Bei
  einem Fälligkeitstag am Monatsersten entscheidet die Zeitzone sonst darüber,
  ob ein Posten noch in den Vormonat fällt
- **Die Kurskosten rechnet die App** (`src/lib/finanzen/kurskosten.ts`), weil
  sie an den Terminen hängen. `kostenFuerTermine` zählt Termine **ohne**
  hinterlegten Satz getrennt, statt sie mit 0 zu verrechnen

### Cent-genau verteilt

Ein Flatrate-Beitrag von 50 € auf drei Kurse ist nicht teilbar. Verteilt wird
deshalb über die Differenz zweier aufgerundeter Teilsummen
(`round(betrag·nr/anzahl) − round(betrag·(nr−1)/anzahl)`). Das summiert sich
exakt auf den Beitrag — auch bei drei Kursen, auch bei negativen Beträgen
(eine Rückbuchung einer Flatrate). Eine einfache Division hätte die Kursliste
um Cents von der Gesamtsumme abweichen lassen, und in einer Geldansicht lädt
das zum Zweifeln ein.

### Dateien

| Datei | Was |
|---|---|
| `supabase/migrations/20261208230000_proj110_finanzueberblick.sql` | neu, 530 Zeilen |
| `src/lib/finanzen/ausgaben.ts` | neu — welche Ausgaben in einen Zeitraum fallen |
| `src/lib/finanzen/kurskosten.ts` | neu — Satz je Termin, Termine ohne Satz |
| `src/lib/finanzen/einnahmen.ts` | neu — die Lesestelle, wirft bei Fehlern |
| `src/lib/actions/admin/finanzen.ts` | neu — Kategorien, Ausgaben, Kurskosten, Showgruppen-Beitrag |
| `src/lib/actions/admin/open-items.ts` | `setSettled` nimmt die Art |
| `src/lib/actions/admin/showgruppe.ts` | der Haken hält den Betrag fest |
| `src/components/admin/open-items/open-items-list.tsx` | zwei Knöpfe statt einem |
| `src/app/admin/offene-posten/page.tsx` | liefert die Art mit |
| `src/lib/supabase/types.ts` | vier Tabellen, zwei Spalten, drei Funktionen (von Hand) |

### Prüfungen

- **31 Unit-Prüfungen** zu den drei neuen Modulen, grün: Monatsregeln,
  Gültigkeiten, Termine ohne Satz, die zwei Zahlen der Kachel, und dass ein
  Lesefehler wirft statt eine leere Summe zu liefern
- **30 Datenbankprüfungen grün** (`tests/PROJ-110-finanzueberblick-db.test.ts`):
  Rechte, jede Einnahmeart, beide Doppelzählfallen, die Verteilung samt
  Cent-Genauigkeit, die Belegung vom Zahlungstag, der Showgruppen-Beitrag und
  die Beschränkungen
- Der Zeitraum der Datenbankprüfungen liegt im **März 2024**, und gemessen wird
  die *Veränderung* gegen einen Ausgangswert vor dem Anlegen der Fixtures.
  Diese Datenbank ist keine leere Bühne

### Zwei Funde außerhalb von PROJ-110

Der vollständige Unit-Lauf deckte zwei Dinge auf, die nichts mit diesem Feature
zu tun haben:

- **PROJ-109 ist mit ungültigem Markup ausgeliefert worden.** Der
  Zahlungsvermerk stand in einem `<span>`, und `Badge` rendert ein `<div>` — ein
  Blockelement in einem Textelement. Die projektweite Prüfung
  `tests/markup-verschachtelung.test.ts` fand es. Behoben (jetzt ein `div`); es
  geht mit dem nächsten Deploy mit raus
- **PROJ-97 hatte einen roten Datenbanktest** derselben Art wie die drei aus
  PROJ-107: ein 21-Tage-Zyklus, den die Längenregel seit 2026-11-18 nicht mehr
  zulässt. Auf 28 Tage angehoben

### Was der erste Prüflauf aufdeckte

Die 30 Datenbankprüfungen liefen nach dem Einspielen; drei Dinge kamen dabei
heraus, und nur eines war ein Fehler im Code.

**Eine Beschränkung ließ einen unvollständigen Posten durch** (zweite
Migration, `20261209000000`). Die Regel lautete
`kind <> 'monatlich' or (… and due_day between 1 and 28)`. Bei `due_day = NULL`
ergibt `between` aber nicht FALSE, sondern NULL — und eine CHECK-Beschränkung
weist nur FALSE ab. Ein monatlicher Posten ohne Fälligkeitstag kam damit in die
Tabelle, und `faelligkeitenImZeitraum` hätte ihn in **keiner** Summe gezählt:
Er hätte in der Liste gestanden und wäre nirgends aufgetaucht. Behoben mit
einem ausdrücklichen `due_day is not null`.

**Zwei Fehler steckten in den Prüfungen selbst**, nicht im Code:

- Ich hatte `rpc` aus dem Client herausgelöst und damit seine Bindung verloren.
  Die Prüfung schlug fehl, obwohl sie das Richtige prüfte.
- Eine Prüfung verglich die Kurssummen gegen eine **Kopfrechnung** (153 €), und
  die war falsch — es sind 195 €, weil die Storno-Prüfungen vorher laufen und
  ihre 18 € mitzählen. Ersetzt durch die Eigenschaft, auf die es wirklich
  ankommt: *Die Kursansicht muss dieselbe Summe ergeben wie die Ansicht nach
  Art.* Diese Prüfung hängt an keiner Reihenfolge und findet jeden verlorenen
  Cent. Dazu eine zweite, die 10 € auf drei Kurse teilt und nachrechnet, dass
  3,34 + 3,33 + 3,33 wieder genau 10 sind.

Dazu eine Kleinigkeit am Fixture: Ein Event mit Ticketverkauf braucht Kapazität
und Preise (`events_tickets_vollstaendig`).

### Was der Betreiber einspielen muss

Zwei Migrationen in **Test und Produktion**:

1. `20261208230000_proj110_finanzueberblick.sql` — eingespielt am 2026-12-08.
   Legt nur neu an; die beiden neuen Spalten sind nullbar, und die Haken und
   erledigten Posten von vorher bleiben, wie sie sind.
2. `20261209000000_proj110_monatlicher_posten_braucht_faelligkeitstag.sql` —
   eingespielt am 2026-12-09, die berichtigte Beschränkung. Die Tabelle ist neu und in der Produktion
   leer; in der Testdatenbank wurde die eine Zeile, die durch die Lücke kam,
   vorher entfernt.

Beide sind eingespielt, und seither laufen alle 30 Datenbankprüfungen grün.

Zu sehen ist davon noch nichts: Der Finanzüberblick selbst kommt mit
`/frontend`.

## Umsetzung: Frontend

### Was gebaut wurde

| Seite | Was darauf steht |
|---|---|
| `/admin/finanzen` | Zeitraumfilter, drei Kacheln (Einnahmen, Ausgaben, Ergebnis), Gegenueberstellung nach Art und nach Kategorie, Kursliste, Verlaufsgraph mit zwei Reihen |
| `/admin/finanzen/ausgaben` | Liste aller Posten (Regeln zuerst), Dialog zum Eintragen und Bearbeiten, Kategorienverwaltung |
| `/admin/finanzen/kurskosten` | Eine Zeile je Kurs, Kurse ohne Kosten oben, Dialog mit Satzverlauf je Kurs |
| `/admin` | Die Kachel heisst jetzt „Einnahmen im Zeitraum“ und nennt darunter Lastschrift und Barzahlung; der Verlauf rechnet mit derselben Funktion |
| `/admin/showgruppe` | Unter der Liste die Karte „Beitrag der Showgruppe“ samt Nachtragen |

Menuepunkt **Finanzen** an der Spitze des Geldblocks in der Admin-Navigation.

### Eine dritte Migration — und warum sie noetig war

`20261209120000_proj110_einnahmen_je_tag.sql` legt
`finanz_einnahmen_je_tag(p_von, p_bis)` an: Tagessummen ueber denselben
`finanz_zahlungsstrom_intern`, auf den auch die beiden anderen Aggregationen
aufsetzen.

Der Grund ist der Verlaufsgraph. Er hat bis zu zwoelf Monatsbalken, bei einem
selbst gewaehlten Zeitraum unter 60 Tagen bis zu 59 Tagesbalken. Ein Aufruf je
Balken waere derselbe Scan 59 Mal. Die Alternative — der Graph rechnet anders
als die Kachel — war keine: Genau diesen Zustand beendet das Feature. Jetzt
liest die Seite einmal und bildet die Balken selbst; eine Unit-Pruefung haelt
fest, dass zwei Balken zusammen genau so viel ergeben wie einer ueber beide.

### Vier Entscheidungen beim Bauen

**Rueckbuchungen stehen innerhalb der Lastschrift, nicht als eigener Block.**
Der Entwurf sah „abzueglich“ als dritte Gruppe vor. Dann haette die Karte eine
Lastschrift-Summe genannt, die von der auf der Dashboard-Kachel abweicht —
zwei Zahlen mit demselben Namen. Jetzt ist die Zwischensumme genau die der
Kachel, und die beiden Gruppen ergeben zusammen die Gesamtsumme.

**Die Einzelposten bekommen eine eigene Zeile in der Kursliste.** Sie haengen
an keinem Kurs, muessen aber in der Summenzeile vorkommen, sonst waere die
untere Zeile der Tabelle nicht das Ergebnis, das die Kachel oben nennt. In den
Spalten Miete und Honorar stehen sie nicht — die sind aus Terminen gerechnet —,
und eine Fussnote sagt das ausdruecklich, statt die Differenz unerklaert zu
lassen.

**Die Ferien werden hier streng gelesen, nicht ueber `ladeFerien`.** Die
gemeinsame Lesestelle gibt bei einem Fehler eine leere Liste zurueck; im
Stundenplan ist das die vorsichtige Richtung (ein Termin zu viel angezeigt).
Hier waere es die gefaehrliche: Jeder Ferientermin wuerde Miete und Honorar
kosten, die nie angefallen sind. Deshalb eine eigene Abfrage, die wirft.

**Miete und Honorar lassen sich umbenennen, aber nicht stilllegen.** In sie
fliessen die gerechneten Kurskosten; ohne sie fehlte in der Aufschluesselung der
groesste Teil der Ausgaben. Erkannt werden sie an ihrer Rolle, nicht am Namen —
ein Umbenennen in „Saalmiete“ aendert nichts.

### Was die Seite nicht behauptet

- **Zukunft:** Liegt der Zeitraum ganz in der Zukunft, steht kein Vergleich da,
  sondern der Grund. Kosten liessen sich vorausrechnen, Einnahmen nicht.
- **Leer:** Kein Zahlungseingang, keine Ausgabe, kein Termin — dann steht dort
  kein Ergebnis von 0 €, sondern dass nichts verbucht ist.
- **Fehler:** Scheitert eine der sechs Abfragen, zeigt die Seite keine einzige
  Zahl. Auf dem Dashboard bleibt stattdessen ein Strich in der Kachel und der
  Graph weicht einem Hinweis — ein leerer Graph haette „noch keine Daten“
  behauptet.
- **Termine ohne Satz:** Sie werden gezaehlt und benannt, nicht mit 0 € bewertet
  — an der Kurszeile und als Hinweis in der Ausgabenkarte.

### Dateien

| Datei | Was |
|---|---|
| `supabase/migrations/20261209120000_proj110_einnahmen_je_tag.sql` | neu, 49 Zeilen |
| `src/app/admin/finanzen/page.tsx` | neu — der Ueberblick |
| `src/app/admin/finanzen/ausgaben/page.tsx` | neu — Posten und Kategorien |
| `src/app/admin/finanzen/kurskosten/page.tsx` | neu — Saetze je Kurs |
| `src/components/admin/finanzen/gegenueberstellung.tsx` | neu — die beiden Karten |
| `src/components/admin/finanzen/kursliste.tsx` | neu — welcher Kurs sich traegt |
| `src/components/admin/finanzen/ausgaben-manager.tsx` | neu — Liste und Dialog |
| `src/components/admin/finanzen/kategorien-verwaltung.tsx` | neu — anlegen, umbenennen, stilllegen |
| `src/components/admin/finanzen/kurskosten-manager.tsx` | neu — Satz je Kurs mit Verlauf |
| `src/components/admin/finanzen/showgruppen-beitrag.tsx` | neu — Beitrag und Nachtragen |
| `src/lib/finanzen/laden.ts` | neu — die Lesestellen, alle mit Fehlerwurf |
| `src/lib/finanzen/einnahmen.ts` | `ladeEinnahmenJeTag`, `summeImZeitraum` |
| `src/lib/finanzen/kurskosten.ts` | `satzAm` generisch, damit die Oberflaeche ihre Satz-Kennung behaelt |
| `src/app/admin/page.tsx` | Kachel und Verlauf auf die neue Rechnung; die `invoices`-Abfrage entfaellt |
| `src/app/admin/showgruppe/page.tsx` | die Beitragskarte unter der Liste |
| `src/components/admin/admin-nav.tsx` | Menuepunkt „Finanzen“ |
| `src/lib/supabase/types.ts` | `finanz_einnahmen_je_tag` (von Hand) |

### Pruefungen

- **44 Unit-Pruefungen** in `src/lib/finanzen/` gruen (13 neue): Tagessummen,
  verlustfreie Teilung eines Zeitraums, der Satz je Termin aus einem geladenen
  Fenster, Termine ohne Satz
- **Die vollstaendige Vitest-Suite gruen** (1851 Pruefungen in 137 Dateien,
  nachgemessen am 2026-12-09), darunter
  `tests/markup-verschachtelung.test.ts` — die Pruefung, die PROJ-109 zu spaet
  erwischt hat. Ein `span` um ein `Badge` in der Kategorienverwaltung war beim
  Schreiben entstanden und ist behoben; die Textsuche findet ihn bei
  verschachtelten `span` nicht, also war Hinsehen noetig
- `npm run build` und `npm run lint` ohne Befund; die drei neuen Adressen
  stehen im Build
- **35 von 35 Datenbankpruefungen gruen** in
  `tests/PROJ-110-finanzueberblick-db.test.ts` (fuenf neue fuer die
  Tagessummen: Rechte, Gleichheit mit der Ansicht nach Art, Hinweiszeilen
  draussen, Tageszuordnung, verlustfreie Teilung)

### Was der Betreiber einspielen muss

`supabase/migrations/20261209120000_proj110_einnahmen_je_tag.sql` —
**eingespielt in Test und Produktion am 2026-12-09.** Sie legt nur eine
Funktion an und aendert keine Tabelle.

Damit sind alle drei Migrationen von PROJ-110 in beiden Datenbanken, und die
35 Datenbankpruefungen laufen gruen. Der Bereich ist bereit fuer `/qa`.

## QA Test Results

**Geprüft:** 2026-12-09
**Umgebung:** Testdatenbank (eigenes Supabase-Projekt), Dev-Server auf `http://localhost:3100` mit `.env.test`
**Profile:** chromium (Desktop Chrome) und Mobile Safari (iPhone 13, 390 px)
**Prüfer:** QA (Claude)

### Wie geprüft wurde

Drei Ebenen, weil dieses Feature seine Wahrheit an drei Stellen hat:

| Ebene | Was sie beweist | Umfang |
|-------|-----------------|--------|
| Datenbank — `tests/PROJ-110-finanzueberblick-db.test.ts` | Die Einnahmenrechnung selbst und die Rechte an den vier neuen Tabellen | 50 Tests |
| Bibliothek — `src/lib/finanzen/*.test.ts` | Termine, Sätze, Fälligkeiten, Zusammenfassungen und die Fehlerwege | 44 Tests |
| Oberfläche — `tests/PROJ-110-finanzueberblick.spec.ts` | Der Weg, den der Betreiber wirklich geht: Menü, Eintragen, Ansehen, Abweisen | 19 Tests je Profil |

Alle Oberflächentests laufen im Modus `serial` unter dem Präfix `E2E110E` und räumen vor **und** nach dem Lauf, mit Zählprüfung auf Reste. Der eingestellte Showgruppen-Beitrag wird vorher gelesen und hinterher zurückgestellt.

### Abnahmekriterien

**33 Kriterien: 32 erfüllt, 1 mit Befund.**

#### Einnahmen erfassen — 8/8
- [x] Lastschrift zählt brutto am `invoice_date` in „Abos (Lastschrift)" → DB „zählt die Lastschrift am Rechnungsdatum", Oberfläche über die Zeile `einnahme-lastschrift`
- [x] Rechnung an einem Ticket zählt bei „Tickets" → DB „führt ein Ticket getrennt von den Abos"
- [x] Rückbuchung mindert am `bounced_at`, auch über die Zeitraumgrenze → DB „zieht jede Rückbuchung am Tag der Rückbuchung ab", dazu die beiden Nachbarfälle (nachträglich bezahlt samt Mahngebühr; abgeschrieben)
- [x] Barzahlung zählt am `paid_on` → DB „zählt die Barzahlung an ihrem Zahltag"
- [x] Showgruppen-Haken zählt mit festgeschriebenem Betrag innerhalb der Barzahlung → DB „zählt einen Haken erst, wenn er einen Betrag hat", Oberfläche „hält den Beitrag der Showgruppe fest"
- [x] Verrechnetes Guthaben mindert **nicht** und steht nur als Hinweis → DB „lässt verrechnetes Guthaben aus der Summe heraus", Bibliothek `fasseArten`
- [x] Zurückgezahlter Storno mindert an seinem Datum → DB „mindert, wenn das Geld zurückgezahlt wurde"
- [x] Storno als Guthaben mindert nicht → DB „mindert nicht, wenn daraus Guthaben wurde"

#### Ausgaben am Kurs — 4/5
- [x] 25 € Miete und 60 € Honorar × 4 Termine = 100 € / 240 € → Oberfläche „rechnet Miete und Honorar aus den Terminen des Kurses"
- [x] Ferientermin kostet nichts → Oberfläche „lässt einen Ferientermin nichts kosten" (eigener Ferieneintrag auf dem dritten Montag)
- [x] Kursende schneidet die Termine ab → Oberfläche „zählt nur die Termine bis zum Kursende"
- [x] „gültig ab" lässt die Zeiträume davor unverändert → DB „weist überlappende Kurskosten ab" und „lässt lückenlos anschließende Kurskosten zu", Bibliothek „nimmt je Termin den Satz, der an diesem Tag galt"
- [x] **BUG-1, behoben am 2026-12-09:** Ein Kurs ohne hinterlegte Kosten ist gekennzeichnet, und Miete und Honorar stehen als „—" — die **Ergebnis**-Spalte zeigte trotzdem eine Zahl und behauptete damit genau den Gewinn, den der Hinweis verhindern sollte. Sie zeigt jetzt ebenfalls einen Strich, und die Zeile steht oben statt am profitabelsten Ende

#### Einzelposten — 5/5
- [x] Einmalige Ausgabe zählt an ihrem Datum → Oberfläche „trägt eine einmalige und eine monatliche Ausgabe ein" und „zeigt Einnahmen, Ausgaben und Ergebnis für den Zeitraum"
- [x] Monatlicher Posten zählt in jedem Monat seiner Gültigkeit → Oberfläche „zählt einen monatlichen Posten in jedem Monat seiner Gültigkeit" (dreimal über drei Monate)
- [x] Beendeter Posten zählt nach dem Ende nicht mehr → Bibliothek „zählt einen beendeten Posten nach dem Ende nicht mehr"
- [x] Fälligkeitstag außerhalb des Zeitraums → Posten zählt nicht → Oberfläche „zählt einen Posten nicht, wenn sein Fälligkeitstag nicht im Zeitraum liegt", Bibliothek gleichnamig
- [x] Regel ist in der Liste als Regel mit Gültigkeit erkennbar → Oberfläche (Ausgabenseite: Regeln zuerst, Einmalige danach)

#### Kategorien — 3/3
- [x] Neue Kategorie steht beim Eintragen zur Wahl → Oberfläche „legt zwei Kategorien an und stellt sie beim Eintragen zur Wahl"
- [x] Verwendete Kategorie lässt sich nur stilllegen → DB „lässt eine Kategorie nicht löschen, nur stilllegen"
- [x] Stillgelegte Kategorie verschwindet aus der Auswahl, bleibt in alten Zeiträumen sichtbar → Oberfläche „stellt eine stillgelegte Kategorie nicht mehr zur Wahl, zeigt sie aber weiter"

#### Die Umsatz-Kachel auf `/admin` — 4/4
- [x] Kachel zeigt die vollständige Einnahme, darunter Lastschrift und Barzahlung getrennt → Bibliothek „summiert die Arten und bildet die zwei Zahlen der Kachel", Oberfläche „nennt auf dem Dashboard denselben Betrag wie der Überblick"
- [x] Showgruppen-Beitrag steckt in der Barzahlung → DB-Verteilungstests, Bibliothek `fasseArten`
- [x] Der Verlauf folgt derselben Rechnung → DB „ergibt in der Summe dieselbe Zahl wie die Ansicht nach Art", „ordnet jeden Betrag demselben Tag zu wie die Ansicht nach Art", „lässt die Hinweiszeilen draußen"
- [x] Kachel und Finanzüberblick nennen für denselben Zeitraum denselben Betrag → Oberfläche „nennt auf dem Dashboard denselben Betrag wie der Überblick" (liest beide Zahlen und vergleicht sie)

#### Die Ansicht — 8/8
- [x] Einnahmen je Art, Ausgaben je Kategorie, beide Summen und die Differenz → Oberfläche „zeigt Einnahmen, Ausgaben und Ergebnis für den Zeitraum" (drei Kacheln, drei Bereiche, eigene Kategorienzeilen)
- [x] Flatrate verteilt sich gleichmäßig auf die eingetragenen Kurse → DB „verliert bei der Verteilung keinen Cent" und „teilt einen unteilbaren Betrag cent-genau auf drei Kurse"
- [x] Flatrate ohne Kursplatz steht unter „nicht zugeordnet" und fehlt nicht in der Summe → DB „nennt einen Flatrate-Beitrag ohne Kursplatz getrennt", Bibliothek `fasseKurse`
- [x] Tickets und Showgruppe stehen unter „nicht kursbezogen" → DB „ordnet eine Ticketeinnahme keinem Kurs zu"
- [x] Zeitraumwechsel ändert Summen, Verlauf und Kursliste → Oberfläche „wechselt den Zeitraum über den Filter"
- [x] Leerzustand statt eines Ergebnisses von 0 € → nur in der Bibliothek beweisbar, siehe unten
- [x] Fehlermeldung statt einer zu niedrigen Zahl → Bibliothek „wirft bei einem Lesefehler, statt eine leere Summe zurückzugeben" (je Ladefunktion), siehe unten
- [x] Lehrkraft wird abgewiesen → Oberfläche „weist eine Lehrkraft ab", DB „weist eine Lehrkraft ab" (dreimal, je Funktion)

#### Zwei Dinge, die die Oberfläche nicht beweisen kann

**Der Leerzustand.** 27 Kurse im Bestand haben einen Wochenplan ohne `runs_from`; `occurrencesBetween` findet damit in **jedem** Fenster Termine. Ein Zeitraum ohne jede Zeile ist in dieser Datenbank nicht herstellbar, ohne fremde Daten anzufassen — und eine systemweit leere Lage darf ein Test ohnehin nicht behaupten. Geprüft ist der Leerzustand deshalb über die Bibliothek („ist ohne Posten null", „gibt bei einem leeren Zeitraum Nullen zurück") und über die Kursliste, die ihren eigenen leeren Fall selbst formuliert.

**Die Fehlermeldung.** Ein echter Lesefehler lässt sich in der laufenden App nicht erzwingen, ohne die Datenbank zu beschädigen. Belegt ist er doppelt: die Bibliothek wirft in jeder Ladefunktion statt eine leere Summe zu liefern, und im Lauf der Lehrkraft erscheint im Server-Log genau die erwartete Zeile `Die Einnahmen je Kurs konnten nicht geladen werden` — das zeigt zugleich, dass zwei unabhängige Schlösser greifen (Seitenwache **und** Datenbankfunktion).

### Edge Cases

| Edge Case | Ergebnis |
|-----------|----------|
| Kurs ohne hinterlegte Kosten | **BUG-1** — Kennzeichnung und Striche stimmen, die Ergebnis-Spalte nicht |
| Rücklastschrift über die Zeitraumgrenze | Erfüllt (DB), die Ansicht erklärt die Kassensicht im Hinweistext |
| Rechnung ohne `collection_item_id` | Erfüllt — zählt unter „Sonstige Rechnungen" |
| Gutschrift/Storno aus PROJ-46 | Erfüllt — mindert nur bei `refunded_externally` |
| Doppelte Minderung (beide Fallen) | Erfüllt — beide laufen als Hinweis mit `zaehlt = false` |
| Flatrate mit Kursen in verschiedenen Zeiträumen | Erfüllt — DB „verteilt nach der Belegung am Zahlungstag, nicht nach der von heute" |
| Kurs mit mehreren Terminen pro Woche | **Gegenstandslos:** `course_schedule.course_id` ist `unique`, ein Kurs hat genau einen Wochentag. Der Edge Case kann nicht eintreten und sollte aus der Spezifikation gestrichen werden |
| Zeitraum in der Zukunft | Erfüllt — Oberfläche „zeigt für einen Zeitraum in der Zukunft keinen Vergleich" |
| Stillgelegte Kategorie mit alten Ausgaben | Erfüllt — Oberfläche, Kategorie verschwindet aus der Auswahl und bleibt in der Aufschlüsselung |
| Showgruppen-Haken aus der Zeit vor dem Feature | Erfüllt — DB „füllt die Haken ohne Betrag mit dem eingestellten Beitrag" und „trägt fehlende Beträge nur mit eingestelltem Beitrag nach" |
| Kurs gelöscht, Ausgaben bleiben | **BUG-3 im QA-Lauf** — die Migration hatte `on delete cascade`, die Spezifikation verlangt das Gegenteil. Behoben am 2026-12-09 (`on delete set null` mit festgehaltenem Kursnamen); die Aufzeichnung bleibt, die Summe des vergangenen Monats lässt sich nicht retten. Siehe „BUG-3 — die Kostenzeile überlebt den Kurs“ |

### Security Audit (Red Team)

Keine Funde.

- [x] **Anmeldung:** Ohne Anmeldung führt jede der drei Adressen zur Anmeldeseite (Oberfläche „weist einen nicht angemeldeten Besucher zur Anmeldung")
- [x] **Rechte, erste Stufe:** Alle 9 Server Actions des Features rufen `requireAdmin()` — nachgezählt, 9 von 9
- [x] **Rechte, zweite Stufe:** RLS auf allen vier neuen Tabellen, je Rolle geprüft — 15 Tests über `expense_categories`, `course_costs`, `expenses`, `show_group_settings` × Admin/Lehrkraft/Anonym, dazu drei Schreibversuche einer Lehrkraft, alle abgewiesen
- [x] **Rechte, dritte Stufe:** Die drei Datenbankfunktionen prüfen selbst auf `current_role() = 'admin'`; `finanz_zahlungsstrom_intern` ist von außen überhaupt nicht aufrufbar (DB „macht den Zahlungsstrom selbst nicht aufrufbar")
- [x] **Honorare bleiben verborgen:** Eine Lehrkraft kommt weder an die Seite noch an die Funktionen noch an die Tabellen
- [x] **Einbettung von Markup:** `<img src=x onerror=alert(1)>` als Kategoriename bleibt Text — in der Liste **und** in der Auswahl. Kein Element mit `src="x"` im Dokument, und kein Dialog ging auf (der direkte Beweis, dass nichts ausgeführt wurde)
- [x] **Keine personenbezogenen Daten:** Die Seite zeigt Summen, Kategorien und Kursnamen. Kein Kundenname, keine E-Mail-Adresse, keine IBAN — auch nicht in den Antworten der Datenbankfunktionen, die nur Summen und Kurs-IDs zurückgeben
- [x] **Kein Service-Key, kein `dangerouslySetInnerHTML`** in den neuen Dateien — beides nachgesucht
- [x] **Eingabegrenzen in der Datenbank:** Fälligkeitstag über 28 abgewiesen, monatlicher Posten ohne Fälligkeitstag abgewiesen, einmaliger Posten mit Gültigkeit abgewiesen, überlappende Kurskosten abgewiesen

### Regression

- [x] Vollständige Vitest-Suite: **1851 Tests in 137 Dateien** grün (nach den Änderungen an `/admin` und `/admin/showgruppe`; der Lauf vom 2026-12-09)
- [x] Die Navigationsprüfung aus PROJ-17 bleibt grün, obwohl ein Punkt dazugekommen ist
- [x] Dashboard und Verlauf rechnen nach dem Umbau dieselbe Zahl wie der neue Bereich — das ist der Zweck des Features und ist eigens geprüft

### Bugs Found

#### BUG-1 — Die Ergebnis-Spalte macht aus einem Kurs ohne Kosten einen Gewinn
**Schwere:** Medium
**Ort:** [kursliste.tsx:120](../src/components/admin/finanzen/kursliste.tsx#L120), Sortierung in [kursliste.tsx:50-52](../src/components/admin/finanzen/kursliste.tsx#L50-L52)

**Schritte:**
1. Einen Kurs mit Terminen und Einnahmen im Zeitraum ohne hinterlegte Kurskosten lassen
2. `/admin/finanzen` für diesen Zeitraum öffnen
3. Die Zeile des Kurses in der Liste „Je Kurs" ansehen

**Erwartet:** Was in Miete und Honorar steht, steht auch im Ergebnis: ein „—". Die Spezifikation verlangt ausdrücklich „kein stilles 0 €", und der Hinweis an der Zeile sagt, dass die Kosten fehlen.
**Tatsächlich:** Miete und Honorar zeigen „—", das Ergebnis zeigt den vollen Einnahmebetrag. Die Zeile liest sich als reiner Gewinn.

**Erschwerend:** Die Liste sortiert aufsteigend nach Ergebnis — „das schlechteste Ergebnis steht oben". Ein Kurs ohne Sätze landet damit am profitabelsten Ende und steht genau dort, wo der Betreiber nach seinen besten Kursen sucht. Dieselbe Ursache trifft die Fußzeile: die Summe Ergebnis rechnet diese Kurse als kostenlos mit.

**Hinweis:** Der Oberflächentest „kennzeichnet einen Kurs ohne hinterlegte Kosten statt 0 € zu zeigen" ist grün — er prüft den Hinweis und die beiden Striche, nicht die Ergebnis-Spalte. Beim Beheben gehört eine Zusicherung für diese Zelle dazu.

**Behoben am 2026-12-09** — siehe „Behebung der QA-Befunde“ unten.

#### BUG-2 — „Laufender Monat" lässt alte Datumswerte in den Feldern stehen
**Schwere:** Medium — **bestehender Fehler, nicht von PROJ-110 verursacht** (seit PROJ-17, `f49a7e7`, 2026-08-18)
**Ort:** [period-filter.tsx:20-21](../src/components/admin/analytics/period-filter.tsx#L20-L21) und [period-filter.tsx:33-36](../src/components/admin/analytics/period-filter.tsx#L33-L36)

**Schritte:**
1. `/admin/finanzen` öffnen
2. Von `2023-05-01`, Bis `2023-05-31` eintragen, „Anwenden"
3. „Laufender Monat" klicken

**Erwartet:** Die Seite zeigt den laufenden Monat, und die Felder zeigen ihn auch.
**Tatsächlich:** Die Seite zeigt den laufenden Monat, in den Feldern steht weiter Mai 2023. Wer jetzt „Anwenden" klickt — etwa um nach einem Blick wieder dorthin zurückzukehren, wo er war — springt ungewollt in den Mai 2023 zurück.

**Ursache:** `useState(from)` und `useState(to)` setzen den Entwurf einmal beim Montieren. `resetToCurrentMonth` ruft `router.push(pathname)`, ändert also nur die Adresse; die Komponente bleibt montiert, und die Entwurfswerte bleiben stehen. Es ist der bekannte Fall „Zustand aus Prop initialisiert, dann veraltet" — die Felder bräuchten einen Abgleich auf die Props.

**Reichweite:** Derselbe Filter steckt auf `/admin`, `/admin/barzahlungen`, `/admin/kuendigungen`, `/admin/probestunden` und `/admin/finanzen`. Eine Behebung in `period-filter.tsx` gilt für alle fünf.

**Behoben am 2026-12-09** — siehe „Behebung der QA-Befunde“ unten.

#### BUG-3 — Kurskosten verschwinden mit dem Kurs
**Schwere:** Low
**Ort:** [20261208230000_proj110_finanzueberblick.sql:78](../supabase/migrations/20261208230000_proj110_finanzueberblick.sql#L78)

`course_costs.course_id` ist `references public.courses(id) on delete cascade`. Der Edge Case der Spezifikation sagt das Gegenteil: „wird der Kurs entfernt, darf die Vergangenheit nicht verschwinden (kein `on delete cascade` ohne Ersatz)". Wird ein Kurs gelöscht, verschwinden seine Sätze — und ein vergangener Monat rechnet danach ohne diese Kosten, ohne es zu sagen.

**Warum trotzdem Low:** `course_bookings.course_id` und `subscriptions.course_id` sind `on delete restrict`. Ein Kurs mit Buchung oder Abo lässt sich also gar nicht löschen. Betroffen ist nur ein Kurs, den nie jemand gebucht hat — der kann aber durchaus Termine und damit Miete gekostet haben.

**Zur Behebung** wäre zu entscheiden, was an die Stelle des Löschens tritt: `on delete restrict` (dann lässt sich ein Kurs mit Sätzen nicht mehr löschen) oder ein `on delete set null` mit festgehaltenem Kursnamen an der Kostenzeile. Das ist eine Produktentscheidung und gehört vor die Migration — das sieht die Hausregel für Schemaänderungen so vor.

### Prüfzahlen

| Suite | Tests |
|-------|-------|
| Datenbank (`tests/PROJ-110-finanzueberblick-db.test.ts`) | 50 |
| Bibliothek (`src/lib/finanzen`, 4 Dateien) | 44 |
| Oberfläche (`tests/PROJ-110-finanzueberblick.spec.ts`, 2 Profile) | 38 (19 × 2) |
| **Summe für PROJ-110** | **132** |

### Bewertung

**Nicht blockierend für die Auslieferung — aber BUG-1 sollte vorher weg.**

Kein Critical, kein High. Die Rechnung selbst stimmt an jeder geprüften Stelle, und die Rechte halten dreifach. BUG-1 ist formal nur Medium, trifft aber genau die Frage, für die der Betreiber diesen Bereich geöffnet hat — „trägt sich dieser Kurs?" — und beantwortet sie für einen Kurs ohne hinterlegte Kosten falsch, und zwar zu optimistisch. Das ist eine halbe Stunde Arbeit und nimmt dem Bereich die einzige Zahl, der man nicht glauben darf.

BUG-2 ist älter als dieses Feature und betrifft fünf Seiten; er gehört in einen eigenen Durchgang. BUG-3 ist eine Entscheidung, nicht ein Handgriff.

**Status am Ende des QA-Laufs:** **In Review**, bis über BUG-1 entschieden ist.

**Nachtrag 2026-12-09:** Der Betreiber hat BUG-1 und BUG-2 beheben lassen, BUG-3
nimmt er sich danach vor. Beide Behebungen sind geprüft — 38 von 38
Oberflächentests über beide Profile grün, 1851 Vitest-Prüfungen grün. Damit ist
kein Critical, kein High und kein Medium mehr offen: Status **Approved**. Siehe
„Behebung der QA-Befunde“ unten.

## Behebung der QA-Befunde

**Am 2026-12-09, nach dem QA-Lauf.** Entscheidung des Betreibers: BUG-1 und
BUG-2 zuerst, BUG-3 nach dem Commit. Alle drei sind inzwischen behoben; die
Behebung von BUG-3 wartet noch auf ihre Migration (siehe unten).

### BUG-1 — kein Ergebnis ohne Kosten

Drei Handgriffe in `src/components/admin/finanzen/kursliste.tsx`, alle an einer
Bedingung: `termineOhneSatz > 0`. Das ist genauer als „kein Satz hinterlegt“ —
es trifft auch den halben Fall, in dem ein Kurs Sätze hat, aber nicht für jeden
Termin des Zeitraums, und es trifft **nicht** den Kurs ohne Termine im Fenster,
bei dem nichts fehlt.

1. **Die Ergebnis-Spalte zeigt „—“**, wo Kosten fehlen — dasselbe Zeichen wie
   Miete und Honorar in derselben Zeile. Eine Zahl dort behauptete den Gewinn,
   den der Hinweis an der Zeile gerade verneint.
2. **Solche Zeilen stehen oben**, noch vor dem schlechtesten Ergebnis. Vorher
   sortierte allein das Ergebnis, und ein Kurs ohne Kosten landete am
   profitabelsten Ende — genau dort, wo der Betreiber nach seinen besten Kursen
   sucht. Die Beschreibung der Karte sagt die Regel jetzt mit.
3. **Die Summenzeile sagt selbst, dass sie zu gut ist:** ein Hinweis unter der
   Tabelle nennt die Zahl der Termine ohne Satz und verlinkt die Kurskosten —
   im selben Ton wie der Hinweis, den die Ausgabenkarte schon hatte.

Die Zahlen daneben bleiben unberührt: Einnahmen, Miete und Honorar sind
Tatsachen und werden weiter gezeigt. Offen bleibt allein, was ohne die Sätze
offen ist.

### BUG-2 — die Felder zeigen, was die Seite zeigt

Der naheliegende Weg wäre ein `useEffect`, der die Felder auf die Props
nachzieht. Den verbietet die Lint-Regel `react-hooks/set-state-in-effect` im
Projekt, und zu Recht: Ein Zustand, der einem Prop nachläuft, ist ein Zustand zu
viel.

Stattdessen ein Schlüssel. `PeriodFilter` ist jetzt eine Hülle, die die Felder
mit `key={`${from}|${to}`}` rendert — wechselt der Zeitraum, legt React die
Felder neu an, und der Entwurf ist weg. Das ist der React-eigene Weg, Zustand
bei einem Wechsel zu verwerfen, und er kommt ohne Änderung an den **fünf**
Aufrufstellen aus: `/admin`, `/admin/barzahlungen`, `/admin/kuendigungen`,
`/admin/probestunden` und `/admin/finanzen` haben den Fehler damit alle
verloren, auch der, auf dem er seit PROJ-17 saß.

Nebenwirkung, gewollt: Auch eine halbe Eingabe, die niemand abgeschickt hat,
verschwindet beim Zeitraumwechsel. Sie wäre sonst die nächste Falle derselben
Art.

### Was die Behebung absichert

| Prüfung | Was sie festhält |
|---------|------------------|
| `src/components/admin/analytics/period-filter.test.tsx` (6 Tests, **neu**) | Die Felder folgen einem Zeitraumwechsel ohne Neumontage, eine nicht abgeschickte Eingabe wird verworfen, „Laufender Monat“ erscheint nur bei eigenem Zeitraum, das verdrehte Datum meldet und schickt nichts ab |
| `tests/PROJ-110-finanzueberblick.spec.ts` → „kennzeichnet einen Kurs ohne hinterlegte Kosten“ | Die Ergebnis-Zelle ist ein Strich, der Hinweis unter der Tabelle ist da, und die Zeile steht **über** dem Kurs mit Sätzen |
| `tests/PROJ-110-finanzueberblick.spec.ts` → „wechselt den Zeitraum über den Filter“ | Nach „Laufender Monat“ stehen in den Feldern der erste und der letzte Tag des laufenden Monats |

Die Prüfzahlen für PROJ-110 steigen damit auf **138**: 50 Datenbank, 50
Bibliothek und Komponente (44 + 6 neue), 38 Oberfläche (19 je Profil).

### BUG-3 — die Kostenzeile überlebt den Kurs

**Entscheidung des Betreibers (2026-12-09):** Die Kostenzeile bleibt und hält
den Kursnamen fest. Nicht `on delete restrict` — ein Kurs, den nie jemand
gebucht hat, soll löschbar bleiben.

Migration `20261209180000_proj110_kurskosten_ueberleben_den_kurs.sql`, vier
Stücke:

1. `course_id` ist jetzt `on delete set null` und darf leer sein.
2. Neue Spalte `course_name`. Ein Trigger `before delete on courses` schreibt
   den Namen in die Kostenzeilen, **bevor** der Kurs weg ist — danach wäre er
   nicht mehr zu haben. Deshalb der Trigger und keine zweite Spalte, die
   ständig mitgepflegt wird: Ein Name, der doppelt geführt wird, läuft
   auseinander.
3. `check (course_id is not null or course_name is not null)` — eine Zeile
   weiß immer, zu welchem Kurs sie gehört: über die Verknüpfung, oder über den
   festgehaltenen Namen. Ein Betrag ohne Herkunft kann nicht entstehen.
4. Ein zweiter Trigger, **nur** `before insert`: Leer werden darf `course_id`
   ausschließlich durch das Löschen des Kurses, nie durch eine Eingabe. Nur
   `insert`, weil das `set null` der Fremdschlüsselregel selbst ein Update ist
   und durchkommen muss.

**Was die Behebung kann — und was nicht.** Sie bewahrt die *Aufzeichnung*:
welcher Satz galt, ab wann, bis wann, zu welchem Kurs. Sie bewahrt **nicht** die
*Summe* eines vergangenen Monats. Gerechnet wird je Termin, und die Termine
hängen am Stundenplan des Kurses (`course_schedule`, `on delete cascade`): kein
Kurs, keine Termine; keine Termine, keine Kosten je Termin. Das anders zu lösen
hieße, die Termine mitzuspeichern — gegen den Grundsatz des Features
(„Die Anzeige rechnet, gespeichert wird nur, was eingetragen wurde“) — oder aus
einem gelöschten Kurs selbsttätig Ausgabenposten zu machen. Bei Geld entscheidet
der Betreiber, nicht eine Automatik.

Deshalb **sagt die Oberfläche es**, statt es zu verschweigen. Auf
`/admin/finanzen/kurskosten`:

- Die Sätze eines gelöschten Kurses stehen **unten** in der Liste, mit dem
  Abzeichen „Kurs gelöscht“ und dem festgehaltenen Namen. Gezeigt wird der
  letzte Satz — „heute gültig“ sagt über einen Kurs, den es nicht mehr gibt,
  nichts.
- Ein Hinweis darüber nennt die Zahl und den Grund: Die Zeilen bleiben als
  Aufzeichnung, in die Summen gehen sie nicht mehr ein, weil die Termine mit dem
  Kurs verschwunden sind — und verlinkt die Ausgaben für den Fall, dass der
  Betrag weiter in der Summe stehen soll.
- Eintragen lässt sich an so einer Zeile nichts; die Schaltfläche heißt
  „Sätze ansehen“, und im Dialog fehlt das Formular. Entfernen geht — das
  ist der Weg, aufzuräumen, wenn die Aufzeichnung nicht mehr gebraucht wird.
- Zähler und Arbeitsliste lassen gelöschte Kurse aus: „Kosten fehlen“ ist
  eine Aufforderung, und an einem Kurs, den es nicht mehr gibt, wäre sie
  unerfüllbar.

In der Bibliothek ist der gefährliche Punkt `ladeKostensaetze`: Eine Zeile ohne
`course_id` hätte unter einem leeren Schlüssel in der Karte gelegen — dort
würde sie niemand finden und niemand vermissen. Die Verteilung steckt jetzt in
einer eigenen, geprüften Funktion `teileKostensaetze`, und der Typ der
Rückgabe (`{ jeKurs, geloescht }`) zwingt jede Aufrufstelle, sich zu beiden
Fällen zu äußern.

Nebenwirkung, gewollt: Der Dialog schließt, wenn seine Zeile aus der Liste
verschwindet. Vorher fiel er auf den Stand von vorhin zurück — und hätte nach
dem Entfernen der letzten Aufzeichnung einen Satz gezeigt, den es nicht mehr
gibt.

### Was die Behebung von BUG-3 absichert

| Prüfung | Was sie festhält |
|---------|------------------|
| `src/lib/finanzen/laden.test.ts` → `teileKostensaetze` (6 Tests, **neu**) | Eine Zeile ohne Kurs landet **nicht** in der Karte, sondern als eigene Gruppe unter ihrem festgehaltenen Namen; mehrere Sätze desselben Kurses bleiben zusammen; zwei gelöschte Kurse bleiben getrennt |
| `src/components/admin/finanzen/kurskosten-manager.test.tsx` (4 Tests, **neu**) | Abzeichen und Hinweis sind da, Eintragen ist es nicht, und ohne gelöschte Kurse schweigt die Seite |
| `tests/PROJ-110-finanzueberblick-db.test.ts` → „Kurskosten, wenn der Kurs geloescht wird“ (4 Tests, **neu**) | Die Zeile bleibt, der Name ist festgehalten, die Beträge sind unverändert; eine neue Zeile ohne Kurs wird abgewiesen; die Verknüpfung lässt sich nicht ohne Namen leeren |
| `tests/PROJ-110-finanzueberblick.spec.ts` → „behält die Kostensätze eines gelöschten Kurses“ (1 Test, **neu**) | Der ganze Weg: Satz eintragen, Kurs löschen, Zeile mit Namen und Abzeichen wiederfinden, Hinweis lesen, kein Formular, entfernen lässt sich sie |

Die Prüfzahlen steigen damit auf **154**: 54 Datenbank (50 + 4), 60 Bibliothek
und Komponente (50 + 6 + 4), 40 Oberfläche (20 je Profil).

**Alles grün** — der Betreiber hat die Migration am 2026-12-09 in die
Testdatenbank eingespielt, danach gelaufen (Vitest zuerst, dann Playwright: die
Datenbankprüfungen erneuern den TOTP-Faktor und entziehen Playwright sonst den
Schlüssel):

| Lauf | Ergebnis |
|------|----------|
| `src/` — Bibliothek und Komponenten | 1375 Prüfungen in 103 Dateien, die 10 neuen eingeschlossen |
| `tests/PROJ-110-finanzueberblick-db.test.ts` | 54 von 54, die 4 neuen eingeschlossen |
| `tests/PROJ-110-finanzueberblick.spec.ts`, ganze Datei, beide Profile | 40 von 40 (17,5 min) |
| Lint und Build | durch |

Dass die neuen Prüfungen wirklich an der Migration hängen, ist belegt: Gegen die
Testdatenbank **vor** dem Einspielen schlugen sie mit genau der erwarteten
Meldung fehl (`Could not find the 'course_name' column`). Eine Prüfung, die auch
ohne die Migration grün wäre, hätte nichts über sie gesagt.

Die Aufräumung der Oberflächenprüfungen musste mitwachsen: Eine verwaiste
Kostenzeile hängt an keiner Kurs-Kennung mehr und wäre von `raeumeAuf()` nicht
gefunden worden — sie löscht jetzt zuerst über `course_name` und sieht danach
nach, dass keine stehengeblieben ist.

**Reihenfolge beim Ausliefern:** Migration zuerst, Code danach. Die
Kurskostenseite liest `course_name` mit — steht der Code vor der Migration in
der Produktion, zeigt `/admin/finanzen/kurskosten` ihren Fehlerhinweis statt der
Liste.

## Deployment

**Stand:** `db5c4b9` — **Deploy:** `dpl_Gyqidhzhn3WZKzGcdpuPhm53i2LN`, 2026-12-09
12:15 (Wien), Bauzeit 55 s. Tag `v1.110.0-PROJ-110`. Der Bereich liegt unter
`https://app.viennasalsastudio.at/admin/finanzen`, die beiden Pflegeseiten
unter `/admin/finanzen/kurskosten` und `/admin/finanzen/ausgaben`.

Wie bei PROJ-109 über die **Git-Anbindung**: Der Push auf `main` hat den Deploy
von selbst ausgelöst. Alle vier Aliasse zeigen auf diesen Deploy,
`viennasalsastudio-git-main-…` eingeschlossen — der Beleg, dass es ein echter
Git-Deploy war und kein CLI-Wurf.

Die Reihenfolge stimmte auch hier: Alle **drei** Migrationen waren vor dem
Deploy eingespielt (Betreiber, Test **und** Produktion; die dritte am
2026-12-09). Datenbank zuerst, Code danach — sonst hätte die Seite
`finanz_einnahmen_je_tag` aufgerufen, bevor es die Funktion gibt.

### Nachgeprüft gegen die Produktion
- `/` antwortet mit **200**
- `/admin/finanzen`, `/admin/finanzen/kurskosten` und `/admin/finanzen/ausgaben`
  antworten einem anonymen Besucher mit **307** nach `/login?redirect=/admin`.
  Das ist der Beweis, dass die drei Routen wirklich ausgeliefert sind (ein
  fehlender Build hätte 404 ergeben, ein Serverfehler 500) **und** dass die
  Wache greift
- Keine neuen Umgebungsvariablen, also nichts in Vercel nachzutragen
- Lint und Build liefen vor dem Push lokal durch; neun Commits, ausschließlich
  PROJ-110

**Was von hier aus nicht geprüft werden kann:** Die Ansicht selbst. Dafür wäre
eine Anmeldung in der Produktion nötig, und Produktionsdaten bleiben außerhalb
der Konversation (CLAUDE.md). Der erste Blick in den Bereich gehört dem
Betreiber — am aussagekräftigsten der Vergleich der Kachel auf `/admin` mit der
Einnahmensumme im Finanzüberblick für denselben Zeitraum: Dieselbe Zahl ist der
Beleg, dass die eine Rechnung wirklich eine ist.

### Nachlieferung: die Behebung von BUG-3

**Stand:** `736fc41` — **Deploy:** `dpl_137zzmsxUi4QKGqYVAVp9JQKSJAw`,
2026-12-09 16:30 (Wien), Bauzeit 57 s. Tag `v1.110.1-PROJ-110`.

Die vierte Migration
(`20261209180000_proj110_kurskosten_ueberleben_den_kurs.sql`) hat der Betreiber
**vor** dem Push eingespielt, erst in der Testdatenbank (dort liefen danach alle
Prüfungen grün), dann in der Produktion. Diese Reihenfolge war hier nicht
Formsache: Die Kurskostenseite liest `course_name` mit und hätte vor der
Migration ihren Fehlerhinweis statt der Liste gezeigt.

Wieder über die Git-Anbindung — alle vier Aliasse zeigen auf diesen Deploy,
`viennasalsastudio-git-main-…` eingeschlossen.

Nachgeprüft gegen die Produktion: `/` antwortet **200**, die drei Finanzrouten
antworten einem anonymen Besucher **307** nach `/login?redirect=/admin`. Das
belegt, dass die Routen ausgeliefert sind und die Wache greift — **nicht**, dass
die Kurskostenseite rendert: Dafür wäre eine Anmeldung in der Produktion nötig.
Der Blick auf `/admin/finanzen/kurskosten` gehört dem Betreiber; steht die Liste
da und nicht der Fehlerhinweis, ist die Migration angekommen.

### Noch offen
- Der gegenstandslose Edge Case „Kurs mit mehreren Terminen pro Woche“
  gehört beim nächsten Durchgang aus der Spezifikation gestrichen
  (`course_schedule.course_id` ist `unique`)
- Die drei offenen Fragen oben (Export, Eingangsbelege, Gasttänzer) bleiben, wie
  verabredet, nach dem ersten Monat im Gebrauch zu beantworten

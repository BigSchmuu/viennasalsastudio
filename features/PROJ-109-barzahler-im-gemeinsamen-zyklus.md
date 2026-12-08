# PROJ-109: Barzahler im gemeinsamen Zyklus — getrennter Block, Zahlungsvermerk, Austragen

## Status: Deployed
**Created:** 2026-12-08
**Last Updated:** 2026-12-08

## Dependencies
- Requires: PROJ-107 (Gemeinsame Zahlungszyklen) — `billing_cycles` **ist** ab hier auch der Barzahler-Zyklus
- Requires: PROJ-98 (Zahlungszyklen bei den Barzahlern) — Archiv, Zuordnung Zahlung → Zeitraum
- Requires: PROJ-99 (Barzahler-Auswahl) — die Gruppe „Im vorigen Zyklus" mit Betragsvorschlag
- Requires: PROJ-50 (Kursplätze und Lesestellen) — `course_members`, `get_course_participants`
- Requires: PROJ-82/85/95 (Barzahler von Hand eintragen) — die Gegenrichtung zum Austragen
- Schließt: die offene Frage aus PROJ-107, ob die Barzahler-Zyklen dieselben werden

## Problemstellung

Die Anwesenheitsliste der Lehrer-Kursseite weiß nichts über Geld.
`get_course_participants` liefert Kursplätze und Buchungen, ohne Rücksicht auf
Zahlungsart oder Zahlungsstand. Ein Barzahler steht dort wie jemand mit
Lastschrift, und die Barzahler-Liste darunter ist eine zweite, getrennte Welt.

Dazu kommt, dass beide Welten verschiedene Zyklen hatten. Die Barzahler liefen
auf `cash_cycles`: Der laufende Zyklus war „alles nach dem letzten Abschluss",
und beim Abschließen verließ die Liste **nur**, wer bis zum gewählten Enddatum
voll bezahlt hatte. Die gemeinsamen Zyklen aus PROJ-107 (`billing_cycles`, ab
30.11.2026) waren davon unabhängig.

Was der Betreiber im Betrieb sah: Nach dem Abschluss zum 29.11. enthielt die
Barzahler-Liste nur noch die **Schuldner** — wer bezahlt hatte, war von ihr
verschwunden. In der Anwesenheitsliste standen aber weiter alle. Die Lehrkraft
sieht also zwanzig Namen zum Abhaken und darunter eine Liste mit drei und kann
nicht erkennen, welche der zwanzig überhaupt bar zahlen, geschweige denn, wer
seit zwei Zyklen nichts gezahlt hat.

## User Stories

- Als **Lehrkraft** will ich auf der Kursseite auf einen Blick sehen, wer bar
  zahlt, damit ich nach der Stunde bei den Richtigen kassiere und niemanden
  übergehe.
- Als **Lehrkraft** will ich am Namen erkennen, wenn jemand im laufenden und
  im vorigen Zyklus nichts gezahlt hat, damit ich ihn anspreche, bevor daraus
  zwei Monate werden.
- Als **Lehrkraft** will ich jemanden, der nicht weitermacht, in einem Griff
  austragen können, damit er nicht Zyklus für Zyklus auf meinem Zettel bleibt.
- Als **Betreiber** will ich, dass Barzahler für denselben Zeitraum zahlen wie
  alle anderen, damit ich nicht zwei Zyklusbegriffe im Kopf halten muss.
- Als **Betreiber** will ich die Beträge weiter von Hand bestimmen, damit keine
  Automatik ein Soll ausrechnet, das ich nicht entschieden habe.

## Umfang

1. **Die Anwesenheitsliste bekommt zwei Blöcke** — „Lastschrift" und
   „Barzahler" — in derselben Matrix, mit demselben Abhaken an derselben
   Stelle.
2. **Ein Zahlungsvermerk am Barzahler-Namen**, abgeleitet aus den gemeinsamen
   Zyklen.
3. **Die Barzahler-Zyklen werden die gemeinsamen Zyklen.** Der laufende Zyklus
   ist der laufende `billing_cycles`-Eintrag, nicht mehr „alles nach dem
   letzten Abschluss".
4. **„Hört auf"** — ein Griff, der den Barzahler-Eintrag entfernt **und** den
   Kursplatz beendet.

## Out of Scope

- **Keine Beträge aus dem Abo ableiten.** Der Betrag kommt weiter von Hand
  (PROJ-84). Das fehlende Mandat sagt nur, *wer* bar zahlt, nie *wie viel*.
- **Keine anteilige Abrechnung** bei Einstieg mitten im Zyklus — voller Beitrag,
  Festlegung aus PROJ-107.
- **Kein Massen-Nachtragen des Stammsatzes.** Entschieden: Die Liste wächst von
  selbst (siehe Produktentscheidungen).
- **Keine zweite Anwesenheitsliste.** Barzahler bleiben in derselben Matrix.
- **Keine Mahnungen, keine Briefe, keine Beträge im Kundenkonto** — der Vermerk
  ist eine Anzeige für die Lehrkraft, kein Vorgang.
- **Keine Änderung an der Verwaltungsübersicht `/admin/barzahlungen`**, außer
  dem, was die Zyklusumstellung unvermeidlich mitnimmt (kein Enddatum mehr zu
  wählen).
- **Kein Zugriff für Kunden.** Niemand sieht im Profil einen Zahlungsvermerk.

## Acceptance Criteria

### Die zwei Blöcke

- [ ] Angenommen ein Kurs hat Teilnehmer mit und ohne Lastschriftmandat, wenn die Lehrkraft die Kursseite öffnet, dann steht die Anwesenheitsliste in zwei beschrifteten Blöcken — „Lastschrift" und „Barzahler" — mit der Anzahl je Block
- [ ] Angenommen ein Teilnehmer hat nie ein SEPA-Mandat erteilt, wenn die Liste geladen wird, dann steht er im Block „Barzahler"
- [ ] Angenommen ein Teilnehmer hatte ein Mandat und hat es widerrufen, wenn die Liste geladen wird, dann steht er im Block „Lastschrift" — er ist kein Barzahler, sondern ein Fall für den Lastschriftlauf (PROJ-105)
- [ ] Angenommen ein Kurs hat ausschließlich Lastschriftkunden, wenn die Lehrkraft die Seite öffnet, dann erscheint keine leere Barzahler-Überschrift, sondern die Liste sieht aus wie bisher
- [ ] Angenommen die Lehrkraft hakt eine Anwesenheit im Barzahler-Block ab, wenn sie speichert, dann wird sie genauso gespeichert wie im Lastschrift-Block — es gibt keine zweite Anwesenheit
- [ ] Angenommen ein Barzahler steht im eigenen Block, wenn Kursgrenze, Auslastung oder Auswertung gerechnet werden, dann zählt er wie jeder andere Teilnehmer (Festlegung aus PROJ-82)

### Der Zahlungsvermerk

- [ ] Angenommen ein Barzahler hat für den laufenden Zyklus einen Eintrag und alles bezahlt, wenn die Liste geladen wird, dann steht bei ihm „bezahlt" ohne Hervorhebung
- [ ] Angenommen er hat einen Eintrag und davon ist etwas offen, wenn die Liste geladen wird, dann steht der offene Betrag bei ihm
- [ ] Angenommen er hat für den laufenden Zyklus **gar keinen** Eintrag, wenn die Liste geladen wird, dann steht bei ihm der milde Hinweis „nichts erfasst" in gedämpfter Farbe — unterscheidbar von einem offenen Betrag
- [ ] Angenommen er hat im laufenden **und** im vorigen gemeinsamen Zyklus keine Zahlung geleistet, wenn die Liste geladen wird, dann trägt er einen hervorgehobenen Vermerk, der beide Zyklen nennt
- [ ] Angenommen er hat im vorigen Zyklus etwas offen gelassen, im laufenden aber gezahlt, wenn die Liste geladen wird, dann steht der Rest aus dem vorigen Zyklus **neben** dem laufenden Stand, nie darin addiert (Festlegung aus PROJ-98)
- [ ] Angenommen es gibt noch keinen vorigen gemeinsamen Zyklus, wenn die Liste geladen wird, dann erscheint kein Zwei-Zyklen-Vermerk, sondern nur der Stand des laufenden
- [ ] Angenommen das Laden der Zahlungsstände scheitert, wenn die Seite gerendert wird, dann sagt die Seite das ausdrücklich und zeigt **keine** Vermerke — eine Liste ohne Vermerke darf nicht wie „alle haben bezahlt" aussehen

### Der gemeinsame Zyklus

- [ ] Angenommen ein neuer gemeinsamer Zyklus beginnt, wenn die Barzahler-Liste geladen wird, dann ist bei jedem Eintrag der Betrag wieder fällig und noch nichts bezahlt — niemand verlässt die Liste von selbst
- [ ] Angenommen ein Zyklus ist zu Ende, wenn der Übergang geschieht, dann steht die vollständige Liste jenes Zyklus im Archiv, so wie es das Abschließen bisher tat
- [ ] Angenommen eine Zahlung fällt auf einen Tag im laufenden Zyklus, wenn der Stand gerechnet wird, dann zählt sie für diesen Zyklus und für keinen anderen — der Zahltag entscheidet, nicht eine Spalte an der Zahlung
- [ ] Angenommen die Verwaltung öffnet `/admin/barzahlungen`, wenn sie den Zyklus abschließen will, dann gibt es kein Enddatum mehr zu wählen, weil das Zyklusende ein Datum aus `billing_cycles` ist
- [ ] Angenommen ein Zyklus ist seit Tagen vorbei und niemand hat die Seite geöffnet, wenn sie dann geöffnet wird, dann ist der Übergang trotzdem vollzogen und das Archiv vollständig

### „Hört auf"

- [ ] Angenommen eine Lehrkraft drückt bei einem Barzahler „Hört auf", wenn sie bestätigt, dann ist sein Barzahler-Eintrag entfernt **und** sein Kursplatz beendet, und er steht nicht mehr in der Anwesenheitsliste
- [ ] Angenommen sie drückt „Hört auf", wenn die Rückfrage erscheint, dann nennt diese beide Folgen ausdrücklich — Platz endet, und der Nächste von der Warteliste bekommt sofort eine Zusage
- [ ] Angenommen der Kurs hat eine Warteliste, wenn jemand ausgetragen wird, dann rückt sie nach wie bei einer abgelehnten Buchung
- [ ] Angenommen an dem Eintrag hängen Zahlungen, wenn er ausgetragen wird, dann bleiben die Zahlungen erhalten und der Zyklus im Archiv unverändert
- [ ] Angenommen jemand ohne Lehrauftrag für diesen Kurs ruft die Aktion auf, wenn sie ausgeführt würde, dann wird sie abgewiesen — die Prüfung steht in der Aktion und in der Datenbank
- [ ] Angenommen ein ausgetragener Mensch kommt doch wieder, wenn die Lehrkraft ihn neu eintragen will, dann geht das über den vorhandenen Weg (PROJ-82/99), mit seinem früheren Betrag als Vorschlag

## Edge Cases

- **Flatrate und Pass:** Ein Flatrater mit Barzahlung hat **einen** Eintrag, steht aber in jedem Kurs, in dem er einen Platz hat. Sein Vermerk erscheint damit in mehreren Kursen gleichzeitig — gewollt: Wer ihn trifft, soll kassieren können. Beim Austragen darf aber nur **dieser** Kursplatz enden, nicht die Flatrate und nicht die anderen Plätze.
- **Gast ohne Abo:** Einmal-Gäste (eigene Liste) sind keine Barzahler im Sinne dieses Specs und erscheinen in keinem der beiden Blöcke.
- **Abo pausiert:** Wer pausiert, schuldet nichts. Er darf keinen Vermerk tragen, der nach Rückstand aussieht.
- **Mandat erst später erteilt:** Wechselt jemand von Bar auf Lastschrift, wandert er beim nächsten Laden in den Lastschrift-Block. Sein offener Rest aus Barzeiten verschwindet damit aus dem Block — er bleibt in der Barzahler-Liste darunter sichtbar.
- **Zyklus ohne Zeile:** Beginnt ein Zyklus, für den in `billing_cycles` keine Zeile steht (Lücke, Vertipper), dann darf die Seite nicht raten. Sie sagt, dass der Zyklus fehlt, und verweist auf `/admin/zyklen`.
- **Zwei Lehrkräfte gleichzeitig:** Tragen zwei denselben Menschen gleichzeitig aus, darf die zweite Aktion nicht mit einem Fehler enden, der wie ein Defekt aussieht — der Zustand ist schon erreicht.
- **Austragen am letzten Tag des Zyklus:** Der Platz endet, aber der offene Betrag jenes Zyklus bleibt im Archiv. Der Mensch verschwindet von der Liste, die Forderung nicht aus der Geschichte.

## Technical Requirements

- **Der Barzahler-Block wird abgeleitet, nicht gepflegt:** aktives Abo, nie ein
  Mandat erteilt (`hatteJeMandat = false`, dieselbe Trennlinie wie
  `beitragOffenOhneMandat` in `src/lib/sepa/ohne-mandat.ts`). Dadurch ist der
  Block vollständig, auch solange der Stammsatz dünn ist.
- **Keine IBAN und kein Mandatsdetail in die Lehrer-Ansicht.** Die Lehrkraft
  darf erfahren *ob* ein Mandat je bestand, nichts darüber hinaus. Der Weg
  führt über eine Datenbankfunktion mit `security definer`, wie
  `get_course_cash_payers`, nicht über Tabellenzugriff.
- **Jede Leseabfrage braucht einen eigenen Fehlerzweig.** Eine abgewiesene
  Abfrage liefert `data: []` ohne Fehler; eine leere Liste darf nie als
  „niemand zahlt bar" durchgehen.
- **Der Übergang zwischen Zyklen muss idempotent sein** und auch dann
  vollständig nachziehen, wenn tagelang niemand die Seite geöffnet hat.
  Ob über einen Cron (Vercel Pro erlaubt minütlich, Zeiten in UTC) oder beim
  ersten Lesen nach der Grenze, entscheidet `/architecture`.
- **`close_cash_cycle(p_ends_on)` verliert seinen Zweck.** Was mit der Funktion,
  mit `nimmZyklusZurueck` und mit der Vorschau geschieht, gehört in den
  technischen Entwurf — hier steht nur: Das Enddatum wird nicht mehr gewählt.
- **Austragen schreibt mit dem Dienstschlüssel**, weil eine Lehrkraft keine Abos
  schreiben darf; die Rechteprüfung steht deshalb in der Aktion **und** in der
  Datenbank (dasselbe Muster wie `legeBarzahlerAn`).

## Open Questions

- [ ] Soll der Betreiber einen Hinweis bekommen, wenn eine **Lehrkraft** jemanden ausgetragen hat? Vorschlag: ja, als Benachrichtigung — ein beendeter Platz und eine verschickte Wartelisten-Zusage sind Vorgänge, die der Betreiber nachvollziehen können sollte. Achtung: `notification_queue.event_type` hat eine CHECK-Liste, eine neue Art braucht eine Migration, sonst scheitert das Einreihen lautlos.
- [x] Wie lautet der Zwei-Zyklen-Vermerk im Wortlaut? → **„offen: 2 Zyklen"**, umgesetzt in `src/lib/barzahlungen/vermerk.ts`. Der Wortlaut steht an genau einer Stelle (`vermerkText`) und ist in `/frontend` noch ohne Folgen zu ändern (2026-12-08).
- [x] Was passiert mit dem Betrag beim Zyklusübergang, wenn der Abo-Preis sich inzwischen geändert hat? → **Die Frage löst sich auf:** Beim Übergang wird am Stammsatz nichts geschrieben. Der eingetragene Betrag bleibt einfach stehen; der Abo-Preis kommt nie vor. Der Betreiber ändert den Betrag, wo er ihn ändern will (2026-12-08).
- [x] Bleibt ein „Zurücknehmen" für einen Zyklusübergang? → **Nein.** `undo_cash_cycle` weist ab, sobald für den Zeitraum ein gemeinsamer Zyklus gilt. Korrekturen laufen über die Einträge (2026-12-08).
- [x] **Aus dem Bauen:** Ein Barzahler mit **kursgebundenem** Abo hat keinen Kursplatz neben dem Abo — der Platz **ist** das Abo. → **Umgesetzt wie vorgeschlagen:** Bei einem Kursabo **eine** Schaltfläche („Austragen — Abo endet heute") mit dem Satz „Das Abo endet damit heute: Bei einem Kursabo ist der Kursplatz das Abo."; die Wahl zwischen „Nur diesen Kurs" und „Hört ganz auf" erscheint nur bei Flatrate und Pass. Der Wortlaut steht in `src/lib/barzahlungen/austragen.ts` und ist dort geprüft (2026-12-08).

## Decision Log

### Product Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Barzahler-Zyklen **sind** die gemeinsamen Zyklen | „Auch sie zahlen für denselben Zeitraum." Schließt die offene Frage aus PROJ-107. Preis bewusst angenommen: Das Abschließen verliert die freie Wahl des Enddatums | 2026-12-08 |
| Zwei Blöcke in **einer** Matrix, nicht zwei Listen | Abhaken bleibt an einer Stelle; die Lehrkraft muss nicht an zwei Orten denken | 2026-12-08 |
| Barzahler wird aus „nie ein Mandat erteilt" abgeleitet | Der Block ist damit vollständig, unabhängig davon, wer schon einen Eintrag hat. Dieselbe Trennlinie, die PROJ-105 schon benutzt | 2026-12-08 |
| Kein Massen-Nachtragen des Stammsatzes — die Liste wächst von selbst | Entscheidung des Betreibers gegen die automatische Wiederherstellung aus dem Archiv. Folge: Solange der Stammsatz dünn ist, tragen viele Barzahler „nichts erfasst" | 2026-12-08 |
| „Kein Eintrag" bekommt einen eigenen, milden Hinweis | Unterscheidbar von einem echten Rückstand; die halbe Liste soll nicht rot werden, während sich der Stammsatz füllt | 2026-12-08 |
| „Hört auf" entfernt Eintrag **und** Kursplatz in einem Griff | Die ursprüngliche Beschwerde war, dass Barzahler in der *Teilnehmerliste* stehen bleiben. Ein Griff, der nur den Betrag wegnimmt, löst das nicht | 2026-12-08 |
| Auch Lehrkräfte dürfen austragen | Sie sind die, die „ich mache nicht weiter" hören. Gegenrichtung zum Anlegen, das sie seit PROJ-82 schon dürfen | 2026-12-08 |
| Die Warteliste rückt sofort nach, auch bei einer Lehrkraft | Wie bei abgelehnten Buchungen. Der Betreiber hat den Einwand gehört — eine irrtümlich gedrückte Taste verschickt eine Zusage, die sich nicht zurücknehmen lässt — und sich dafür entschieden. Gegenmaßnahme: Die Rückfrage nennt diese Folge ausdrücklich | 2026-12-08 |
| Der Schnitt liegt beim 30.11.2026 | Der Betreiber hat den alten Barzahler-Zyklus am 29.11. von Hand abgeschlossen. Der laufende beginnt damit am 30.11. und deckt sich schon heute mit dem gemeinsamen Zyklus — es ist keine Datenoperation nötig | 2026-12-08 |

### Technical Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Eine neue Lesestelle liefert Block und Vermerk in **einer** Antwort | Die Lehrkraft darf die Mandatstabelle nicht lesen — dort stehen IBANs. Eine Funktion mit erweiterten Rechten beantwortet die eine Ja/Nein-Frage, ohne die Tabelle zu öffnen. Drei getrennte Abfragen könnten einander widersprechen und halbe Wahrheiten anzeigen | 2026-12-08 |
| „Wer zahlt bar" wird abgeleitet, nicht gespeichert | Dieselbe Trennlinie, die PROJ-105 schon benutzt: nie ein Mandat erteilt. Ein gespeichertes Merkmal müsste gepflegt werden und wäre beim ersten Vergessen falsch | 2026-12-08 |
| Die Anzeige rechnet aus Zahltagen, das Archiv schreibt nachlaufend | Der Vermerk hängt damit **nicht** daran, dass ein nächtlicher Lauf durchgelaufen ist. Ein verspäteter Lauf kann keinen falschen Vermerk erzeugen — er holt nur die Buchhaltung nach | 2026-12-08 |
| Das Barzahler-Archiv bekommt seine Zyklen künftig von den gemeinsamen Zyklen | Die vorhandene Archivansicht bleibt dadurch unverändert brauchbar, und die alten Archivzeilen bleiben gültig. Nur die Entstehung wechselt: von Hand → automatisch | 2026-12-08 |
| Kein Schreiben beim Zyklusübergang am Stammsatz | Der Eintrag bleibt stehen, nur die Zahlungen eines anderen Zeitraums zählen. Damit entfällt der ganze Übergabe-Schreibvorgang samt seiner Fehlerfälle | 2026-12-08 |
| „Hört auf": Eintrag, Platz **und** Nachrücken in einem Vorgang | Ein halb vollzogener Austritt wäre der schlimmste Zustand. Das Nachrücken war im Entwurf getrennt vorgesehen; beim Bauen zeigte sich, dass `admin_remove_course_membership` (PROJ-50) es im selben Vorgang koppelt. Zwei Antworten auf „was passiert, wenn ein Platz frei wird" wären schlimmer als die gewonnene Trennung — also dem Hausmuster gefolgt | 2026-12-08 |
| Bei einem kursgebundenen Abo endet das Abo **heute** | Der Kursplatz ist dort nicht neben dem Abo, er **ist** das Abo (`course_members` führt es, solange es aktiv ist). Den Platz zu beenden und das Abo stehen zu lassen, ist kein Zustand, den es gibt. Das kostet nichts: Wer kein Mandat hat, hat keinen Einzug, der noch laufen könnte | 2026-12-08 |
| Austragen läuft mit dem Zugang der Lehrkraft, nicht mit dem Dienstschlüssel | Abweichung von der ursprünglichen technischen Anforderung, und zwar in Richtung strenger: Mit dem Dienstschlüssel wäre `auth.uid()` leer und `is_course_teacher(...)` in der Datenbank wirkungslos — der Zaun sähe dann nur noch wie einer aus. Die Funktion ist `security definer` und schreibt trotzdem | 2026-12-08 |
| `betrag_vorher` kommt allein aus dem Archiv, ohne Rückfall auf den heutigen Betrag | Was im vorigen Zyklus geschuldet wurde, weiß nur die Abschrift. Ein Rückfall auf `amount_due` würde jemandem, der erst in diesem Zyklus eingetragen wurde, eine Schuld aus einem Zyklus andichten, in dem er nicht auf der Liste stand. Preis: Nach einem Zyklusende kann der Zwei-Zyklen-Vermerk einen Tag auf den nächtlichen Lauf warten | 2026-12-08 |
| `close_cash_cycle`/`undo_cash_cycle` bleiben stehen und weisen ab | Nicht gelöscht, weil sie in Migrationen und in `types.ts` stehen und außerhalb der gemeinsamen Zyklen (Zeit vor dem 30.11.2026, Lücken, Testdatenbank) weiter richtig arbeiten — dieselbe Behandlung wie `next_cycle_end` in PROJ-96. Wo ein gemeinsamer Zyklus gilt, wären sie aber schädlich und nicht nur nutzlos: Das Abschließen **entfernt** bezahlte Einträge | 2026-12-08 |
| Ein Kern ohne Rechteprüfung für `abo_kuendigungsfenster` | Die Lehrkraft braucht beim Austragen das Wirksamkeitsdatum einer Kündigung; die vorhandene Funktion prüft „eigenes Abo oder Verwaltung" und scheitert mit ihren Rechten. Genau die Lage, für die PROJ-50 `promote_waitlist_internal` von `promote_waitlist_for_course` getrennt hat. Die Rechnung ist wortgleich übernommen | 2026-12-08 |
| „Hört ganz auf" läuft über den gewohnten Kündigungsweg | Nur so stimmen Kündigungsüberblick und Kündigungsgrund (PROJ-79/80). Wirkung zum Ende des laufenden Zyklus, wie in PROJ-107 entschieden — während der Kursplatz heute endet | 2026-12-08 |
| Eigene, enge Aktion mit Dienstschlüssel für die Lehrkraft | Eine Lehrkraft darf keine Abos schreiben. Dasselbe Muster wie `legeBarzahlerAn` (PROJ-82): Dienstschlüssel, und die Rechteprüfung steht in der Aktion **und** in der Datenbank | 2026-12-08 |
| Die Rückfrage warnt, wenn für den laufenden Zyklus schon gezahlt wurde | Wer bezahlt hat, darf die restlichen Wochen kommen. Ein Hinweis, keine Sperre — die Lehrkraft entscheidet | 2026-12-08 |
| Die Blocküberschriften sind Zeilen **derselben** Tabelle | Zwei `<table>` hätten zwei Spaltenbreiten und zwei Scrollstände — die Termine standen in den Blöcken nicht untereinander. Das Abhaken bleibt so an einer Stelle, wie es die Produktentscheidung verlangt | 2026-12-08 |
| Beschriftet wird nur, wenn der Barzahler-Block etwas enthält | Bei einem reinen Lastschriftkurs wären „Lastschrift" und eine leere „Barzahler"-Überschrift zwei Zeilen Lärm. Umgekehrt ist „Barzahler" auch dann die Mühe wert, wenn alle bar zahlen — dann weiß die Lehrkraft, dass sie bei allen kassiert | 2026-12-08 |
| Ein dritter Block „Ohne laufendes Abo" | `teileNachZahlungsart` lässt Teilnehmer ohne aktives Abo übrig (jemand von Hand hinzugefügt, ein ausgelaufenes Abo mit Anwesenheiten in dieser Staffel). Sie in einen der beiden Blöcke zu stecken wäre eine Behauptung über ihr Geld; sie weglassen hieße, eine Zeile aus der Anwesenheitsliste zu verlieren. Also eigener Block, nur wenn er etwas enthält | 2026-12-08 |
| „Hört auf" liegt hinter einem Menü, nicht an der Zeile | Diese Seite wird am Kursabend auf dem Telefon bedient. Eine Fehlberührung wäre sonst einen Klick von einem beendeten Kursplatz und einer unwiderruflichen Wartelisten-Zusage entfernt. Das Menü macht den Fehlgriff folgenlos | 2026-12-08 |
| Vermerk unter dem Namen, nicht daneben | Die Namensspalte steht fest am linken Rand und ist schmal. Eine zweite Angabe in derselben Zeile wäre auf dem Telefon das Ende der Lesbarkeit | 2026-12-08 |
| Bei fehlendem Zyklus sagt die Seite es und zeigt die Vermerke trotzdem | Der Rückfall auf PROJ-98 ist eine Festlegung, kein Raten — die Vermerke sind also richtig, nur auf einen anderen Zeitraum bezogen. Sie zu verstecken nähme der Lehrkraft die Arbeitsgrundlage. Der Link auf `/admin/zyklen` erscheint nur der Verwaltung: Für eine Lehrkraft wäre er eine verschlossene Tür | 2026-12-08 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)

_Erstellt am 2026-12-08._

### Der Aufbau

```
Lehrer-Kursseite  /lehrer/[kurs]
│
├── Anwesenheitsliste          (vorhanden, wird erweitert)
│   ├── Block „Lastschrift"    Teilnehmer, die je ein Mandat erteilt haben
│   │     └── Anzahl in der Überschrift
│   └── Block „Barzahler"      Teilnehmer ohne je erteiltes Mandat
│         ├── Anzahl in der Überschrift
│         ├── Zahlungsvermerk je Name
│         │     bezahlt · offen: X € · nichts erfasst · offen: 2 Zyklen
│         └── Menü am Namen
│               └── „Hört auf"  →  Rückfrage
│                        ├── nur diesen Kurs        (Vorauswahl)
│                        ├── hört ganz auf
│                        └── Hinweis, falls für diesen Zyklus schon gezahlt
│
└── Barzahler-Liste            (vorhanden, unverändert — erst abhaken, dann kassieren)
```

Dazu drei Teile, die man nicht sieht:

- **Eine Lesestelle** für die Kursseite, die je Teilnehmer sagt: zahlt bar
  ja/nein, und wie der Zahlungsstand in den beiden letzten gemeinsamen Zyklen
  ist.
- **Ein Vorgang „Hört auf"**, der Eintrag und Kursplatz zusammen beendet.
- **Ein nächtlicher Lauf**, der das Barzahler-Archiv nachzieht, sobald ein
  gemeinsamer Zyklus vorbei ist.

### Was gespeichert wird — und was nicht

Das Überraschende an diesem Entwurf: Es wird fast nichts Neues gespeichert.

| Frage | Woher die Antwort kommt | Neu? |
|---|---|---|
| Zahlt dieser Mensch bar? | Abgeleitet: aktives Abo, nie ein Mandat erteilt | nein, nur neu gelesen |
| Was schuldet er? | Sein Eintrag auf der Barzahler-Liste, Betrag von Hand eingetragen | nein |
| Was hat er gezahlt? | Seine Zahlungen, jede mit ihrem Zahltag | nein |
| Hat er **in diesem Zyklus** gezahlt? | Gerechnet: Zahlungen, deren Zahltag in den Zeitraum fällt | nein — keine neue Spalte |
| Welcher Zyklus läuft? | Die gemeinsamen Zyklen aus PROJ-107 | nein |
| Wer stand in einem vergangenen Zyklus auf der Liste? | Das vorhandene Barzahler-Archiv | nein, nur anders befüllt |

Der Grundsatz dahinter, und er trägt den ganzen Entwurf: **Die Anzeige rechnet,
das Archiv schreibt.** Was die Lehrkraft am Kursabend sieht, wird im Moment des
Ladens aus Zahltagen und Zeiträumen ermittelt. Das Archiv ist Buchhaltung, die
nachläuft. Bleibt der nächtliche Lauf einmal aus, fehlt eine Archivzeile — der
Vermerk auf der Kursseite bleibt trotzdem richtig. Wäre es umgekehrt, würde ein
ausgefallener Lauf der Lehrkraft Unwahrheiten anzeigen, und das an einer Stelle,
wo es um Geld geht.

### Was sich für den Betreiber ändert

- **Das Abschließen entfällt.** Kein Enddatum mehr zu wählen, kein Knopf zu
  drücken. Der Zyklus endet an seinem Datum.
- **Niemand verlässt die Liste mehr von selbst.** Wer bezahlt hat, bleibt für
  den nächsten Zyklus stehen. Das Austragen ist der einzige Weg hinaus.
- **Die alten Zyklen im Archiv bleiben, wie sie sind.** Die Umstellung schreibt
  keine Geschichte um.
- **Kein Datum zu korrigieren beim Umstieg.** Der alte Barzahler-Zyklus wurde am
  29.11. von Hand abgeschlossen; der laufende beginnt am 30.11. und deckt sich
  damit schon mit dem gemeinsamen Zyklus.

### Reihenfolge beim Austragen

Dass hier eine Reihenfolge festgelegt ist, hat einen Grund: Jeder Schritt kann
scheitern, und der Zustand danach muss erklärbar bleiben.

1. **Eintrag und Kursplatz** enden zusammen, in einem Vorgang. Ein halber
   Austritt — Betrag weg, Platz noch da — wäre der schlechteste Ausgang.
2. **Das Nachrücken** der Warteliste folgt im selben Vorgang. *(Beim Bauen
   geändert: Der Entwurf wollte es getrennt, damit ein Fehler dort den Austritt
   nicht zurückdreht. Im Projekt koppelt `admin_remove_course_membership` beides
   seit PROJ-50 — zwei verschiedene Antworten auf „was passiert, wenn ein Platz
   frei wird" wären der größere Schaden.)*
3. **„Hört ganz auf"** beendet zusätzlich das Abo, und zwar über den gewohnten
   Kündigungsweg, damit Kündigungsüberblick und Kündigungsgrund stimmen. Die
   Kündigung wirkt zum Ende des laufenden Zyklus; der Kursplatz endet heute.

### Neue Pakete

Keine.

## Umsetzung: Backend

_Gebaut am 2026-12-08. Die Oberfläche folgt in `/frontend`._

### Die Migration

`supabase/migrations/20261208120000_proj109_barzahler_gemeinsame_zyklen.sql`

**Eingespielt am 2026-12-08 in Test und Produktion** — Schemaänderungen laufen
über den Betreiber (CLAUDE.md).

Der ganze Umstieg hängt an **zwei** Funktionen. PROJ-98 hatte die Grenze
zwischen „vorher" und „jetzt" absichtlich in `letztes_barzyklus_ende()` und
`laufender_barzyklus_beginn()` zusammengezogen. Diese Migration löst die Wette
ein: Beide lesen ab hier `billing_cycles`, und jede Lesestelle darunter —
`get_course_cash_payers`, `get_course_cash_candidates`, die
Verwaltungsübersicht, das Archiv — folgt ohne eine einzige Änderung.

| Teil | Was |
|---|---|
| `letztes_barzyklus_ende()` | `GREATEST` über den jüngsten **vergangenen** `billing_cycles`-Eintrag und den jüngsten `cash_cycles`-Eintrag |
| `laufender_barzyklus_beginn()` | Der Beginn des Zyklus, in dem heute liegt — sonst der Rückfall aus PROJ-98 |
| `laufender_barzyklus_ende()` | **neu**; `null` heißt „für heute ist kein Zyklus eingetragen" |
| `abo_kuendigungsfenster_intern()` | Der Kern ohne Rechteprüfung, damit die Lehrkraft beim Austragen das Kündigungsdatum bekommt |
| `get_course_payment_state(kurs)` | Die Lesestelle der Anwesenheitsliste: zahlt bar ja/nein, Stand im laufenden und im vorigen Zyklus. Ohne Namen |
| `barzyklen_nachziehen()` | Das Archiv nachlaufend, idempotent, entfernt keinen Eintrag |
| `barzahler_austragen(kurs, abo, ganz)` | Kursplatz und Eintrag in einem Vorgang, Warteliste rückt nach |
| `close_cash_cycle` / `undo_cash_cycle` | Weisen ab, wo ein gemeinsamer Zyklus gilt |
| `get_cash_cycles()` | `kann_zurueck` ist dort falsch — eine Schaltfläche, die immer scheitert, ist schlimmer als keine |

**Der Rückfall ist Absicht und kein Restbestand.** Liegt heute in keinem
eingetragenen Zyklus, gilt die Rechnung aus PROJ-98 wortgleich weiter. Das
deckt die Zeit vor dem 30.11.2026, jede bewusst gelassene Lücke — und die
Testdatenbank, in der absichtlich kein Zyklus steht. Nachgesehen am 2026-12-08:
dort ist `billing_cycles` leer, `laufender_barzyklus_beginn()` gibt `null`, und
genau das tat es vorher auch. Die vorhandene Prüfsuite verschiebt sich dadurch
nicht.

### Was dazukam

| Datei | Was |
|---|---|
| `src/lib/barzahlungen/vermerk.ts` | Die Ableitung des Vermerks — vier Zustände, als reine Funktionen |
| `src/lib/barzahlungen/vermerk.test.ts` | 11 Prüfungen dazu, grün |
| `src/lib/barzahlungen/laden.ts` | `ladeZahlungsstand` — wirft bei einem Lesefehler |
| `src/lib/barzahlungen/nachziehen.ts` | Der Cron-Schritt |
| `src/lib/actions/teacher/barzahlung.ts` | `trageBarzahlerAus` |
| `src/app/api/cron/notifications/route.ts` | Schritt `barzyklen` im Morgenlauf |
| `src/lib/supabase/types.ts` | Drei Funktionen von Hand nachgetragen |
| `tests/PROJ-109-...-db.test.ts` | 27 Datenbankprüfungen, grün |
| `src/app/api/cron/notifications/route.test.ts` | Der neue Schritt mitgeprüft — 13 Prüfungen, grün |

### Drei Dinge, die beim Bauen anders aussahen als im Entwurf

1. **Ein kursgebundenes Abo hat keinen Kursplatz — es *ist* der Kursplatz.**
   `course_members` führt ein Kursabo, solange es aktiv ist. „Platz beenden,
   Abo stehen lassen" ist damit kein Zustand, den es gibt. Für den häufigen
   Barzahler fallen „nur diesen Kurs" und „hört ganz auf" deshalb zusammen, und
   sein Abo endet **heute**. Die Rückfrage muss das sagen; als offene Frage
   notiert, zu entscheiden in `/frontend`.
2. **Das Nachrücken läuft im selben Vorgang**, nicht danach — dem Hausmuster
   aus PROJ-50 gefolgt (siehe Technische Entscheidungen).
3. **Austragen schreibt mit dem Zugang der Lehrkraft**, nicht mit dem
   Dienstschlüssel. Strenger als die ursprüngliche Anforderung: Mit dem
   Dienstschlüssel wäre die Prüfung in der Datenbank wirkungslos.

### Was der Betreiber einspielen muss

Die Migration in den Supabase-SQL-Editor — **Test und Produktion**.
**Eingespielt am 2026-12-08** (beide Datenbanken, vom Betreiber bestätigt).

- In der **Produktion** gilt sie sofort, weil dort der Zyklus 30.11.2026 –
  10.01.2027 eingetragen ist: Der laufende Barzyklus beginnt ab dann am 30.11.,
  und das Abschließen von Hand wird abgewiesen.
- In der **Testdatenbank** ändert sie nichts am Verhalten, solange dort kein
  Zyklus eingetragen ist.

### Was der erste Prüflauf aufdeckte

27 Datenbankprüfungen in `tests/PROJ-109-barzahler-gemeinsame-zyklen-db.test.ts`,
sechs davon zunächst rot — beide Ursachen lagen in den Prüfungen, nicht in der
Migration:

1. **`barzyklen_nachziehen` war als Verwaltung aufgerufen** und wurde mit
   `permission denied` abgewiesen — richtig so, die Funktion hat ihr EXECUTE
   nur auf `service_role`. Vier der sechs roten Prüfungen hingen daran, und
   eine fünfte war **aus demselben Grund still grün**: Ohne Fehlerprüfung gab
   der abgewiesene Aufruf `null` zurück, und `Number(null)` ist die erwartete 0.
   Jetzt rufen alle mit dem Dienstschlüssel, und eine neue Prüfung hält die
   Rechtegrenze fest, statt sie der GRANT-Zeile allein zu überlassen.
2. **Die Fixtures wuchsen nicht nach.** Einträge und Zyklen legt jede Prüfung
   selbst an, Abos und Kursplätze nicht — und das Austragen beendet genau die.
   Der Flatkurs hat **einen** Platz: War er schon beendet, rückte die Warteliste
   ins Leere; war eine nachgerückte Anfrage liegengeblieben, galt er als besetzt.
   `stelleFixturesHer()` setzt vor jeder Prüfung Abos, Kursplatz, Warteliste,
   Anfragen und Benachrichtigungen zurück. Dieselbe Lehre wie am 2026-11-18,
   nur eine Ebene höher: Nicht nur Zyklen sind globaler Zustand, auch die
   Fixtures einer Datei sind es über ihre Prüfungen hinweg.

Nebenbefund, nicht von PROJ-109: Drei Prüfungen in
`tests/PROJ-107-kuendigung-am-zyklus-db.test.ts` legten Zyklen über 7, 15 und
21 Tage an und scheiterten an der Längenregel (28–84 Tage), die am selben Tag
**nach** ihnen entstand — seit dem 2026-11-18 rot. Auf 28 Tage verlängert, die
geprüfte Aussage bleibt dieselbe.

## Umsetzung: Frontend

_Gebaut am 2026-12-08, nach dem Einspielen der Migration._

### Was die Lehrkraft jetzt sieht

```
Anwesenheitsliste                      [Tabelle, eine]
├─ LASTSCHRIFT (7)                     ← Zeile derselben Tabelle
│   Anna Beispiel          ○ ○ ✓ ○
├─ BARZAHLER (3)
│   Bea Bar            ⋯   ○ ○ ✓ ○
│     offen: € 60,00                   ← unter dem Namen
│   Cem Cash          ⋯   ○ ✓ ✓ ○
│     offen: 2 Zyklen                  ← der einzige rote Vermerk
│   Dana Drei           ⋯   ○ ○ ○ ○
│     nichts erfasst   vorher: € 20,00
└─ OHNE LAUFENDES ABO (1)              ← nur wenn es sie gibt
    Eva Ehemalig            ✓ ○ ○ ○
```

Das Menü `⋯` enthält „Hört auf …". Die Rückfrage nennt je Weg seine Folgen und
darüber, was in jedem Fall gilt — Platz endet heute, Wartelisten-Zusage ist
unwiderruflich, Zahlungen bleiben.

### Dateien

| Datei | Was |
|---|---|
| `src/lib/barzahlungen/austragen.ts` | Der Wortlaut der Rückfrage und die Meldung danach — rein, an einer Stelle |
| `src/lib/barzahlungen/austragen.test.ts` | 11 Prüfungen dazu, grün |
| `src/components/teacher/zahlungsvermerk.tsx` | Der Vermerk als Abzeichen, mit der Farbstufung |
| `src/components/teacher/hoert-auf.tsx` | Menü, Rückfrage, Aufruf der Aktion |
| `src/components/teacher/attendance-matrix.tsx` | Die Blöcke, der Vermerk an der Zeile, die drei Hinweiskästen |
| `src/app/(staff)/lehrer/[courseId]/page.tsx` | Lädt den Zahlungsstand, mit eigenem Fehlerzweig |
| `tests/PROJ-109-...-zyklus.spec.ts` | 6 E2E-Prüfungen, grün in Chromium **und** Mobile Safari |

### Drei Entscheidungen, die erst am Bildschirm fielen

1. **Die Überschriften sind Tabellenzeilen.** Zwei `<table>` hätten zwei
   Spaltenbreiten und zwei Scrollstände — dieselben Termine stünden in den
   Blöcken nicht untereinander. So bleibt das Abhaken an einer Stelle, wie es
   die Produktentscheidung verlangt.
2. **Ein dritter Block.** `teileNachZahlungsart` lässt Teilnehmer ohne aktives
   Abo übrig — von Hand hinzugefügte, ausgelaufene Abos mit Anwesenheiten in
   dieser Staffel. In einen der beiden Blöcke gesteckt wären sie eine
   Behauptung über ihr Geld; weggelassen wäre eine Zeile aus der
   Anwesenheitsliste verschwunden. Also „Ohne laufendes Abo", und nur wenn es
   ihn braucht.
3. **„Hört auf" liegt hinter einem Menü.** Zwei Berührungen bis zur Rückfrage,
   weil diese Seite am Kursabend auf dem Telefon bedient wird und eine
   Fehlberührung sonst einen Klick von einer unwiderruflichen
   Wartelisten-Zusage entfernt wäre.

Nebenbei: Die Matrix hat ein `aria-label="Anwesenheitsliste"` bekommen. Auf der
Seite stehen zwei Tabellen mit denselben Namen darin — ohne Namen waren sie
weder für einen Screenreader noch für eine Prüfung auseinanderzuhalten.

## QA Test Results

**Geprüft:** 2026-12-08
**Umgebung:** Testdatenbank, `npm run dev` auf Port 3100 (Playwright), Chromium + Mobile Safari
**Prüfer:** QA (KI)

### Abnahmekriterien

#### Die zwei Blöcke — 6/6
- [x] Zwei beschriftete Blöcke mit Anzahl je Block (E2E)
- [x] Nie ein Mandat erteilt → Block „Barzahler" (E2E + Datenbank)
- [x] Widerrufenes Mandat → Block „Lastschrift" (E2E, neu geschrieben)
- [x] Nur Lastschriftkunden → keine leere Barzahler-Überschrift (E2E, neu geschrieben)
- [x] Abhaken im Barzahler-Block speichert genauso — eine Anwesenheit, dieselbe Tabelle (E2E)
- [x] Zählt für Kursgrenze und Auswertung wie jeder Teilnehmer — durch Lesen belegt: `kurs_belegung`, `course_members` und die Auswertungen sind unberührt, die Blöcke sind reine Anzeige. Die 38 Prüfungen von PROJ-13/89 und die 68 der Nachbardateien bestätigen es

#### Der Zahlungsvermerk — 7/7
- [x] Bezahlt → „bezahlt" ohne Hervorhebung (E2E)
- [x] Teilweise offen → der offene Betrag (E2E)
- [x] Kein Eintrag → „nichts erfasst" gedämpft, unterscheidbar (E2E)
- [x] Zwei Zyklen ohne Zahlung → hervorgehoben, beide Zyklen genannt (E2E, neu geschrieben)
- [x] Rest aus dem vorigen Zyklus **neben** dem laufenden Stand, nie addiert (E2E prüft ausdrücklich, dass **keine** 120 € dastehen, dazu Unit)
- [x] Kein vorheriger Zyklus → kein Zwei-Zyklen-Vermerk (E2E + Datenbank)
- [x] Lesefehler → die Seite sagt es und zeigt keine Vermerke (Unit in `laden.test.ts`; im Browser nicht herstellbar, ohne die Datenbank zu beschädigen)

#### Der gemeinsame Zyklus — 5/5
- [x] Neuer Zyklus → Betrag wieder fällig, nichts bezahlt, niemand verlässt die Liste (Datenbank)
- [x] Zyklus zu Ende → vollständige Liste im Archiv (Datenbank)
- [x] Der Zahltag entscheidet, nicht eine Spalte an der Zahlung (Datenbank)
- [x] `/admin/barzahlungen`: kein Enddatum mehr zu wählen — **war BUG-2**, behoben und mit E2E belegt
- [x] Tagelang unbeachtet → Übergang trotzdem vollzogen, Archiv vollständig (Datenbank)

#### „Hört auf" — 5/6
- [x] Eintrag entfernt **und** Kursplatz beendet, nicht mehr in der Liste (E2E)
- [x] Die Rückfrage nennt beide Folgen ausdrücklich (E2E)
- [x] Die Warteliste rückt nach (Datenbank)
- [x] Zahlungen bleiben, Archiv unverändert (Datenbank)
- [x] Ohne Lehrauftrag abgewiesen — in der Aktion und in der Datenbank (Datenbank). **Dabei BUG-1 gefunden**: Die Prüfung griff beim kurslosen Abo nicht weit genug
- [ ] **Teilweise:** Wiedereintritt mit dem früheren Betrag als Vorschlag. Für Flatrate und Pass erfüllt (das Abo überlebt). Für ein **kursgebundenes** Abo nicht: Es ist beendet, der Rückkehrer bekommt ein neues, und `voriger_betrag` hängt an der Abo-Kennung → siehe BUG-3

### Edge Cases — 7/7
- [x] Flatrate und Pass: Vermerk in mehreren Kursen, Austragen beendet nur **diesen** Platz (Datenbank)
- [x] Gast ohne Abo: in keinem der beiden Blöcke — steht in seiner eigenen Liste, und ein Teilnehmer ohne laufendes Abo bekommt den dritten Block statt einer falschen Zahlungsart
- [x] Abo pausiert: kein Vermerk — ein pausiertes Abo steht nicht in `course_members` und damit nicht in der Liste (durch Lesen belegt)
- [x] Mandat erst später erteilt: wandert beim nächsten Laden zur Lastschrift, Vermerk verschwindet (E2E, neu geschrieben)
- [x] Zyklus ohne Zeile: die Seite sagt es und rät nicht; der Link auf `/admin/zyklen` nur für die Verwaltung (E2E)
- [x] Zwei Lehrkräfte gleichzeitig: der zweite Griff meldet keinen Fehler (Datenbank)
- [x] Austragen am letzten Tag: der Platz endet, die Forderung bleibt im Archiv (Datenbank)

### Sicherheitsprüfung (Rotteam)
- [x] Anmeldung: alle neuen Funktionen haben `EXECUTE` von `public` und `anon` entzogen
- [x] Die Lesestelle gibt **keine** Namen, Geburtsdaten oder IBANs heraus — 13 Spalten, geprüft
- [x] Fremde Lehrkraft wird an der Lesestelle und am Austragen abgewiesen (Datenbank)
- [x] `barzyklen_nachziehen` nur mit dem Dienstschlüssel — eigene Prüfung, nachdem ein Aufruf als Verwaltung still 0 zurückgab
- [x] Austragen schreibt mit dem Zugang der Lehrkraft, damit `is_course_teacher` wirkt
- [x] Wer je ein Mandat erteilt hat, wird am Austragen abgewiesen (Datenbank)
- [ ] **BUG-1:** Beim **kurslosen** Abo fehlte die Prüfung „gehört dieses Abo zu diesem Kurs"
- [x] Eingaben: Die Aktion nimmt zwei Kennungen; eine unbekannte endet in `subscription not found`, eine ungültige in einer allgemeinen Meldung ohne Innenansicht
- [x] Mengenbegrenzung: kein neuer öffentlicher Endpunkt, nichts hinzugekommen

### Gefundene Fehler

#### BUG-1: Eine Lehrkraft konnte fremde Barzahler-Abos kündigen
- **Schwere:** Hoch (Rechteüberschreitung, Geld)
- **Weg:** `barzahler_austragen` prüft „unterrichtet der Aufrufer diesen Kurs" und „hat dieses Abo ein Mandat". Beim **kursgebundenen** Abo folgte „gehört es zu diesem Kurs" — beim **kurslosen** (Flatrate, Pass) fehlte dieser Schritt.
- **Nachweis** (Testdatenbank, eigene Wegwerf-Fixtures, 2026-12-08): Eine Lehrkraft rief die Funktion mit ihrem eigenen Kurs und einem fremden Flatrate-Abo samt `p_ganz` auf. Antwort:
  `{"platz_beendet":false,"eintrag_entfernt":true,"abo_beendet":true,"abo_endet_am":"2027-01-06"}`
  — also kein Kursplatz beendet (der Mensch war nie in diesem Kurs), aber sein Abo zum 06.01.2027 gekündigt und sein Barzahler-Eintrag gelöscht.
- **Über die Oberfläche nicht erreichbar:** Die Anwesenheitsliste zeigt nur Teilnehmer dieses Kurses, und nur dort steht die Schaltfläche. Die Serveraktion nimmt aber eine Abo-Kennung an — und genau deshalb steht die Prüfung in diesem Projekt zweimal da (PROJ-82).
- **Behoben:** `supabase/migrations/20261208210000_proj109_austragen_nur_eigener_kurs.sql` verlangt für ein kursloses Abo einen Kursplatz in diesem Kurs (auch einen beendeten, damit der zweite Griff weiter „war nichts zu tun" meldet). Zwei Datenbankprüfungen dazu: die Abweisung samt unverändertem Abo und Eintrag, und die Gegenprobe, dass der richtige Fall weiter durchgeht.
- **Eingespielt am 2026-12-08** (Test und Produktion, vom Betreiber bestätigt). Nachgeprüft mit demselben Weg, der die Lücke gezeigt hatte:
  `FEHLER subscription not in this course` · `Abo danach: status active, pending_status null` · `Eintrag danach vorhanden: 1`

#### BUG-2: „Zyklus abschließen" hätte in der Verwaltung nur noch scheitern können
- **Schwere:** Mittel
- **Weg:** `/admin/barzahlungen` öffnen → „Zyklus abschließen" → Enddatum wählen. Erwartet: kein Enddatum mehr zu wählen (Abnahmekriterium). Tatsächlich: der Dialog erschien, und `close_cash_cycle` hätte mit `cash cycles follow billing cycles` abgewiesen — eine Schaltfläche, die immer scheitert, lässt den Betreiber glauben, etwas sei kaputt. In der Produktion wäre das sofort sichtbar gewesen, dort gilt der Zyklus 30.11.–10.01.
- **Behoben:** Gilt ein gemeinsamer Zyklus, steht dort jetzt „Der Zyklus endet am … und schließt sich selbst — niemand verlässt die Liste dabei." Ohne gemeinsamen Zyklus (Zeit vor dem 30.11.2026, Lücken, Testdatenbank) bleibt die Schaltfläche. Mit E2E belegt, inklusive eines eingetragenen Zyklus, der im `finally` sofort wieder verschwindet.

#### BUG-3: Der Rückkehrer bekommt keinen Betragsvorschlag
- **Schwere:** Niedrig
- **Weg:** Einen Barzahler mit **kursgebundenem** Abo austragen, ihn später neu aufnehmen. Erwartet (Abnahmekriterium): sein früherer Betrag als Vorschlag. Tatsächlich: kein Vorschlag — `voriger_betrag` in `get_course_cash_candidates` wird über `subscription_id` gesucht, und der Rückkehrer hat ein **neues** Abo.
- **Nicht behoben, mit Absicht:** Der Vorschlag über den Kunden statt über das Abo zu suchen würde den Betrag eines anderen Produkts hereinholen (wer vorher eine Flatrate hatte und jetzt ein Kursabo bekommt, sähe den Flatrate-Preis). Für Flatrate und Pass ist das Kriterium erfüllt, weil das Abo überlebt. Der Betreiber sieht den Betrag von damals im Archiv unter `/admin/barzahlungen`.
- **Wenn gewünscht:** Vorschlag über den Kunden **und** dieselbe Produktart — eine Änderung an PROJ-99, kein Teil dieser Umstellung.

#### BUG-4: Die Verwaltung rechnete den Zyklusbeginn selbst
- **Schwere:** Niedrig (gefunden beim Beheben von BUG-2)
- **Weg:** `/admin/barzahlungen` leitete den Beginn des laufenden Zyklus aus dem jüngsten **von Hand** abgeschlossenen Zyklus ab. Zwischen dem Ende eines gemeinsamen Zyklus und dem nächtlichen Lauf, der ihn abschreibt, hätte die Seite eine Zahlung noch dem alten Zyklus zugerechnet — während die Kursseite sie schon dem neuen zurechnet. Zwei Antworten auf „zu welchem Zyklus gehört diese Zahlung", und es geht um Geld.
- **Behoben:** Die Seite liest `laufender_barzyklus_beginn()`, dieselbe Quelle wie alles andere. Ein Lesefehler wirft jetzt, statt als „kein Zyklus, alles zählt" durchzugehen.

### Regression

Geprüft wurden die Dateien, die dieselben Seiten anfassen — die Anwesenheitsliste
und die Barzahler-Listen:

| Lauf | Ergebnis |
|---|---|
| PROJ-13 (Lehreransicht) + PROJ-89 (Eincheckstand) | 38/38 grün |
| PROJ-82, 84, 95, 98, 99, 74, 72 | 67/68 — ein Fehlschlag im Zweitfaktor-Login einer PROJ-86-Prüfung |
| PROJ-109 + PROJ-98 + PROJ-84 (nach den Korrekturen) | 53/54 — ein Fehlschlag beim Warten auf eine Schaltfläche in PROJ-84 |
| Volle Unit-Suite | 1289/1289 grün |

Beide Fehlschläge sind **zeitabhängig**, nicht inhaltlich: Jeder lief im anderen
Browser durch und einzeln wiederholt grün. Es ist das bekannte Muster dieser
Suite — feste Wartezeiten vor der Hydration, bei geladenem Entwicklungsserver zu
kurz. Keiner der beiden berührt PROJ-109.

### Nachtrag vom 2026-12-09: ungültiges Markup

Der vollständige Unit-Lauf während PROJ-110 deckte auf, dass der
Zahlungsvermerk in einem `<span>` stand — und `Badge` rendert ein `<div>`. Ein
Blockelement in einem Textelement ist ungültiges Markup; React meldet es als
Verschachtelungsfehler, und der Browser darf den Baum umbauen. Gefunden hat es
die projektweite Prüfung `tests/markup-verschachtelung.test.ts`, die beim
Prüflauf dieses Features nicht mitgelaufen war.

Behoben in `src/components/teacher/zahlungsvermerk.tsx` (jetzt ein `div`). Die
Korrektur geht mit dem nächsten Deploy mit raus; in der Produktion steht bis
dahin die fehlerhafte Verschachtelung. Sichtbar ist davon nichts — die Liste
sieht richtig aus, die Meldung steht nur in der Entwicklerkonsole.

### Zusammenfassung
- **Abnahmekriterien:** 23/24 erfüllt (eines teilweise, siehe BUG-3)
- **Edge Cases:** 7/7
- **Fehler:** 4 (0 kritisch, 1 hoch, 1 mittel, 2 niedrig) — BUG-1, BUG-2 und BUG-4 behoben und belegt; BUG-3 bewusst offen
- **Sicherheit:** Eine Lücke gefunden, geschlossen, eingespielt und nachgeprüft; alles andere unauffällig
- **Produktionsreif:** **JA.** BUG-3 ist eine Bequemlichkeit, kein Schaden — der Betrag von damals steht im Archiv.
- **Prüfzahlen:** 29/29 Datenbankprüfungen grün, 10 E2E-Prüfungen in zwei Browsern, 60 Unit-/Routenprüfungen zu diesem Feature — und die vollständige Unit-Suite grün (1289 Prüfungen in 93 Dateien)

## Deployment

**Stand:** `ec635f9` — **Deploy:** `dpl_GvztHNngHmJtH6gYbfrmit3tgScZ`, 2026-12-08
20:23 (Wien), Bauzeit 1 min 16 s. Die Anwesenheitsliste liegt unter
`https://app.viennasalsastudio.at/lehrer/<kurs-id>`, die Barzahler-Übersicht
unter `/admin/barzahlungen`.

Diesmal über die **Git-Anbindung**: Der Push auf `main` hat den Deploy von
selbst ausgelöst — bei PROJ-108 ging das noch nicht und musste aus einem
frischen Klon laufen (siehe dort). Alle vier Aliasse zeigen auf diesen Deploy,
`viennasalsastudio-git-main-…` eingeschlossen; genau der blieb beim CLI-Weg
zurück und ist damit der Beleg, dass es ein echter Git-Deploy war.

Die Reihenfolge stimmte: Beide Migrationen waren vor dem Deploy eingespielt
(Betreiber, 2026-12-08, Test **und** Produktion). Datenbank zuerst, Code danach
— andernfalls hätte die Anwesenheitsliste eine Funktion aufgerufen, die es noch
nicht gibt.

### Nachgeprüft gegen die Produktion
- `/`, `/kurse`, `/login`, `/en`, `/faq`, `/stundenplan` antworten mit **200**
- `/admin/barzahlungen` und `/admin/zyklen` leiten unangemeldet mit **307** nach
  `/login?redirect=/admin`, `/lehrer` nach `/login?redirect=/lehrer`
- `/api/cron/notifications` antwortet ohne Geheimnis mit **401**:
  `barzyklen_nachziehen()` hängt am Morgenlauf und ist von außen nicht
  auslösbar

### Noch nicht geschehen
- **Niemand hat die neue Liste im Betrieb benutzt.** In der Produktion läuft der
  gemeinsame Zyklus ab 30.11.2026 — der Zahlungsvermerk rechnet dort ab sofort
  gegen ein echtes Fenster, nicht wie in der Testdatenbank gegen die
  PROJ-98-Ersatzrechnung. Der erste Blick einer Lehrkraft auf ihre Liste ist
  damit der erste echte Prüfstein.
- **`barzyklen_nachziehen()` läuft erstmals im nächsten Morgenlauf.** Was es
  schreibt, ist Buchführung im Archiv und keine Anzeige; ein Blick in
  `cash_cycles` am Tag danach lohnt trotzdem.
- Der **Lastschriftlauf** für den Zyklus ab 30.11.2026 ist von hier aus nicht
  prüfbar und bleibt offen (Geld, zeitkritisch) — er gehört zu PROJ-107, nicht
  zu diesem Feature.

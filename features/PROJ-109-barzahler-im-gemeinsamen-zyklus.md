# PROJ-109: Barzahler im gemeinsamen Zyklus — getrennter Block, Zahlungsvermerk, Austragen

## Status: Architected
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
- [ ] Wie lautet der Zwei-Zyklen-Vermerk im Wortlaut? Vorschlag: „offen: 2 Zyklen" — neutral genug, dass eine Lehrkraft es vor dem Kunden vorlesen könnte. Zu klären, weil der Bildschirm am Kursabend mitgelesen wird.
- [ ] Was passiert mit dem Betrag beim Zyklusübergang, wenn der Abo-Preis sich inzwischen geändert hat? Vorschlag: der eingetragene Betrag wird übernommen, nicht der Abo-Preis — „lieber von Hand als abgeleitet". Der Betreiber korrigiert, wo es nötig ist.
- [ ] Bleibt ein „Zurücknehmen" für einen Zyklusübergang? Vorschlag: nein; Korrekturen laufen über die Einträge, nicht über den Zyklus.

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
| „Hört auf": Eintrag und Platz in **einem** Vorgang, das Nachrücken danach | Ein halb vollzogener Austritt wäre der schlimmste Zustand. Das Nachrücken läuft danach getrennt, damit ein Fehler dort den Austritt nicht zurückdreht | 2026-12-08 |
| „Hört ganz auf" läuft über den gewohnten Kündigungsweg | Nur so stimmen Kündigungsüberblick und Kündigungsgrund (PROJ-79/80). Wirkung zum Ende des laufenden Zyklus, wie in PROJ-107 entschieden — während der Kursplatz heute endet | 2026-12-08 |
| Eigene, enge Aktion mit Dienstschlüssel für die Lehrkraft | Eine Lehrkraft darf keine Abos schreiben. Dasselbe Muster wie `legeBarzahlerAn` (PROJ-82): Dienstschlüssel, und die Rechteprüfung steht in der Aktion **und** in der Datenbank | 2026-12-08 |
| Die Rückfrage warnt, wenn für den laufenden Zyklus schon gezahlt wurde | Wer bezahlt hat, darf die restlichen Wochen kommen. Ein Hinweis, keine Sperre — die Lehrkraft entscheidet | 2026-12-08 |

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
2. **Das Nachrücken** der Warteliste folgt danach und getrennt. Scheitert es,
   ist der Mensch trotzdem ausgetragen; der Platz bleibt eben frei, bis es
   wieder läuft.
3. **„Hört ganz auf"** beendet zusätzlich das Abo, und zwar über den gewohnten
   Kündigungsweg, damit Kündigungsüberblick und Kündigungsgrund stimmen. Die
   Kündigung wirkt zum Ende des laufenden Zyklus; der Kursplatz endet heute.

### Neue Pakete

Keine.

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_

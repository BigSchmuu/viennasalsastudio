# PROJ-112: Kurse anklickbar — von der Zahl zum Kurs

## Status: Planned
**Created:** 2026-12-09
**Last Updated:** 2026-12-09

## Dependencies
- Requires: PROJ-3 (Admin: Kurse verwalten) — `/admin/kurse` ist das Ziel des Links
- Requires: PROJ-6 (Stundenplan) — Wochentag und Uhrzeit kommen aus `course_schedule`
- Requires: PROJ-110 (Finanzüberblick) — zwei der drei Stellen liegen dort
- Requires: PROJ-48 (Buchungen stapelweise bearbeiten) — die Stapelansicht nennt
  Kursnamen und gehört deshalb mit dazu

## Problem

Kurse tragen manchmal denselben Namen. Steht dieser Name allein in einer Zeile — beim
Bestätigen einer Buchungsanfrage, in der Kursliste des Finanzüberblicks, in den
Kurskosten —, dann ist nicht zu sagen, welcher der beiden gemeint ist. Und an allen drei
Stellen wird auf dieser Grundlage etwas entschieden: ein Abo angelegt, ein Kurs als
tragend oder nicht tragend beurteilt, eine Miete eingetragen. Ein Name, der zwei Dinge
bezeichnen kann, ist an diesen Stellen zu wenig.

Zu unterscheiden sind die Kurse an Wochentag, Uhrzeit, Raum, Lehrkraft und Zeitraum. Das
meiste davon passt klein hinter den Namen; der Rest ist einen Klick entfernt.

## User Stories
- Als Betreiber möchte ich beim Bestätigen einer Buchungsanfrage sehen, welcher Kurs
  gemeint ist, damit ich das Abo nicht am falschen Kurs anlege.
- Als Betreiber möchte ich in der Kursliste des Finanzüberblicks die beiden
  gleichnamigen Kurse auseinanderhalten, damit ich den richtigen beurteile.
- Als Betreiber möchte ich in den Kurskosten erkennen, zu welchem der gleichnamigen
  Kurse ein Satz gehört, damit ich die Miete nicht am falschen eintrage.
- Als Betreiber möchte ich von jeder dieser Stellen zum Kurs selbst springen können,
  damit ich im Zweifel Lehrkraft und Zeitraum nachsehen kann — und meine halb
  ausgefüllte Eingabe dabei nicht verliere.

## Out of Scope
- **Eine eigene Seite je Kurs im Verwaltungsbereich** — `/admin/kurse` bleibt eine
  Liste; der Link hebt die Zeile hervor. Eine Detailseite wäre ein eigenes Thema.
- **Der Link öffnet die Bearbeitung** — bewusst nicht, siehe Product Decisions.
- **Die öffentliche Kursseite als Ziel** — sie wirft für einen beendeten Kurs
  `notFound`, und beendete Kurse sind im Finanzüberblick der Normalfall.
- **Umbenennen oder Eindeutig-machen der Kursnamen** — gleiche Namen sind erlaubt und
  bleiben erlaubt; dieses Feature macht sie nur unterscheidbar.
- **Weitere Stellen** (Stundenplan, Lehreransicht, Warteliste, Anwesenheit,
  Kundenakte) — bleiben unverändert. Kommen sie dazu, dann in einer eigenen Runde.
- **Suche oder Filter nach Kurs** an den drei Stellen — nicht Teil dieses Features.

## Acceptance Criteria

**Überall gleich**

- [ ] Angenommen ein Kurs hat eine Stundenplanzeile, wenn sein Name an einer der drei
      Stellen erscheint, dann stehen klein dahinter Wochentag, Uhrzeit und Raum
- [ ] Angenommen ein Kurs hat keine Stundenplanzeile, wenn sein Name erscheint, dann
      steht dort nur, was bekannt ist — und nichts erfunden
- [ ] Angenommen ich klicke auf einen Kursnamen, wenn sich das Ziel öffnet, dann
      geschieht das in einem neuen Tab und die Seite, auf der ich war, bleibt stehen
- [ ] Angenommen ich folge dem Link, wenn `/admin/kurse` öffnet, dann ist die Zeile
      dieses Kurses hervorgehoben und im Bild — auch dann, wenn ein Filter sie sonst
      ausgeschlossen hätte
- [ ] Angenommen ich rufe `/admin/kurse` mit einer Kurs-Kennung auf, die es nicht gibt,
      dann öffnet die Liste normal, mit einem Hinweis, dass dieser Kurs nicht
      (mehr) vorhanden ist — keine leere Seite und kein Fehler

**Buchungsanfragen (`/admin/buchungen`)**

- [ ] Angenommen eine Anfrage steht in der Liste, wenn ich sie ansehe, dann ist ihr
      Kursname anklickbar und um die Unterscheidungsangaben ergänzt
- [ ] Angenommen ich habe den Bestätigen-Dialog offen und einen Preis eingetippt, wenn
      ich den Kurslink darin anklicke, dann bleibt der Dialog offen und meine Eingabe
      erhalten
- [ ] Angenommen ich bestätige stapelweise (PROJ-48), wenn die Vorschlagsliste
      erscheint, dann sind die Kursnamen dort genauso ergänzt und anklickbar

**Finanzüberblick (`/admin/finanzen`)**

- [ ] Angenommen die Kursliste zeigt einen Kurs, wenn ich seinen Namen ansehe, dann ist
      er anklickbar und um die Unterscheidungsangaben ergänzt
- [ ] Angenommen zwei gleichnamige Kurse stehen in der Liste, wenn ich sie vergleiche,
      dann sind sie an den Angaben hinter dem Namen zu unterscheiden
- [ ] Angenommen ich sortiere oder wechsle den Zeitraum, wenn die Liste neu rechnet,
      dann bleiben Angaben und Link an jeder Zeile

**Kurskosten (`/admin/finanzen/kurskosten`)**

- [ ] Angenommen ein Kurs steht in der Liste, wenn ich seinen Namen ansehe, dann ist er
      anklickbar und um die Unterscheidungsangaben ergänzt
- [ ] Angenommen der Kurs einer Kostenzeile ist gelöscht (PROJ-110, BUG-3), wenn ich die
      Zeile ansehe, dann ist der Name **nicht** anklickbar — es gibt keinen Kurs mehr,
      zu dem er führen könnte, und das Abzeichen sagt es schon
- [ ] Angenommen ich öffne den Dialog zu einem Kurs, wenn er oben seinen Namen nennt,
      dann stehen die Unterscheidungsangaben auch dort

## Edge Cases
- **Gelöschter Kurs** (Kostenzeile ohne Kurs): kein Link, keine Angaben — beides ist
  nicht mehr zu haben. Das Abzeichen „Kurs gelöscht“ bleibt die Auskunft.
- **Kurs ohne Stundenplanzeile:** keine Zeitangabe, nur der Raum, wenn einer da ist.
  Ein Kurs ohne Termine kommt vor und ist kein Fehler (PROJ-110).
- **Vorgemerkte Umbenennung** (`pending_name`, PROJ-51): Gezeigt wird der Name, unter dem
  der Kurs heute läuft — derselbe, der auch in den Listen steht. Die Vormerkung zu
  zeigen wäre hier eine zweite Auskunft an einer Stelle, wo es um Identität geht.
- **Langer Name plus Angaben** auf schmalem Bildschirm (375 px): Die Angaben stehen unter
  dem Namen, nicht dahinter, und die Zeile bricht nicht die Tabelle.
- **Ein Kurs, der durch einen Filter der Kursliste ausgeschlossen ist:** Der Link muss
  ihn trotzdem zeigen — sonst führt er ins Leere, und das ist die Art Fehler, die
  PROJ-92 („Ein Druck darf nicht ins Nichts gehen“) abgeschafft hat.
- **Lehrkraft als Benutzer:** `/admin/kurse` bleibt Admin-Sache. Die drei Stellen sind
  ohnehin nur für Admins erreichbar, es entsteht also kein neuer Weg für eine
  Lehrkraft.

## Technical Requirements
- Keine zusätzliche Abfrage je Zeile. Wochentag, Uhrzeit und Raum werden mit der
  bestehenden Abfrage der jeweiligen Seite mitgeladen (im Finanzüberblick liegt der
  Wochentag bereits vor, weil daraus die Termine gerechnet werden).
- Tippflächen mindestens 44 px, wie im Projekt üblich.
- Der Link ist ein echter Link (neuer Tab per Mittelklick ebenso möglich), kein
  Knopf mit Navigation im Code.

## Open Questions
- [ ] Sollen die Unterscheidungsangaben auch dort erscheinen, wo heute schon Zeit und
      Raum in eigenen Spalten stehen (etwa im Stundenplan)? Dort wäre es Wiederholung —
      zu beurteilen, wenn die drei Stellen im Gebrauch sind.

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Angaben in der Zeile **und** Link, nicht eines von beiden | Die Angaben lösen den häufigen Fall ohne Seitenwechsel; der Link deckt den Rest ab, wenn zwei Kurse sich erst an Lehrkraft oder Zeitraum unterscheiden | 2026-12-09 |
| Ziel ist `/admin/kurse` mit hervorgehobener Zeile, nicht die öffentliche Kursseite | Die öffentliche Seite wirft für einen beendeten Kurs `notFound` — und beendete Kurse sind im Finanzüberblick der Normalfall. Ein Link, der ins Nichts führt, ist schlimmer als keiner | 2026-12-09 |
| Der Link öffnet einen neuen Tab | An allen drei Stellen will man nachsehen und zurückkommen. Im Bestätigen-Dialog wäre ein Wechsel im selben Tab sogar schädlich: Die halb ausgefüllte Eingabe wäre weg | 2026-12-09 |
| Der Link hebt die Zeile hervor, statt die Bearbeitung zu öffnen | Nachsehen ist der Zweck, nicht ändern. Ein Bearbeiten-Dialog, der sich von selbst öffnet, lädt zu einer Änderung ein, die niemand vorhatte | 2026-12-09 |
| Ein Filter darf den verlinkten Kurs nicht verbergen | Sonst führt der Link auf eine Liste, in der der Kurs fehlt — derselbe Fehler wie ein Druck ins Nichts (PROJ-92) | 2026-12-09 |
| Gleiche Kursnamen bleiben erlaubt | Sie entstehen aus dem Betrieb (derselbe Kurs an zwei Tagen, zwei Staffeln). Sie zu verbieten hätte den Betreiber gegen die Wirklichkeit gestellt; unterscheidbar müssen sie sein, nicht einzigartig | 2026-12-09 |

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

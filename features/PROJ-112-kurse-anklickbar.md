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
- [ ] Wenn die Kursverwaltung eines Tages blättert (PROJ-35), muss der Link die richtige
      Seite mittreffen. Heute lädt sie alle Kurse, der Fall tritt nicht ein — bei PROJ-35
      mitzudenken.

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
| Ein gemeinsamer Baustein „Kurshinweis“ für alle drei Stellen | Dreimal gebaut läuft dreimal auseinander; beim nächsten Randfall müsste man an drei Stellen daran denken | 2026-12-09 |
| Keine Migration, keine neuen Felder | Wochentag, Beginn und Raum stehen schon in der Datenbank. Gebraucht wird nur, dass die drei Seiten sie mitlesen — in derselben Abfrage, nicht in einer zusätzlichen je Zeile | 2026-12-09 |
| Der Link nennt den Kurs zweimal: als Angabe und als Sprungmarke | Das Scrollen übernimmt dann der Browser. Weniger Technik, und ein kopierter Link verhält sich wie ein geklickter | 2026-12-09 |
| Der genannte Kurs wird von der Filterregel ausgenommen, statt den Schalter „beendete zeigen“ umzulegen | Der Schalter ist Zustand im Browser. Aus der Adresse abgeleiteter Zustand veraltet beim nächsten Klick — genau die Falle, die BUG-2 in PROJ-110 war. Eine Ausnahme merkt sich nichts und kann deshalb nicht veralten | 2026-12-09 |
| Echter Link mit neuem Tab statt Navigation im Code | Mittelklick und Rechtsklick funktionieren wie überall; der Bestätigen-Dialog wird gar nicht verlassen, die Eingabe bleibt | 2026-12-09 |
| Keine neuen Pakete | Tabelle, Dialog, Abzeichen und Verlinkung sind vorhanden | 2026-12-09 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)

**In einem Satz:** Ein einziger, überall gleicher Baustein „Kurshinweis“ ersetzt an drei
Stellen den nackten Kursnamen — und die Kursverwaltung lernt, einen genannten Kurs zu
zeigen und hervorzuheben.

### A) Aufbau der Oberfläche

```
Neuer, gemeinsamer Baustein: Kurshinweis
+-- Kursname, anklickbar, öffnet einen neuen Tab
|   \-- ohne Kurs (gelöscht): nur Text, kein Link
+-- darunter klein: Wochentag · Beginn · Raum
    \-- es steht nur da, was bekannt ist — nichts wird ergänzt

Eingesetzt an drei Stellen:

Buchungsanfragen  (/admin/buchungen)
+-- Liste der Anfragen ............. Kurshinweis je Zeile
+-- Bestätigen-Dialog .............. Kurshinweis über dem Formular
+-- Stapel-Vorschlagsliste ......... Kurshinweis je Zeile   (PROJ-48)

Finanzüberblick   (/admin/finanzen)
+-- Kursliste ...................... Kurshinweis in der ersten Spalte

Kurskosten        (/admin/finanzen/kurskosten)
+-- Tabelle ........................ Kurshinweis in der ersten Spalte
+-- Dialog „Kosten für …“ .......... Kurshinweis im Kopf
+-- Zeile eines gelöschten Kurses .. Name als Text, kein Link

Ziel des Links: Kursverwaltung (/admin/kurse)
+-- die genannte Zeile ist hervorgehoben und wird angesprungen
+-- der genannte Kurs ist sichtbar, auch wenn er beendet ist
+-- unbekannte Kennung: Hinweis über der Liste, Liste öffnet normal
```

### B) Welche Angaben gebraucht werden

Drei Angaben je Kurs: **Wochentag, Beginn, Raum.** Alle drei stehen schon in der
Datenbank — im Stundenplan des Kurses und an seinem Raum. **Keine neue Tabelle, keine
neue Spalte, keine Migration.**

Was fehlt, ist, dass die drei Seiten sie mitlesen:

| Stelle | Liest heute | Fehlt |
|--------|-------------|-------|
| Buchungsanfragen | Name und Preis des Kurses | Wochentag, Beginn, Raum |
| Finanzüberblick | Wochentag (daraus werden die Termine gerechnet) | Beginn, Raum |
| Kurskosten | Name und Kurszeitraum | Wochentag, Beginn, Raum |

Jeweils dieselbe Abfrage, um ein paar Felder erweitert — **keine zusätzliche Abfrage je
Zeile.** Das ist die Bedingung aus den Technical Requirements und der Grund, warum dieses
Feature keine Seite langsamer macht.

### C) Tech-Entscheidungen und warum

**1. Ein gemeinsamer Baustein statt drei Mal dasselbe.** Der Kurshinweis sieht an allen
drei Stellen gleich aus und verhält sich gleich. Dreimal gebaut würde er dreimal
auseinanderlaufen, und beim nächsten Randfall (ein gelöschter Kurs, ein Kurs ohne
Termin) müsste man an drei Stellen daran denken.

**2. Das Anspringen macht der Browser, nicht die Anwendung.** Der Link nennt den Kurs
zweimal: einmal als Angabe für die Seite — daraus entstehen Hervorhebung und der Hinweis
bei unbekannter Kennung — und einmal als Sprungmarke. Das Scrollen zur Zeile erledigt der
Browser dann von selbst. Das ist weniger Technik, es funktioniert ohne Umwege, und ein
kopierter Link tut dasselbe wie ein geklickter.

**3. Der genannte Kurs ist immer sichtbar — statt einen Schalter umzustellen.** Die
Kursverwaltung verbirgt beendete Kurse hinter einem Schalter, und beendete Kurse sind im
Finanzüberblick der Normalfall. Der naheliegende Weg wäre, diesen Schalter beim Öffnen
umzulegen — und er wäre falsch: Der Schalter ist Zustand im Browser, und Zustand, der
beim ersten Aufruf aus der Adresse abgeleitet wird, veraltet beim nächsten Klick. Genau
diese Falle war BUG-2 in PROJ-110. Stattdessen bekommt die Filterregel eine Ausnahme:
Der genannte Kurs wird gezeigt, was der Schalter auch sagt. Die Ausnahme kann nicht
veralten, weil sie nichts sich merkt.

**4. Neuer Tab über einen echten Link.** Kein Knopf, der im Code navigiert — dann
funktionieren Mittelklick und Rechtsklick wie überall sonst, und im Bestätigen-Dialog
bleibt die halb ausgefüllte Eingabe stehen, weil die Seite gar nicht verlassen wird.

**5. Kein Link ohne Ziel.** Zwei Fälle, beide ausdrücklich: Eine Kostenzeile ohne Kurs
(PROJ-110, BUG-3) bekommt keinen Link, weil es kein Ziel mehr gibt. Und eine Kennung, die
es nicht gibt, führt zu einem Hinweis über der geöffneten Liste, nicht zu einer leeren
Seite. Dieselbe Linie wie PROJ-92.

**6. Keine neuen Pakete.** Tabelle, Abzeichen, Dialog und Link sind vorhanden.

### D) Abhängigkeiten

Keine neuen. Verwendet werden vorhandene Bausteine (shadcn/ui-Tabelle und -Dialog) und
die Verlinkung von Next.js.

### Was dieses Design nicht löst

- **Kurse, die in Name, Tag, Beginn und Raum übereinstimmen** — zwei Staffeln im selben
  Zeitfenster. Die unterscheidet erst der Klick, an Lehrkraft und Zeitraum. Genau deshalb
  gibt es beides und nicht nur die Angaben in der Zeile.
- **Eine blätternde Kursliste.** Heute lädt die Kursverwaltung alle Kurse, deshalb trifft
  der Sprung immer. Kommt PROJ-35 (Pagination) irgendwann, muss der Link die richtige
  Seite mittreffen — als Notiz in den Open Questions festgehalten.

## Umsetzung (Frontend)

**Am 2026-12-09**, Design am selben Tag freigegeben. Keine Migration, keine neue
Server Action, kein neuer Endpunkt — die Arbeit verteilt sich auf einen neuen Baustein,
vier erweiterte Abfragen und die Kursliste der Verwaltung.

| Datei | Was sich geändert hat |
|-------|------------------------|
| `src/components/admin/kurshinweis.tsx` (**neu**) | Der gemeinsame Baustein: Name als Link in einem neuen Tab, darunter Wochentag · Beginn · Raum. Ohne Kurskennung bleibt der Name Text. Dazu zwei kleine, geprüfte Funktionen: `kursangabenText` (nennt nur, was bekannt ist) und `kursAdresse` (die Adresse mit Angabe und Sprungmarke) |
| `src/app/admin/kurse/page.tsx` | Nimmt die Kurskennung aus der Adresse und reicht sie durch |
| `src/components/admin/courses/course-manager.tsx` | Die Ausnahme an der Filterregel (der genannte Kurs ist immer sichtbar), die Sprungmarke an der Zeile, die Hervorhebung, und der Hinweis, wenn es den Kurs nicht mehr gibt |
| `src/app/admin/buchungen/page.tsx` | Abfrage um Kurskennung, Stundenplan und Raum erweitert |
| `src/components/admin/bookings/booking-manager.tsx` | Kurshinweis an drei Stellen: Zeile der Anfrage, Kopf des Bestätigen-Dialogs, Stapel-Vorschlagsliste |
| `src/app/admin/finanzen/page.tsx`, `src/lib/finanzen/laden.ts`, `src/components/admin/finanzen/kursliste.tsx` | Beginn und Raum reisen mit den Terminen mit (der Wochentag war schon da), die Kursliste zeigt den Kurshinweis |
| `src/app/admin/finanzen/kurskosten/page.tsx`, `src/components/admin/finanzen/kurskosten-manager.tsx` | Kurshinweis in der Zeile und die Angaben im Dialogkopf; die Zeile eines gelöschten Kurses bleibt ohne Link |

**Nachgesehen statt angenommen:** Dass die verschachtelte Abfrage
(Buchung → Kurs → Stundenplan) wirklich ein einzelnes Objekt liefert und nicht eine
Liste, ist an der Testdatenbank geprüft — ebenso, dass ein Kurs **ohne** Stundenplanzeile
dort `null` zurückgibt. Genau dieser Fall führt zur stillen Zeile ohne Angaben, und er
kommt in den Daten vor.

**Prüfungen:** 8 neue für den Baustein, 2 neue in den Kurskosten (Link vorhanden /
gelöschter Kurs ohne Link). Gesamtlauf `src/`: **1385 Prüfungen in 104 Dateien grün**,
Lint und Build durch.

**Was noch nicht geprüft ist:** der Weg durch die Oberfläche — ob der Sprung in der
Kursverwaltung wirklich bei der richtigen Zeile landet, ob die Hervorhebung zu sehen ist,
ob der Preis im Bestätigen-Dialog einen Klick auf den Kurslink überlebt, und ob ein
beendeter Kurs über den Link sichtbar wird. Das gehört in den QA-Lauf.

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_

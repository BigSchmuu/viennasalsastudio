# PROJ-112: Kurse anklickbar — von der Zahl zum Kurs

## Status: Deployed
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
| Die Ausnahme für den genannten Kurs sitzt in der Abfrage, nicht nur in der Anzeige | Level und Tanzstil filtert die Seite in der Datenbank. Eine Ausnahme nur in der Anzeige käme zu spät: Der Kurs wäre gar nicht geladen — genau das war BUG-1 | 2026-12-09 |
| Die Kurskennung wird auf ihre Form geprüft, bevor sie in den Filter geht | Sie wird als Text in einen PostgREST-Ausdruck gesetzt. Ohne Prüfung hängt ein Wert wie `x,name.like.*` eigene Bedingungen an, die Abfrage scheitert, und die Kursliste ist leer | 2026-12-09 |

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

**Was die Umsetzung offen ließ** — ob der Sprung in der Kursverwaltung wirklich bei der
richtigen Zeile landet, ob die Hervorhebung zu sehen ist, ob der Preis im
Bestätigen-Dialog einen Klick auf den Kurslink überlebt, und ob ein beendeter Kurs über
den Link sichtbar wird —, ist im QA-Lauf vom selben Tag gemessen worden: alle vier
belegt, siehe unten.

## QA Test Results

**Geprüft:** 2026-12-09
**Umgebung:** Testdatenbank (eigenes Supabase-Projekt), Dev-Server auf `http://localhost:3100` mit `.env.test`
**Profile:** chromium (Desktop Chrome, 1280 px) und Mobile Safari (iPhone 13, 390 px); der schmale Fall zusätzlich bei 375 px gemessen
**Prüfer:** QA (Claude)

### Wie geprüft wurde

| Ebene | Was sie beweist | Umfang |
|-------|-----------------|--------|
| Baustein — `src/components/admin/kurshinweis.test.tsx` | Die Angabenzeile nennt nur, was bekannt ist; ohne Kennung kein Link; Montag ist Wochentag 0 | 9 Prüfungen |
| Seite — `src/components/admin/finanzen/kurskosten-manager.test.tsx`, `src/lib/finanzen/laden.test.ts` | Link in der Kostenzeile, kein Link beim gelöschten Kurs, die Angaben reisen mit den Terminen mit | 18 Prüfungen |
| Oberfläche — `tests/PROJ-112-kurse-anklickbar.spec.ts` | Der Weg, den der Betreiber geht: klicken, springen, zurückkommen — und der Preis, der dabei stehen bleibt | 16 Prüfungen **je Profil** |

Die Oberflächenprüfungen laufen im Modus `serial` unter dem Präfix `E2E112`, an
**zwei gleichnamigen Kursen** im März 2023 — dem Fall, um den es geht. Sie räumen vor
**und** nach dem Lauf, mit Zählprüfung auf Reste, und sie löschen die verwaisten
Kostenzeilen zuerst: Seit PROJ-110/BUG-3 steht `course_costs.course_id` auf
`on delete set null`, ein Kurs mit Kostenzeile hinterlässt also beim Löschen genau die
Zeile, die eine Aufräumung über `course_id` nicht mehr findet.

Der Zeitraum ist bewusst weit weg vom Tagesgeschäft, und geprüft wird nur an eigenen
Zeilen. Eine Prüfung gegen die Gesamtzahlen der Seite wäre falsch: Diese Datenbank ist
keine leere Bühne.

Vor dem Lauf holt der Vorablauf einmal `/login`. Auf WebKit brauchte der
Entwicklungsserver für die erste Übersetzung dieser Seite länger als die drei
Anmeldeversuche einer Prüfung zusammen (49,6 s) — die erste Prüfung der Datei scheiterte
dann an der Anlaufzeit und nicht an ihrem Gegenstand. Genau die Sorte wechselnder
Fehlschlag, die nach einem Fehler im Code aussieht und keiner ist.

### Abnahmekriterien

**14 Kriterien: 14 erfüllt.** Ein Befund liegt daneben, nicht darin — siehe BUG-1.

#### Überall gleich — 5/5
- [x] Kurs mit Stundenplanzeile zeigt Wochentag, Uhrzeit und Raum → „unterscheidet zwei gleichnamige Kurse an Wochentag, Beginn und Raum“: zwei Zeilen, ein Name, zwei verschiedene Angaben, zwei verschiedene Ziele
- [x] Kurs ohne Stundenplanzeile nennt nur, was bekannt ist → „behauptet nichts über einen Kurs ohne Stundenplanzeile“: der Raum steht da, kein Trennzeichen und kein „—“
- [x] Klick öffnet einen neuen Tab, die Seite bleibt stehen → „öffnet den Kurs in einem neuen Tab und lässt die Seite stehen“: der Ausgangstab steht noch auf den Kurskosten
- [x] Die Zeile ist hervorgehoben und im Bild, auch wenn ein Filter sie sonst ausgeschlossen hätte → „hebt die genannte Zeile hervor und springt sie an“ **und** „zeigt den genannten Kurs, obwohl er beendet ist“
- [x] Unbekannte Kennung öffnet die Liste normal, mit Hinweis → „meldet einen Kurs, den es nicht mehr gibt, statt eine leere Seite zu zeigen“

#### Buchungsanfragen — 3/3
- [x] Kursname in der Zeile anklickbar und ergänzt → „macht den Kurs in der Buchungsanfrage anklickbar“
- [x] Eingetippter Preis übersteht den Klick auf den Kurslink → „behält den eingetippten Preis, wenn im Bestätigen-Dialog der Kurs geöffnet wird“: 77,77 eingetippt, Link geklickt, Dialog offen, Preis noch drin
- [x] Stapel-Vorschlagsliste genauso ergänzt und anklickbar → „ergänzt die Kursnamen auch in der Stapel-Vorschau“ (die Prüfung bricht bewusst ab, statt zu bestätigen — sie soll kein Abo hinterlassen)

#### Finanzüberblick — 3/3
- [x] Kursliste anklickbar und ergänzt → „zeigt Angaben und Link im Finanzüberblick“
- [x] Zwei gleichnamige Kurse an den Angaben zu unterscheiden → dieselbe Prüfung: vier Termine am Montag, fünf am Mittwoch, jede Zeile mit ihrem eigenen Ziel
- [x] Angaben und Link bleiben nach einem Wechsel des Zeitraums → dieselbe Prüfung, zweiter Teil: Zeitraum über „Anwenden“ gewechselt, beide Zeilen wieder nachgesehen

#### Kurskosten — 3/3
- [x] Kurs in der Liste anklickbar und ergänzt → „unterscheidet zwei gleichnamige Kurse“
- [x] Gelöschter Kurs **ohne** Link → „lässt den Namen eines gelöschten Kurses ohne Link“: Abzeichen „Kurs gelöscht“ da, Name als Text, kein Link
- [x] Dialog nennt die Angaben → „nennt die Angaben auch im Kurskosten-Dialog“

### Randfälle

- [x] **Gelöschter Kurs:** kein Link, keine Angaben, Abzeichen bleibt die Auskunft — gemessen
- [x] **Kurs ohne Stundenplanzeile:** kein erfundener Wochentag — gemessen. Kein Sonderfall: 30 von 57 Kursen der Testdatenbank haben keine Stundenplanzeile
- [x] **Langer Name plus Angaben auf 375 px:** `scrollWidth` = `clientWidth` = 375, mit **und** ohne einen 105 Zeichen langen Kursnamen. Die Seite scrollt nicht seitwärts; die breite Tabelle scrollt in ihrem eigenen Behälter (`overflow-auto` in `src/components/ui/table.tsx`) — die Zeile bricht die Tabelle nicht
- [x] **Ein Kurs, den ein Filter ausschließt:** über den Link sichtbar, obwohl beendet — und der Schalter „Beendete anzeigen“ bleibt dabei stehen. Gezeigt wird die Ausnahme, nicht ein umgelegter Schalter. Die Ausnahme gilt auch wirklich nur dem genannten Kurs: ein anderer beendeter Kurs bleibt verborgen
- [x] **Lehrkraft als Benutzer:** `/admin/kurse?kurs=…` als Lehrkraft aufgerufen landet nicht in der Kursverwaltung — der Link macht keinen neuen Weg auf
- [x] **Vorgemerkte Umbenennung (`pending_name`, PROJ-51):** am Code geprüft, nicht im Browser. Alle vier Abfragen lesen `name`, keine liest `pending_name` — gezeigt wird also der Name, unter dem der Kurs heute läuft. Dass daran nichts zu messen war, ist hier die Auskunft: Es gibt keine Stelle, an der die Vormerkung hereinkäme

### Sicherheitsprüfung (Red Team)

- [x] **Anmeldung:** `/admin/kurse` bleibt hinter der Anmeldung; als Lehrkraft angemeldet kein Zugang (geprüft)
- [x] **Berechtigung:** kein neuer Weg. Das Ziel des Links ist dieselbe Verwaltungsseite, die der Betreiber über das Menü erreicht; die drei Ausgangsstellen sind ohnehin Admin-Sache
- [x] **Fremde Kennung:** `?kurs=` wird ausschließlich mit vorhandenen Kurs-Kennungen verglichen, nie in eine Abfrage gegeben. `' OR 1=1--`, `<script>alert(1)</script>`, `../../etc/passwd` und `null` liefern alle HTTP 200, den Hinweis und die vollständige Liste — kein Fehler 500, keine Einschleusung
- [x] **Kursname, der nach Skript aussieht:** ein Kurs namens `<img src=x onerror="document.title='XSS112'">` erscheint als Text. Null `img`-Elemente, Seitentitel unverändert
- [x] **Neuer Tab:** `rel="noreferrer"` — der neue Tab bekommt keinen Zugriff auf das Fenster, aus dem er geöffnet wurde, und schickt keine Herkunft mit
- [x] **Keine neuen Daten in den Antworten:** die vier Abfragen holen Wochentag, Beginn und Raumnamen dazu — nichts Personenbezogenes
- [x] **Keine neue Schnittstelle, kein neuer Endpunkt**, also auch keine neue Stelle zum Begrenzen

### Konsole und Markup

Auf allen vier Seiten — Kurskosten, Finanzüberblick, Buchungsanfragen, Kursverwaltung
mit genanntem Kurs — und mit offenem Bestätigen-Dialog: **keine Fehler, keine
React-Warnung, keine Hydrationsmeldung.** Die einzige Meldung ist der
`getSession`-Hinweis von Supabase, der auf jeder Verwaltungsseite steht und älter ist als
dieses Feature. Die Prüfung auf Blockelemente in Absätzen
(`tests/markup-verschachtelung.test.ts`) ist grün.

### Regressionsprüfung

`npx vitest run src`: **1385 Prüfungen in 104 Dateien grün.** Lint und `tsc --noEmit`
sauber. Die drei berührten Nachbarfeatures sind in den eigenen Prüfungen mitgelaufen:
PROJ-48 (Stapel-Vorschau), PROJ-110 (Kurskosten, Kursliste, gelöschter Kurs) und PROJ-3
(Kursverwaltung mit Filter und Sortierung).

### Gefundene Fehler

#### BUG-1 — der Hinweis behauptet eine Löschung, die nicht stattgefunden hat

- **Schwere:** Medium
- **Wo:** `/admin/kurse`, nachdem man einem Kurslink gefolgt ist und dann die Liste filtert
- **So nachzustellen:**
  1. Im Finanzüberblick oder in den Kurskosten einen Kurs anklicken — der neue Tab öffnet `/admin/kurse?kurs=<Kennung>`, die Zeile ist hervorgehoben
  2. Dort „Level filtern“ auf ein Level stellen, das dieser Kurs nicht hat (ebenso „Tanzstil filtern“)
  3. **Erwartet:** Die Zeile verschwindet — der Filter wurde ja gesetzt —, ohne eine Behauptung über den Kurs
  4. **Tatsächlich:** Über der Liste steht „Den aufgerufenen Kurs gibt es nicht mehr — vermutlich wurde er gelöscht.“ Der Kurs läuft und ist nicht gelöscht
- **Gemessen am 2026-12-09:** `?kurs=<Kennung>&level=advanced` bei einem Kurs mit Level `beginner` — Hinweis 1, Zeile 0. Vor dem Filtern: Hinweis 0, Zeile sichtbar
- **Woran es liegt:** Der Levelfilter nimmt jeden vorhandenen Adressteil mit, `kurs` eingeschlossen (`applyListFilter` in `course-manager.tsx`), und die Seite filtert Level und Tanzstil in der Abfrage (`.eq(…)` in `src/app/admin/kurse/page.tsx`). Der genannte Kurs ist dann gar nicht in `courses` — und `genannterFehlt` kann „weggefiltert“ nicht von „nicht mehr vorhanden“ unterscheiden
- **Was es kostet:** Der naheliegende Ausweg, „Filter zurücksetzen“, wirft auch `kurs` weg; die Hervorhebung ist damit weg, und man muss zurück zum Ausgangstab
- **Nicht am Feature vorbei:** Der Hinweis ist selbst eine Zusage dieses Features („keine leere Seite und kein Fehler“). Dass er stattdessen etwas Falsches sagt, ist genau die Sorte Behauptung, die PROJ-110/BUG-1 abgeschafft hat
- **Priorität:** vor der Auslieferung — es ist nichts gepusht, also kostet die Behebung hier nichts außer der Behebung selbst

**Behoben am 2026-12-09.** Entschieden wurde die erste von drei Möglichkeiten: Der
genannte Kurs bleibt sichtbar, so wie beim Beendet-Filter. Das ist die Festlegung, die
schon in den Produktentscheidungen steht.

| Datei | Was sich geändert hat |
|-------|------------------------|
| `src/app/admin/kurse/page.tsx` | Level- und Tanzstilfilter nehmen den genannten Kurs aus: statt `.eq(…)` ein `or(<Filter>, id.eq.<Kennung>)`. Zwei Filter nebeneinander bleiben eine Ausnahme — der genannte Kurs erfüllt beide Bedingungen |
| `src/components/admin/courses/course-manager.tsx` | Ein Satz an der Zeile, die dem Filter widerspricht: „Der hervorgehobene Kurs passt nicht zum gesetzten Filter.“ Ohne ihn wäre die Zeile selbst eine kleine Unwahrheit |

**Die Kennung geht damit als Text in einen Datenbankfilter** — und wird deshalb vorher
auf ihre Form geprüft. Ein Wert wie `x,name.like.*` würde sonst eigene Filterbedingungen
einschmuggeln; die Abfrage scheiterte, und die Kursliste wäre leer. Level und Tanzstil
standen schon auf einer Liste erlaubter Werte, die Kennung bekommt jetzt ihre Form
geprüft. Drei neue Prüfungen halten das fest: der Kurs bleibt trotz Levelfilter sichtbar,
eine unbekannte Kennung wird auch bei gesetztem Filter gemeldet, und `x,name.like.*`
lässt die Liste unversehrt.

### Zusammenfassung

- **Abnahmekriterien:** 14/14 erfüllt
- **Randfälle:** 6/6 — fünf gemessen, einer (`pending_name`) am Code
- **Prüfzahlen:** 27 Baustein- und Seitenprüfungen, 1385 in `src` gesamt, **32 Oberflächenprüfungen** (16 je Profil, chromium und Mobile Safari)
- **Gefundene Fehler:** 1 (0 kritisch, 0 hoch, 1 mittel, 0 niedrig) — **behoben und nachgeprüft**
- **Sicherheit:** bestanden
- **Produktionsreif:** ja. Kein offener Befund; Lint, `tsc --noEmit` und `npm run build` sauber

## Deployment

**Ausgeliefert am 2026-12-09.**

| | |
|---|---|
| Produktion | `https://app.viennasalsastudio.at` |
| Auslieferung | `dpl_G22j15EQJBW86neRpPSVHejr5ZaG` (Ready, Build 53 s) |
| Stand | `4b4a40b` — fünf Commits, von der Spezifikation bis zur Behebung von BUG-1 |
| Marke | `v1.112.0-PROJ-112` |

**Keine Migration, keine neue Umgebungsvariable.** Das war die Bedingung, unter der dieses
Feature ohne Vorarbeit des Betreibers ausgeliefert werden konnte: Wochentag, Beginn und
Raum standen schon in der Datenbank.

**Nach der Auslieferung geprüft:** Startseite, Kurskatalog und `/admin/kurse` antworten;
`/admin/kurse?kurs=…` ohne Anmeldung leitet mit 307 auf `/login?redirect=/admin` — der
neue Adressteil öffnet keinen Weg an der Anmeldung vorbei. Weiter wurde in der Produktion
nicht nachgesehen: Dort liegen Kundendaten, und die haben in dieser Konversation nichts zu
suchen.

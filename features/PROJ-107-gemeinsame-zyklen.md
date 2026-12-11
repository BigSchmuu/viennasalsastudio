# PROJ-107: Ein gemeinsamer Zahlungszyklus für alle, eingetragen statt gerechnet

## Status: Deployed
**Created:** 2026-11-17
**Last Updated:** 2026-12-11 (in Produktion: Stufe 1, 2 und 3 — Stufe 3 mit Marke `v1.107.1-PROJ-107`, der Textnachtrag mit `v1.107.2-PROJ-107`)

## Dependencies
- Requires: PROJ-7 (SEPA-Lastschrift) — der Lauf, der künftig am Zyklus hängt
- Requires: PROJ-70 (Einzug nur nach Unterrichtswochen) — die Sperre, die ersetzt wird
- Requires: PROJ-96 (Kündigungsfrist bis Sonntag) — die Frist, die bleibt, aber ein Datum für alle wird
- Requires: PROJ-98 (Zahlungszyklen bei den Barzahlern) — das Vorbild: ein Zyklus als Datensatz mit erstem und letztem Tag
- Requires: PROJ-51 (Kurszeitraum und Ferien) — die Schließungen, die künftig beim Anlegen eines Zyklus berücksichtigt werden, nicht beim Rechnen
- Berührt: PROJ-91 / PROJ-97 (Upgrade-Differenz), PROJ-102 (Studierendenpreis endet mit 28), PROJ-10 (Rechnungsarchiv), PROJ-103 (die Gründe im Lauf)
- Berührt die AGB in beiden Sprachen (`terms-de.tsx`, `terms-en.tsx`): Der Fristsatz, den PROJ-96 dort verankert hat, wird in Stufe 2 wieder gestrichen. Der ursprüngliche Satz — Kündigung „wird zum Ende des jeweils laufenden 4-Wochen-Zyklus wirksam" — stimmt dann wieder, mit dem Zyklus des Studios statt dem des einzelnen Abos
- Löst ab: PROJ-106 (Warnung beim Verwerfen) — unnötig, sobald das Zyklusende eine eingetragene Tatsache ist und nicht aus einem Lauf gerechnet wird. **Am 2026-11-19 geprüft und geschlossen**, siehe den Abschnitt „PROJ-106 entfällt" weiter unten

## Anlass

Im Studio gibt es längst **einen** Zahlungszyklus für alle. Nur im System nicht: Dort hat
jedes Abo seinen eigenen Rhythmus, verankert an seiner letzten Abbuchung, und jede
Schließung treibt die Abos weiter auseinander. Die Abweichung ist ein Artefakt der
Software, nicht des Betriebs.

Am 2026-11-17 hat das zum ersten Mal Geld gekostet — fast. Ein Abo verschwand aus einem
Lauf, und die Suche nach dem Grund legte vier verschiedene Begriffe von „Zyklus" frei:

| Wo | Regel | Ferien |
|---|---|---|
| Einzug (PROJ-70, TypeScript) | letzter Einzug + 28 Tage + Ferientage | ja |
| Kündigung (PROJ-96, SQL) | Spiegel der obigen Regel, zweite Fassung | ja |
| Studierendenpreis (PROJ-102, `next_cycle_end`) | Ankerdatum + 28 · k | **nein** |
| Barzahler (PROJ-98) | **eingetragen**: erster und letzter Tag | entfällt |

Drei abgeleitet, einer eingetragen — und der eingetragene ist der einzige, der noch nie
Ärger gemacht hat. Die Migration zu PROJ-96 warnt selbst: „ACHTUNG: Dieselbe Regel steht
damit zweimal im Projekt", zusammengehalten nur von einem Test, der beide Fassungen über
dieselben Eingaben vergleicht. Die dritte Fassung ist nicht einmal ferienbewusst: Ein Kunde
kann von der Preisankündigung ein anderes Zyklusende genannt bekommen als vom
Kündigungsdialog — für dasselbe Abo.

Dazu kommt, was am 2026-11-17 tatsächlich passiert ist: Weil das Kündigungsdatum aus dem
jüngsten Lauf gerechnet wird, **Entwürfe mitgezählt**, stand nach dem Verwerfen eines
Entwurfs ein Enddatum da, zu dem die passende Abbuchung fehlte. Diese ganze Fehlerklasse
verschwindet, sobald der Zyklus eingetragen wird.

## Die Regel in einem Absatz

Ein **Zyklus** ist ein Datensatz: erster Tag, letzter Tag, angelegt von der Verwaltung im
Voraus. **Kein Tag gehört zu zwei Zyklen** — das verbietet die Datenbank. Lückenlosigkeit ist
dagegen Vorbelegung und Warnung im Formular, nicht Verbot (Korrektur vom 2026-11-17, siehe
Decision Log). Vier Wochen sind nur noch der
**Vorschlag** beim Anlegen; wer schließt, verschiebt das Ende beim Anlegen von Hand. Alles
andere wird daraus abgeleitet: Ein Lauf zieht je Abo **einmal je Zyklus** ein. Eine
Kündigung wirkt zum Ende des Zyklus, in dem sie eingeht, mit Frist am letzten Sonntag
davor. Die Preisankündigung und die Upgrade-Differenz lesen dieselben Daten. Die Rechnung
nennt den Zeitraum, für den gezahlt wurde.

Wer **mitten im Zyklus** einsteigt, zahlt den **vollen** Beitrag für diesen Zyklus. Wer das
nicht will, bucht bis zum nächsten Zyklus Einzelstunden (`dropin_pricing` gibt es bereits)
und startet das Abo dann. Es gibt keine Teilbeträge — das ist die Entscheidung, die dieses
Vorhaben überhaupt klein hält.

**Der erste Zyklus im System ist 30.11.2026 bis 10.01.2027.** 42 Kalendertage: vier
Kurswochen (28 Tage) plus die zweiwöchige Weihnachtspause. Es gibt nichts zu überbrücken —
der laufende Zyklus wird noch mit dem bestehenden Verfahren eingezogen, ab dem 30.11. starten
alle Abos gemeinsam. Der Folgezyklus beginnt am 11.01.2027.

Diese Angaben des Betreibers stimmen auf den Tag mit der bestehenden Rechnung überein
(30.11. + 28 Tage = 28.12., plus 14 Schließtage = 11.01.2027 als erster Tag des Folgezyklus).
**Die Formel war nie falsch — nur ihr Anker.** Jedes Abo hing an seiner eigenen letzten
Abbuchung statt am Zyklus des Studios.

## User Stories

1. **Als Betreiber** will ich die Zahlungszyklen im Voraus eintragen, damit Einzug,
   Kündigungsfrist und Preisankündigung alle von denselben zwei Daten sprechen.
2. **Als Betreiber** will ich ein Zyklusende beim Anlegen verschieben können, wenn das
   Studio geschlossen hat, statt mich auf eine Rechnung zu verlassen, die ich nicht sehe.
3. **Als Betreiber** will ich einen Lauf zu einem Zyklus anlegen und darauf vertrauen, dass
   jedes Abo darin genau einmal vorkommt.
4. **Als Betreiber** will ich beim Anlegen eines Abos wählen, ob es im laufenden Zyklus
   beginnt (voller Beitrag) oder erst im nächsten.
5. **Als Betreiber** will ich eine Kündigungsfrist, die für alle derselbe Tag ist, damit ich
   sie aushängen und ankündigen kann.
6. **Als Kunde** will ich auf meiner Rechnung sehen, für welchen Zeitraum ich gezahlt habe.
7. **Als Kunde** will ich im Profil ein Zyklusende sehen, das mit dem übereinstimmt, das mir
   bei einer Preisänderung genannt wird.

## Out of Scope

- **Keine Teilbeträge, keine anteilige Abrechnung.** Betreiberentscheidung 2026-11-17: Wer
  mitten im Zyklus einsteigt, zahlt voll oder bucht Einzelstunden. Daran hängt der ganze
  Umfang dieses Vorhabens.
- **Keine Umstellung von Bestandsabos.** Es gibt keine Lücke und keinen Überhang: Der
  gemeinsame Rhythmus existiert im Betrieb schon, der laufende Zyklus wird wie bisher
  eingezogen, ab dem 30.11.2026 zählt der eingetragene Zyklus.
- **Die Barzahler-Zyklen (PROJ-98) bleiben zunächst getrennt.** Sie zusammenzuführen ist
  naheliegend und steht als offene Frage — aber es ändert den Arbeitsablauf beim
  Abschließen, und das gehört nicht in dieselbe Auslieferung wie der Umstieg.
- **Kein automatisches Anlegen von Zyklen.** Vorschlagen ja, selbständig anlegen nein; ein
  Zyklus entscheidet über Geld.
- **Kein Rückdatieren oder Ändern eines Zyklus, in dem schon eingezogen wurde.** Sonst
  ändert sich im Nachhinein, wofür jemand bezahlt hat.
- **Keine Kundensicht auf die Zyklusliste.** Der Kunde sieht sein Zyklusende und seine
  Frist, nicht die Tabelle.
- **`cycle_anchor_date` wird nicht entfernt.** Es bleibt als Beitrittsdatum stehen und
  verliert nur seine Rolle in der Abrechnung.

## Acceptance Criteria

**Format:** Angenommen [Vorbedingung] / Wenn [Aktion] / Dann [Ergebnis]

### Stufe 1 — was der Umstieg am 30.11.2026 braucht

- [x] Angenommen es gibt noch keinen Zyklus, wenn der Betreiber einen anlegt, dann gibt er ersten und letzten Tag ein und die Liste zeigt ihn an
- [x] Angenommen ein Zyklus ist angelegt, wenn der Betreiber den nächsten anlegt, dann sind erster Tag (Tag nach dem Vorgänger) und letzter Tag (vier Wochen später) vorgeschlagen und beide änderbar
- [x] Angenommen für den Zeitraum sind Schließungen eingetragen, wenn der Betreiber das Formular öffnet, dann enthält der vorgeschlagene letzte Tag diese Schließtage und die Rechnung dazu ist sichtbar
- [x] Angenommen der Betreiber ändert das vorgeschlagene Ende, wenn er speichert, dann gilt sein Datum
- [x] Angenommen ein Zyklus würde sich mit einem bestehenden überschneiden, wenn der Betreiber speichert, dann wird es abgelehnt und der Grund genannt — E2E + DB-Test, sechs Lagen der Überschneidung
- [x] Angenommen der Beginn lässt eine Lücke zum letzten Zyklus, wenn der Betreiber das Feld ausfüllt, dann wird die Lücke in Tagen benannt, bevor er speichert, und das Anlegen bleibt möglich — E2E
- [x] Angenommen das Ende liegt vor dem Beginn, wenn der Betreiber speichert, dann nennt die Meldung diese Ursache und nicht eine andere — DB-Test
- [x] Angenommen in einem Zyklus wurde schon eingezogen, wenn der Betreiber ihn ändern oder löschen will, dann wird es abgelehnt
- [x] Angenommen ein Abo wurde in diesem Zyklus noch nicht eingezogen, wenn der Betreiber einen Lauf mit einem Fälligkeitstag in diesem Zyklus anlegt, dann ist das Abo darin
- [x] Angenommen ein Abo wurde in diesem Zyklus schon eingezogen, wenn der Betreiber einen zweiten Lauf im selben Zyklus anlegt, dann steht das Abo unter „Nicht aufgenommen" mit dem Grund „In diesem Zyklus schon eingezogen am [Datum]"
- [x] Angenommen ein Abo wurde im **vorigen** Zyklus eingezogen, wenn ein Lauf im neuen Zyklus angelegt wird, dann ist das Abo darin — unabhängig davon, wie viele Tage dazwischen liegen
- [x] Angenommen für den Fälligkeitstag ist kein Zyklus eingetragen, wenn ein Lauf angelegt wird, dann gilt die bisherige Vier-Wochen-Regel und der Betreiber wird darauf hingewiesen
- [x] Angenommen ein Abo beginnt erst in einem späteren Zyklus, wenn ein Lauf angelegt wird, dann steht es unter „Nicht aufgenommen" mit diesem Grund — Einheitentest + E2E

### Stufe 2 — der Rest

- [x] Angenommen ein Kunde kündigt an einem Tag innerhalb des laufenden Zyklus, wenn er bestätigt, dann wirkt die Kündigung zum Ende genau dieses Zyklus, und dieses Datum steht in der Tabelle der Zyklen
- [x] Angenommen ein Kunde kündigt am letzten Tag des Zyklus, wenn er bestätigt, dann wirkt sie noch zum Ende dieses Zyklus
- [x] Angenommen im Profil wird die Kündigung angeboten, wenn der Kunde sie öffnet, dann ist von keiner Frist mehr die Rede — genannt wird der letzte Tag des laufenden Zyklus — E2E, mit Gegenprobe auf den alten Fristsatz
- [x] Angenommen der Betreiber hat für den neuen Zyklus schon einen Lauf angelegt, wenn ein Kunde danach noch rechtzeitig kündigt, dann steht seine Position noch im Entwurf und muss entfernt werden — die Verwaltung weist im Entwurf darauf hin — E2E, samt dem Entfernen
- [x] Angenommen der Betreiber verschiebt ein künftiges Zyklusende, wenn ein Kunde danach kündigt, dann nennt das Profil das verschobene Datum — DB-Test + E2E (Datum lesen, verschieben, neu laden)
- [x] Angenommen ein Kunde wird im nächsten Zyklus zu alt für den Studierendenpreis, wenn die Ankündigung erzeugt wird, dann nennt sie denselben Zyklusbeginn, den die Zyklusliste nennt
- [x] Angenommen für ein Abo wird eine Upgrade-Differenz berechnet, wenn der Zyklus schon abgebucht ist, dann richtet sich die Rechnung nach dem eingetragenen Zyklus
- [x] Angenommen eine Rechnung entsteht für einen Abobeitrag, wenn der Kunde sie öffnet, dann nennt die Position den Zeitraum, für den gezahlt wurde
- [x] Angenommen das Studio schließt für eine Woche, wenn der Betreiber das Zyklusende entsprechend später ansetzt, dann verschieben sich Einzug und Kündigungsfrist für alle gemeinsam — Einheitentest (Einzug) + DB-Test (zwei Konten, drei Beitrittstage, ein Datum)
- [x] Angenommen ein Abo wird mitten im Zyklus angelegt und der Betreiber wählt „laufender Zyklus", wenn der Lauf angelegt wird, dann steht der volle Beitrag darin — E2E über Dialog und Lauf
- [x] Angenommen er wählt „nächster Zyklus", wenn der Lauf für den laufenden angelegt wird, dann ist das Abo nicht darin — E2E, mit dem Grund daneben

### Stufe 3 — entschieden und gebaut am 2026-12-11

Zwei Punkte aus den offenen Fragen, beide vom Betreiber bejaht. Sie ändern nichts an der
Abrechnung, sondern daran, dass der Betreiber rechtzeitig sieht, was er von Hand eintragen
muss — und warum er es so einträgt.

- [x] Angenommen der letzte eingetragene Zyklus endet in weniger als vier Wochen, wenn der Betreiber das Dashboard öffnet, dann steht dort ein Hinweis, der das Enddatum nennt und zur Zyklen-Seite führt
- [x] Angenommen der letzte eingetragene Zyklus endet später als in vier Wochen, wenn der Betreiber das Dashboard öffnet, dann steht dort kein Hinweis — Gegenprobe, damit der Hinweis nicht dauerhaft mitläuft und dadurch unsichtbar wird
- [x] Angenommen es ist überhaupt kein Zyklus eingetragen, wenn der Betreiber das Dashboard öffnet, dann steht der Hinweis ebenfalls — das ist der schlimmere Fall, nicht der harmlosere
- [x] Angenommen für den Zeitraum eines Zyklus sind Schließungen eingetragen, wenn der Betreiber die Zyklen-Seite öffnet, dann sieht er sie an der betroffenen Zeile, mit Datum und Bezeichnung
- [x] Angenommen für einen Zyklus ist keine Schließung eingetragen, wenn der Betreiber die Zyklen-Seite öffnet, dann steht an der Zeile nichts dazu — kein leerer Platzhalter
- [x] Angenommen die Ferien stehen auf der Zyklen-Seite, wenn der Betreiber sie dort anklickt, dann ändert sich nichts — die Anzeige ist Lesehilfe, bearbeitet wird weiterhin in der Ferien-Verwaltung

Dazu der dritte Punkt, entschieden am 2026-12-11: **Das Kündigungsdatum kommt
immer vom gemeinsamen Zyklus.** Liegt heute in keinem eingetragenen Zyklus, wird
der Rhythmus fortgerechnet, statt auf die alte Rechnung am Beitrittstag des
einzelnen Abos zurückzufallen.

- [x] Angenommen für heute ist kein Zyklus eingetragen und der letzte endete vor zehn Tagen, wenn das Kündigungsfenster gelesen wird, dann ist der Schluss der 28. Tag nach jenem Ende und es gibt keine Frist — DB-Test
- [x] Angenommen der letzte eingetragene Zyklus endete vor vierzig Tagen, wenn das Fenster gelesen wird, dann wird so lange fortgerechnet, bis der Schluss heute oder später liegt — DB-Test (ein Schritt reicht hier nicht)
- [x] Angenommen drei Abos mit drei verschiedenen Beitrittstagen auf zwei Konten, wenn in einer Lücke gekündigt wird, dann nennt das Fenster für alle dasselbe Datum — DB-Test, der Kern der Entscheidung
- [x] Angenommen der nächste Zyklus ist eingetragen und beginnt in fünf Tagen, wenn fortgerechnet wird, dann endet der fortgerechnete Zeitraum am Tag davor und wirksam ist der erste Tag des neuen Zyklus — DB-Test
- [x] Angenommen ein Kunde kündigt in einer Lücke, wenn er bestätigt, dann steht das fortgerechnete Datum am Abo — DB-Test; ein leeres Feld wäre der schlimmste Ausgang, weil der Lauf dann weiter einzöge
- [x] Angenommen überhaupt kein Zyklus ist eingetragen, der vor heute endet, wenn das Fenster gelesen wird, dann gilt weiterhin die Rechnung aus PROJ-96 — DB-Test (Kaltstart)

## Edge Cases

1. **Zwei Läufe im selben Zyklus** — der zweite nimmt nur, was fehlt. Das ist der
   Rücklastschrift-Fall und muss weiter möglich sein.
2. **Ein Lauf mit Fälligkeitstag außerhalb jedes eingetragenen Zyklus** — darf nicht still
   auf die alte Regel zurückfallen, ohne es zu sagen.
3. **Die Umstellung selbst** — der 30.11.2026 liegt zwölf Tage nach dem Einzug für den
   laufenden Zyklus. Die alte Regel würde jedes Abo sperren („wieder möglich ab 16.12."),
   die neue nicht. Genau deshalb muss Stufe 1 vorher ausgeliefert sein; die Rückfallebene
   ist das Nachtragen von Hand über „Trotzdem aufnehmen".
4. **Kündigung in der Übergangszeit** — mit Zyklusgrenzen 30.11.–27.12. nennt die alte
   Rechnung ebenfalls den 28.12. Alte und neue Fassung fallen zusammen, es gibt also kein
   Fenster mit zwei Wahrheiten. Das ist Glück und wird vom Test festgehalten, nicht
   vorausgesetzt.
5. **Kündigung nach dem Anlegen des Laufs** — ohne Frist kann sie bis zum letzten Tag des
   Zyklus eingehen, also auch noch, wenn der Lauf für den Folgezyklus schon als Entwurf
   steht. Die Position muss dann entfernt werden; der Entwurf weist darauf hin. Deshalb die
   Regel: Lauf am ersten Tag des Zyklus anlegen, nicht vorher.
6. **Ein Abo ohne Mandat** — bleibt ein Barzahler und kommt in keinen Lauf (siehe
   PROJ-105).
7. **Ein Zyklus wird angelegt, der in der Vergangenheit liegt** — erlaubt, solange er nicht
   mit einem Zyklus kollidiert, in dem schon eingezogen wurde. Für das Nachtragen der
   Historie.
8. **Eine Kündigung, die vor dem 30.11.2026 gespeichert wurde** — ihr Datum bleibt stehen,
   auch wenn es nicht auf eine Zyklusgrenze fällt. Dem Kunden wurde dieses Datum genannt.

## Technical Requirements

- Die Zyklusliste wird bei jedem Lauf, jeder Kündigung und jeder Preisankündigung gelesen —
  sie muss billig zu lesen sein und an genau einer Stelle stehen.
- Lückenlosigkeit und Eindeutigkeit des Endes gehören in die Datenbank, nicht in das
  Formular: PROJ-98 hat das bei `cash_cycles` so gelöst und es hat sich getragen.
- Security: Anlegen und Ändern nur Verwaltung. Kunden lesen die Tabelle nicht.
- Die alte Vier-Wochen-Rechnung bleibt als Rückfallebene erhalten, bis für alle Zeiträume
  Zyklen eingetragen sind.

## Open Questions

- [x] Sollen die Barzahler-Zyklen (PROJ-98) dieselben Zyklen werden? → **Entschieden am
      2026-12-08: ja, gleichsetzen.** Begründung des Betreibers: „Auch sie zahlen für
      denselben Zeitraum." Umgesetzt wird es in einer eigenen Auslieferung (PROJ-109),
      wie vorgeschlagen. Der Preis ist bekannt und angenommen: Das Abschließen verliert
      die freie Wahl des Enddatums. Dazu kommt eine Folge, die beim Zurückstellen noch
      nicht benannt war — wenn alle für denselben Zeitraum zahlen, verlässt niemand die
      Liste mehr von selbst; sie wird ein stehender Stammsatz, und das Austragen wird
      ein Handgriff des Betreibers.
- [x] Was wird aus `next_cycle_end`? → **Es bleibt, und zwar mit Aufrufer.** Die Frage ging
      von einer falschen Annahme aus; nachgesehen am 2026-12-11: `studentenpreis.ts:196`
      ruft es weiterhin auf, im **Rückfallweg** von PROJ-102 — dort, wo es für ein Abo
      keinen gemeinsamen Zyklus gibt (`gemeinsamerTag === null`) und am Anker des einzelnen
      Abos gerechnet werden muss. Dieser Weg ist erreichbar, solange nicht für jeden
      Zeitraum ein Zyklus eingetragen ist. Also nichts zu tun — und kein Kommentar „ohne
      Aufrufer", der falsch wäre.
- [x] Die Frist fiel mit dem Zyklusende zusammen, weil alle Zyklen montags beginnen und
      sonntags enden — null Tage Vorlauf, genau das Problem, das PROJ-96 lösen sollte.
      Vorgeschlagen war eine Woche vorher. → **Entschieden: keine Frist. Eine Kündigung bis
      zum letzten Tag des Zyklus wirkt zum Ende dieses Zyklus.** Der Fristbegriff aus
      PROJ-96 entfällt damit ganz (2026-11-17).
- [x] Soll `abo_kuendigungsfenster` selbst sagen, welchen Weg es ging? Vorgeschlagen war eine
      fünfte Spalte `aus_zyklus boolean`, damit die Ableitung aus den vier Feldern entfällt.
      → **Erledigt durch die Entscheidung desselben Tages: nicht nötig.** Die Frage entstand,
      weil dieselben vier Felder in der Produktion zwei verschiedene Dinge bedeuten konnten.
      Seit die Antwort immer vom gemeinsamen Zyklus kommt, bedeutet der zweite Weg nur noch
      „Kaltstart", und den kann die Produktion ab dem 11.01.2027 nicht mehr erreichen. Die
      Ableitung (`amGemeinsamenZyklus`) bleibt, trennt jetzt Zyklus von Kaltstart und ist
      geprüft; eine Migration dafür wäre ihren Preis nicht wert (2026-12-11).
- [ ] `src/lib/supabase/types.ts` ist für `billing_cycles` und `cycle_id` **von Hand**
      ergänzt, weil der MCP-Zugang zum Neugenerieren die ganze Sitzung abgewiesen wurde. Beim
      nächsten echten Generieren prüfen, insbesondere ob der Verweis vom Lauf auf den Zyklus
      als Objekt und nicht als Liste typisiert wird; die Handfassung trägt diese Verknüpfung
      nicht, der Browsertest fragt deshalb getrennt ab.
- [x] Sollen vergangene Läufe rückwirkend einem Zyklus zugeordnet werden? → **Entschieden am
      2026-12-11: nein**, dem Vorschlag folgend. Ein nachträglich erfundener Zyklus wäre eine
      Behauptung über einen Zeitraum, für den niemand so abgerechnet hat. Läufe vor dem
      30.11.2026 behalten `cycle_id = NULL`, und das heißt genau das, was es heißt: dieser
      Einzug hängt an keinem eingetragenen Zyklus.

      **Vorher nachgesehen, ob das leere Feld überall ausgehalten wird** — sonst wäre „nein"
      keine Entscheidung, sondern eine Wette (2026-12-11):

      | Stelle | Verhalten bei `cycle_id = NULL` |
      |---|---|
      | `sepa_collection_runs.cycle_id` | in der Datenbank und in `types.ts` nullbar, kein `not null` |
      | `admin/zyklen/page.tsx:34,54` | filtert NULL in der Abfrage weg und überspringt die Zeile zusätzlich im Code |
      | `ladeZyklus(id)` | `if (!id) return null` als erste Zeile |
      | `sepa_rechnungen_erzeugen` (Leistungszeitraum) | der `join` findet keine Zeile, `v_zeitraum` bleibt NULL — die Position nennt dann keinen Zeitraum, so dokumentiert |
      | PROJ-70-Doppelprüfung (`einzuegeJeAbo`) | trägt `zyklusId: null` und fällt für diesen Einzug auf die Vier-Wochen-Rechnung zurück |
      | `validations/sepa.ts:38` | `cycle_id` ist `optional()` |

      Die `not null`-Treffer bei der Suche gehören zu anderen Tabellen
      (`cash_cycle_entries`, Showgruppen-Haken), nicht zu den Läufen.
- [x] Soll die Zyklen-Seite auch die Ferien anzeigen, damit beim Verschieben eines Endes
      sichtbar ist, welche Schließung dahintersteckt? → **Entschieden am 2026-12-11: ja**,
      als Lesehilfe ohne Bearbeitung. Kriterien unter „Stufe 3“.
- [x] Bis wann sind Zyklen im Voraus einzutragen, und soll das System warnen, wenn der
      letzte eingetragene Zyklus näher als vier Wochen rückt? → **Entschieden am 2026-12-11:
      ja, Hinweis vier Wochen vorher.** Damit ist die erste Hälfte der Frage mitbeantwortet,
      ohne sie eigens zu beantworten: Der Hinweis setzt den Maßstab — spätestens vier Wochen
      vor dem Ende des letzten eingetragenen Zyklus steht der nächste. Offen bleibt nur, an
      welcher Stelle der Hinweis erscheint; Vorschlag beim Bauen: an beiden — das Dashboard
      sieht der Betreiber täglich, die Zyklen-Seite ist der Ort der Abhilfe.

## Decision Log

### Product Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Ein gemeinsamer Zyklus für alle, nicht ein eingetragener Zyklus je Abo | Der gemeinsame Rhythmus existiert im Betrieb längst; das System war das einzige, das pro Abo rechnete | 2026-11-17 |
| Zyklen werden von Hand eingetragen, vier Wochen nur als Vorschlag | Damit verschwindet die Ferienarithmetik aus der Abrechnung — der eigentliche Gewinn. Wer schließt, verschiebt ein Datum, statt einer Rechnung zu vertrauen, die er nicht sieht | 2026-11-17 |
| Mitten im Zyklus: voller Beitrag, Alternative Einzelstunde | Betreiberentscheidung. Verhindert Teilbeträge und hält das Vorhaben klein; der Einzelstundenpreis ist bereits vorhanden | 2026-11-17 |
| Keine Überbrückung für Bestandsabos | Es gibt keine Lücke: der laufende Zyklus wird wie bisher eingezogen, ab 30.11.2026 zählt der eingetragene | 2026-11-17 |
| Zwei Stufen, Stufe 1 vor dem 30.11.2026 | Nur Tabelle, Formular und die neue Sperre sind für den Umstieg nötig. Alles andere unter Zeitdruck an Geldcode zu bauen wäre das größere Risiko | 2026-11-17 |
| Ein Zyklus, in dem eingezogen wurde, ist unveränderlich | Sonst ändert sich im Nachhinein, wofür jemand bezahlt hat | 2026-11-17 |
| Kündigungen von vor dem Umstieg behalten ihr Datum | Dem Kunden wurde dieses Datum genannt | 2026-11-17 |
| Keine Kündigungsfrist mehr — Kündigung bis zum letzten Tag des Zyklus | Betreiberentscheidung 2026-11-17, nach dem Hinweis, dass damit null Tage Vorlauf bleiben: die kundenfreundliche und einfachst erklärbare Regel. Der Fristbegriff aus PROJ-96 entfällt, die Sonntagsrechnung wird nicht ersetzt, sondern gestrichen | 2026-11-17 |
| Ein Lauf wird am ersten Tag des Zyklus oder später angelegt, nicht vorher | Folgt zwingend aus der Entscheidung oben: Wer am 8.1. einen Lauf für den Zyklus ab 11.1. freigibt, hat eine Kündigung vom 10.1. nicht mehr darin | 2026-11-17 |
| Lückenlosigkeit ist Vorschlag und Warnung, nicht Datenbankregel | Als Datenbankregel machte sie das Feature unprüfbar: Die echte Kette beginnt am 30.11.2026, ein Test für 2032 hätte achtzig Zyklen dazwischen gebraucht. Eine Regel, die Tests verhindert, schützt kein Geld. Die Überschneidung bleibt verboten — sie gäbe der Frage „zu welchem Zyklus gehört dieser Lauf" zwei Antworten | 2026-11-17 |
| Vierter Zustand „nicht abgerechnet" für einen vergangenen Zyklus ohne Lauf | Beim Bauen fiel auf, dass dieser Fall als „künftig" beschriftet war. Es ist aber genau die Lage, die dieses Vorhaben ausgelöst hat: ein Zeitraum, für den niemand eingezogen hat | 2026-11-17 |
| Datumsschreibweise der Auslassgründe angeglichen, zweistellig mit Jahr | In derselben Zeile stand „am 6.3.2034", in der Tabelle daneben „06.03.2034". Zwei Schreibweisen für dasselbe Datum sind bei Geld keine Kleinigkeit | 2026-11-17 |
| Die Rechnung nennt den Leistungszeitraum | Heute steht in der Position nur der Aboname. Bei einem Mitgliedsbeitrag ist der Zeitraum die Angabe, auf die es ankommt | 2026-11-17 |
| Hinweis, sobald der letzte eingetragene Zyklus näher als vier Wochen rückt | Zyklen werden von Hand eingetragen. Fehlt der nächste, fällt das erst auf, wenn ein Lauf ihn braucht — und dann greift der Vier-Wochen-Rückfallweg, mit Hinweis im Lauf, aber nach der Entscheidung. Vier Wochen Vorlauf sind die Länge eines Zyklus: genug Zeit, um die Schließungen nachzusehen, bevor das Datum gebraucht wird | 2026-12-11 |
| Das Kündigungsdatum kommt immer vom gemeinsamen Zyklus | Betreiberentscheidung 2026-12-11. Der alte Rückfallweg rechnete am Beitrittstag des **einzelnen** Abos — zwei Kunden, zwei Daten, genau das, was dieses Vorhaben abgeschafft hat. Er griff still, sobald für heute kein Zyklus eingetragen war | 2026-12-11 |
| In einer Lücke wird fortgerechnet, nicht abgewiesen | Zur Wahl standen auch „ehrlich ablehnen" (dann kann in einer Lücke niemand kündigen — über einen Sommer hinweg hart und rechtlich heikel) und „Ende des letzten eingetragenen Zyklus" (dann kostet ein Tag Verzug einen ganzen Beitrag). Fortrechnen blockiert niemanden und verschenkt keinen Zyklus | 2026-12-11 |
| Ferien auf der Zyklen-Seite, als Anzeige ohne Bearbeitung | Wer ein Zyklusende verschiebt, tut es wegen einer Schließung — die stand bisher auf einer anderen Seite. Bearbeiten bleibt in der Ferien-Verwaltung, damit es nicht zwei Orte für dieselbe Änderung gibt | 2026-12-11 |
| Der Kundentext nennt den Zyklus, den Sonntag nur zur Orientierung | Betreiberentscheidung 2026-12-11 („Weg 2, Satz entkoppeln“). Der Sonntag der letzten Kurswoche **ist** bei uns der letzte Tag des Zyklus — beide Regeln ergeben dasselbe Datum, der Hinweis stimmt also. Er stimmt aber aus Gewohnheit: `billing_cycles` kennt keine Wochentags-Bedingung. Maßgeblich im Text ist jetzt das Zyklusende, der Sonntag steht daneben als das vertraute Datum | 2026-12-11 |
| Vergangene Läufe werden nicht rückwirkend zugeordnet | Betreiberentscheidung 2026-12-11. Ein nachträglich erfundener Zyklus wäre eine Behauptung über einen Zeitraum, für den niemand so abgerechnet hat — und bei Geld wäre das die zweite Wahrheit, die dieses Vorhaben gerade beseitigt. `cycle_id = NULL` bleibt die ehrliche Antwort; geprüft, dass alle sechs lesenden Stellen sie aushalten (Tabelle unter Open Questions) | 2026-12-11 |

### Technical Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Zyklen als eigene Liste, kein Datum am Abo | Ein Datum je Abo müsste bei jedem Wechsel für jeden Kunden fortgeschrieben werden, und einzelne Schreibvorgänge können scheitern; eine Liste gilt für alle gleichzeitig, auch für künftige Abos | 2026-11-17 |
| Nur die Überschneidung in der Datenbank, Lückenlosigkeit im Formular | Die erste Fassung verlangte eine lückenlose Kette und machte das Feature unprüfbar (siehe Produktentscheidung). Was niemals wahr sein darf, bleibt in der Datenbank; was normalerweise gelten soll, wird vorbelegt und gewarnt | 2026-11-17 (korrigiert) |
| Der Lauf verweist auf den Zyklus, statt ihn aus dem Fälligkeitstag abzuleiten | Ein um einen Tag verschobener Bankeinzug soll den gemeinten Zyklus nicht wechseln | 2026-11-17 |
| Am Abo wird kein Zyklus und kein „bezahlt bis" gespeichert | Jede zweite Wahrheit über Geld ist das Problem, das dieses Vorhaben beseitigt; die Antwort steht in den Positionen der Läufe | 2026-11-17 |
| Entwürfe zählen weiterhin als Einzug | Zwei Entwürfe zum selben Zyklus wären zwei Abbuchungen, sobald beide bestätigt werden (unverändert aus PROJ-70) | 2026-11-17 |
| Alte Vier-Wochen-Rechnung bleibt als Rückfallebene, mit Hinweis | Die Vergangenheit hat keine Zyklen, und ein verschobener Umstieg darf nichts brechen; stillschweigend zurückfallen darf sie nicht | 2026-11-17 |
| Stufe 1 lässt das Kündigungsfenster unberührt | In der Übergangszeit ergeben alte Rechnung und Zyklusgrenze dasselbe Datum; so gilt pro Frage eine Regel, und vor dem 30.11. wird nicht an Zusagen an Kunden gebaut | 2026-11-17 |
| Der Zustand einer Zyklus-Zeile wird abgeleitet, nicht gespeichert | Eine gespeicherte Markierung könnte veralten | 2026-11-17 |
| Eigene Seite „Zyklen", Vorschau auf der Lastschriften-Seite; Lauf anlegen über Zyklus-Auswahl mit vorbelegtem, änderbarem Fälligkeitstag | Betreiberentscheidung 2026-11-17: Der Zyklus trägt auch Fristen und Preisankündigungen, gehört also nicht unter „Lastschriften"; der Fälligkeitstag ist ein Bankdatum und muss um einen Tag verschiebbar bleiben | 2026-11-17 |
| Keine neuen Fremdpakete | Liste, Formular und Auswahl entstehen aus vorhandenen Bausteinen; Vorbild ist die Ferien-Verwaltung | 2026-11-17 |
| Das Profil leitet „mit Zyklus“ aus dem Kündigungsfenster ab, statt die Zyklustabelle zu fragen | Die direkte Abfrage konnte nie funktionieren: Auf `billing_cycles` liest nur die Verwaltung, und das ist Absicht. Für Kunden kam eine leere Antwort **ohne Fehler** — die Seite fiel still auf den Fristsatz zurück. Die Ableitung steht an einer Stelle, ist geprüft und unterscheidet alle drei Zweige eindeutig; der naheliegende Vergleich `frist === zyklusschluss` läge an jedem siebten Datum daneben | 2026-12-11 |
| Fortgerechnet wird in Schritten von 28 Tagen, nicht in vier Unterrichtswochen | Die Ferienarithmetik ist der Grund, aus dem dieses Vorhaben entstand: Sie stand zweimal im Projekt, und niemand sah ihr Ergebnis. Ein fortgerechneter Zyklus soll sie nicht wieder einführen. 28 Tage sind außerdem die eigene Definition des Projekts — „vier Kurswochen sind 28 Tage und damit der kürzeste wirkliche Zyklus" (Längengrenze aus 20261118190000) | 2026-12-11 |
| Der fortgerechnete Schluss wird am nächsten eingetragenen Zyklus gedeckelt | Ohne die Grenze geht der häufigste Verzugsfall schief: letzter Zyklus bis 10.01., nächster eingetragen ab 18.01., Kündigung am 11.01. Fortgerechnet wäre der Schluss der 07.02. — mitten im eingetragenen Zyklus. Der Lauf zum 18.01. würde den Kunden noch einziehen (`pending_effective_date <= faelligkeitsdatum` gilt nicht) und ihn danach mitten im bezahlten Zeitraum beenden | 2026-12-11 |
| Der Kaltstart behält die Rechnung aus PROJ-96 | Ist überhaupt kein Zyklus eingetragen, der vor heute endet, gibt es nichts zum Fortrechnen — und abzuweisen wurde verworfen. In der Produktion ist dieser Zweig ab dem 11.01.2027 unerreichbar, weil der erste echte Zyklus dann für immer in der Vergangenheit liegt; erreichbar bleibt er für eine frische Datenbank und für die Testdatenbank, wo die Prüfungen aus PROJ-96 weiter gegen ihn rechnen | 2026-12-11 |
| Die Wahl des Zyklus beim Bestätigen setzt `cycle_anchor_date`, keine neue Spalte | Der Anker ist ohnehin das Beitrittsdatum; „Beitrag ab dem nächsten Zyklus“ ist genau ein späterer Beitritt. Eine eigene Spalte wäre eine zweite Wahrheit über dieselbe Sache | 2026-12-11 |

---
<!-- Sections below are added by subsequent skills -->

## PROJ-106 entfällt (2026-11-19)

**Geprüft, nicht abgeleitet.** PROJ-106 sollte warnen, wenn der Betreiber einen
Entwurf verwirft, aus dem ein Kündigungsdatum gerechnet wurde. Der Anlass war
der Fall vom 2026-11-18: Ein Kunde hatte zum 16.12. gekündigt, ein früherer
Lauf war verworfen worden — und danach stand die Abbuchung nicht mehr im Lauf.

Das waren zwei Hälften, und beide sind mit PROJ-107 erledigt:

| Was schieflief | Warum es nicht mehr schieflaufen kann |
|---|---|
| Das Kündigungsdatum verwaiste, weil es aus dem letzten Einzug gerechnet war | `abo_kuendigungsfenster` liest das Zyklusende aus `billing_cycles` und sieht die Läufe gar nicht an |
| Das Abo fiel aus dem nächsten Lauf, weil die Vier-Wochen-Sperre am letzten Einzug hing | Die Sperre fragt „in **diesem Zyklus** schon eingezogen?" — und das Verwerfen löscht die Positionen, damit fällt sie von selbst weg |

**Die zweite Hälfte ist geprüft, nicht abgeleitet.** `tests/PROJ-107-zyklen.spec.ts`,
„gibt das Abo nach dem Verwerfen wieder frei — im selben Zyklus": Der Lauf vom
06.03.2034 wird verworfen, danach steht das Abo in einem neuen Lauf vom
16.04.2034 — im **selben** Zyklus. Vorher gab es dafür keine Prüfung; PROJ-47
belegte nur, dass Lauf und Positionen verschwinden, nicht was danach gilt.

**Eine Einschränkung, und sie bleibt bestehen.** Der Rückfall in
`abo_kuendigungsfenster` rechnet weiter aus `max(due_date)` der Positionen; er
greift, wenn für heute **kein** Zyklus eingetragen ist. In einer Lücke lebt der
alte Fehler also weiter. Dagegen steht nicht die Warnung aus PROJ-106, sondern
etwas Besseres: Das Formular belegt den ersten Tag lückenlos vor und warnt beim
Anlegen, wenn der Betreiber davon abweicht. Das ist der Zeitpunkt, an dem eine
Lücke entsteht — und wer eine Lücke hat, hat ohnehin das größere Problem, dass
die ganze Vier-Wochen-Sperre zurückkommt.

Deshalb wird PROJ-106 nicht gebaut, sondern geschlossen: Eine Warnung für einen
Zustand, der nur in einer Lücke eintritt, vor der schon an der richtigen Stelle
gewarnt wird.

## Nachtrag aus dem Prüflauf: die Länge eines Zyklus (2026-11-18)

Ein Zyklus ist **28 bis 84 Tage** lang. Vorher gab es keine Längengrenze, und
das war die einzige echte Lücke, die der volle Prüflauf vom 2026-11-18
gefunden hat.

**Der Anlass war kein gedachter.** Die Oberfläche hat einen Zyklus
18.11.2026–16.04.2034 angelegt — 2707 Tage. Die Datenbank nahm ihn
widerspruchslos an, denn sie prüfte nur zweierlei: Ende nicht vor Beginn, keine
Überschneidung. Weil der Zyklus **heute** deckte, leitete ab diesem Augenblick
jede Geldrechnung daraus ab:

- im Profil stand „Kündigung oder Pause bis 16.04.2034"
- die Sperre „ein Einzug je Abo je Zyklus" ließ keinen weiteren Lastschriftlauf
  mehr zu, bis 2034
- die Umstellung des Studierendenpreises (PROJ-102) rechnet ebenso am Zyklus

Im Prüflauf kostete das 25 rote Prüfungen in acht Dateien. Im Betrieb genügte
dafür **ein vertippter Jahreswert** im Formular.

| Teil | Wo |
|---|---|
| Trigger und CHECK, 28 bis 84 Tage | `supabase/migrations/20261118190000_proj107_zykluslaenge_plausibel.sql` |
| Zwei deutsche Meldungen | `src/lib/actions/admin/zyklen.ts` (`MELDUNGEN`) |
| Tests | `tests/PROJ-107-zyklen-db.test.ts` (+5), `tests/PROJ-107-zyklen.spec.ts` (+1) |

**Warum 28 bis 84.** Vier Kurswochen sind 28 Tage und damit der kürzeste
wirkliche Zyklus; der echte erste (30.11.2026–10.01.2027) ist mit 42 Tagen die
Mitte, weil zwei Ferienwochen darin liegen. Zwölf Wochen lassen Raum für eine
außergewöhnlich lange Pause und fangen den vertippten Jahreswert trotzdem.
Festgelegt vom Betreiber am 2026-11-18.

**Die Prüfung steht an zwei Stellen, mit Absicht.** Im Trigger, weil ein
BEFORE-Trigger vor den CHECK-Bedingungen läuft — sonst wäre die CHECK-Meldung
nie zu sehen und der Betreiber läse einen Postgres-Code statt eines Satzes. Und
als CHECK, damit die Regel auch beim Einfügen per SQL gilt.

**Die Reihenfolge im Trigger ist eine Entscheidung über die Meldung:** Ende vor
Beginn, dann Überschneidung, dann Länge. Umgekehrt bekäme ein kurzer Zeitraum
mitten in einem bestehenden Zyklus die Längenmeldung statt der wahren Ursache.
Dieser Fall ist eigens geprüft.

**Geprüft wird beides — die Regel und der Satz.** Fünf Prüfungen in der
Datenbank (21 Tage, 144 Tage, der echte Fall mit 2923 Tagen, die Grenzen 28 und
84 selbst, und der Vorrang der Überschneidung) und eine durch das Formular:
letzter Tag 2042 statt 2034, die Seite nennt die verrutschte Jahreszahl, und
danach steht nichts in der Datenbank. Die zweite ist die wichtigere — eine
Grenze, die nur einen SQLSTATE zeigt, hilft im Betrieb nicht.

**Eingespielt:** Test am 2026-11-18, Produktion am 2026-11-19. Die Migration
nennt vorhandene Zeilen außerhalb der Grenze beim Namen und bricht ab, statt
halb durchzulaufen.

## Nachtrag: die häufigen Fragen folgen dem Zyklus (2026-12-11)

Nach der Auslieferung von Stufe 3 blieb eine Stelle zurück, die noch die Sprache von PROJ-96
sprach: die öffentlichen häufigen Fragen. Dort stand „Entscheidend ist der Sonntag der letzten
Kurswoche" und „Für die Kündigung gilt dieselbe **Frist** wie für die Pause".

**Was zuerst falsch eingeschätzt wurde.** Der erste Befund lautete, der Satz benachteilige Kunden.
Das war nicht richtig, und der Betreiber hat widersprochen: Der Sonntag der letzten Kurswoche ist
bei uns immer der letzte Tag des Zyklus. Alte und neue Regel ergeben damit dasselbe Datum, die
Auskunft war nie falsch.

**Was blieb.** Drei kleinere Punkte, die den Satz trotzdem entkoppeln lassen:

1. Der Satz ist wahr wegen einer Gewohnheit des Betriebs, nicht wegen einer Regel der Datenbank —
   `billing_cycles` prüft Länge (28–84 Tage) und Überschneidung, aber keinen Wochentag. Endet ein
   Zyklus einmal an einem Mittwoch, weil eine Schließung ihn verschoben hat, ist die Auskunft falsch,
   ohne dass irgendwo etwas rot wird.
2. „Frist" war das letzte Fristwort im Kundentext — Stufe 3 hat den Begriff überall sonst gestrichen.
3. „Bis dahin gilt die Pause ab dem Ende des laufenden Zyklus, **danach ab dem Ende des nächsten**"
   ließ zwei Lesarten zu, die vier Wochen und 65 € auseinanderliegen.

**Entschieden:** Satz entkoppeln (Betreiber, „Weg 2"). Maßgeblich ist der letzte Tag des laufenden
Zyklus, der Sonntag bleibt als Orientierung daneben stehen, die zweite Lesart fällt weg.

**Geändert** in `src/lib/faq/eintraege.ts`, vier Textstellen (zwei Fragen × zwei Sprachen):

| Frage | vorher | jetzt |
|---|---|---|
| Kann ich mein Abo pausieren? | „Entscheidend ist der Sonntag der letzten Kurswoche: Bis dahin … danach ab dem Ende des nächsten" | „Du kannst bis zum letzten Tag des laufenden Zyklus pausieren — bei uns ist das der Sonntag der letzten Kurswoche. Die Pause gilt dann ab dem Ende dieses Zyklus" |
| Wie kündige ich? | „Für die Kündigung gilt dieselbe Frist wie für die Pause — der Sonntag der letzten Kurswoche" | „Es gilt dasselbe wie für die Pause — eine Kündigung bis zum letzten Tag des laufenden Zyklus wirkt zum Ende dieses Zyklus" |

Die englischen Fassungen entsprechend („up to the last day of the current cycle" statt „the Sunday
of the last class week" als maßgeblicher Satz, ohne „deadline").

**Festgehalten** in `src/lib/faq/eintraege.test.ts`, zwei neue Prüfungen (5 → 7): beide Antworten
müssen „letzten Tag des laufenden Zyklus" / „last day of the current cycle" enthalten, und keine
von ihnen darf „Frist", „ab dem Ende des nächsten", „deadline" oder „at the end of the next one"
wieder einführen. Ohne diese Prüfungen wäre der Rückfall lautlos: Kein bestehender Test sah die
Formulierung an, die E2E-Prüfungen aus PROJ-66 prüfen Erreichbarkeit und Zweisprachigkeit.

**Geprüft:** `npx vitest run src/lib/faq` 7/7 · `npx tsc --noEmit` sauber · `npm run lint` sauber ·
`npx playwright test tests/PROJ-66-faq.spec.ts` 14/14 (37,7 s, beide Browser).

**Nicht geändert:** die Rechtstexte unter `src/components/legal/` — dort steht keine
Sonntags- oder Fristregel.

---

## Umsetzung — Stufe 3, zweiter Teil: der Vorlauf und die Ferien (2026-12-11)

Beides braucht **keine Migration** — es liest, was schon da ist.

| Teil | Wo |
|---|---|
| Die Regel „reicht der Vorlauf?" samt drei Lagen | `src/lib/zyklen/vorlauf.ts`, Tests `src/lib/zyklen/vorlauf.test.ts` (8) |
| Welche Schließungen in einen Zyklus fallen | `src/lib/zyklen/schliessungen.ts`, Tests `src/lib/zyklen/schliessungen.test.ts` (6) |
| Der Hinweis als ein Baustein für zwei Seiten | `src/components/admin/zyklen/vorlauf-hinweis.tsx` |
| Im Dashboard, mit Link zur Abhilfe | `src/app/admin/page.tsx` |
| Auf der Zyklen-Seite, ohne Link | `src/app/admin/zyklen/page.tsx`, `src/components/admin/zyklen/zyklen-manager.tsx` |
| Browserprüfungen | `tests/PROJ-107-vorlauf-und-ferien.spec.ts` (5 je Browser-Projekt) |

**Der Hinweis war halb schon da — und ungeprüft.** Auf der Zyklen-Seite stand
die Warnung „nur noch N Tage Vorlauf" bereits seit Stufe 1. Gefehlt hat sie
dort, wo der Betreiber täglich hinsieht: im Dashboard. Und geprüft war sie
nirgends; kein Test nannte `zyklen-vorlauf-warnung`. Beides ist jetzt behoben.

**Drei Lagen statt einer Zahl.** Die alte Fassung rechnete `vorlaufTage < 28`
und hätte bei einem vorbei gegangenen Zyklus „-3 Tage Vorlauf" gesagt — ein
Satz, den niemand ernst nimmt. Jetzt unterscheidet `vorlauf()`:

- **kein Zyklus eingetragen** — der Kaltstart. Jede Rechnung läuft am einzelnen
  Abo. Das ist die alarmierendste Lage, nicht die harmloseste.
- **Lücke** — der letzte Zyklus ist vorbei. Der Hinweis sagt, was dann gilt:
  Kündigungen rechnen fortgerechnet weiter, der Lauf fällt auf vier Wochen
  zurück.
- **knapp** — läuft noch, aber weniger als vier Wochen. „Endet heute" statt
  „0 Tage Vorlauf".

Reicht der Vorlauf, erscheint **nichts**. Die Gegenprobe ist eigens geprüft:
Eine Warnung, die immer steht, wird nicht gelesen.

**Ein Lesefehler darf nicht als „kein Zyklus" durchgehen.** Das wäre die
alarmierendste der drei Meldungen, und sie wäre falsch. Im Dashboard steht dann
nichts und der Fehler im Log — dieselbe Lehre wie auf der Zyklen-Seite selbst.

**Die Ferien stehen an der Zeile, nicht in einer Spalte.** Eine eigene Spalte
hätte in jeder Zeile ohne Schließung eine leere Zelle; die Angabe steht deshalb
unter dem Zeitraum und nur dann, wenn es etwas zu sagen gibt. Gezählt wird die
**Überschneidung**, nicht das Enthaltensein: Eine Schließung von Weihnachten bis
Dreikönig gehört zu zwei Zyklen, und beide haben etwas damit zu tun. Dass die
Anzeige nichts zu bedienen hat, ist eigens geprüft — kein Link, kein Knopf;
bearbeitet wird weiterhin in der Ferien-Verwaltung.

**Eine Abfrage weniger.** Die Zyklen-Seite lud die Ferien zweimal ähnlich; jetzt
holt sie sie einmal mit Namen, und der Vorschlag bekommt die Zeiträume von dort.

**Geprüft:** `npx vitest run src/lib/zyklen` → 14, der ganze Satz
`npx vitest run src` → 1481 Prüfungen in 109 Dateien, `npm run build`,
`npx tsc --noEmit`, `npm run lint`. Im Browser
`tests/PROJ-107-vorlauf-und-ferien.spec.ts` → **10 von 10** in beiden
Browser-Projekten (4,4 min). Danach stand die Testdatenbank wieder bei null
Zyklen und null Ferien — diese Datei legt Zyklen **rund um den heutigen Tag**
an, und ein liegengebliebener hätte jede Geldrechnung danach umgerechnet.

## Umsetzung — Stufe 3, erster Teil: die Kündigung hängt immer am Zyklus (2026-12-11)

**In der Testdatenbank eingespielt und geprüft am 2026-12-11; die Produktion
steht noch offen.** Die Migration spielt der Betreiber im SQL-Editor ein.

Was sich ändert, ist ein einziger Zweig in einer einzigen Funktion — und mit ihm
das Versprechen, das PROJ-107 gegeben hat. Bis heute hatte
`abo_kuendigungsfenster_intern` hinter dem Zyklus-Zweig noch die Rechnung aus
PROJ-96: letzter Einzug **dieses einen Abos**, sonst sein Beitrittstag, plus vier
Unterrichtswochen, Frist am Sonntag davor. Zwei Kunden bekamen dort zwei
verschiedene Daten, und der Weg griff still, sobald für heute kein Zyklus
eingetragen war.

| Teil | Wo |
|---|---|
| Drei Wege statt zwei: eingetragen, fortgerechnet, Kaltstart | `supabase/migrations/20261211170000_proj107_kuendigung_immer_am_zyklus.sql` |
| Ableitung umbenannt: `ausEingetragenemZyklus` → `amGemeinsamenZyklus` | `src/lib/subscriptions/kuendigungsfenster.ts`, Aufruf in `src/app/[locale]/(site)/profil/page.tsx` |
| Einheitentests, jetzt mit fortgerechnetem und gedeckeltem Fall | `src/lib/subscriptions/kuendigungsfenster.test.ts` (5 → 7) |
| Datenbanktests für die Lücke | `tests/PROJ-107-kuendigung-am-zyklus-db.test.ts` (+5) |
| Voraussetzung von PROJ-96 ausdrücklich geprüft | `tests/PROJ-96-kuendigungsfrist-db.test.ts` (`beforeAll`) |

**Die Lücke rechnet weiter, sie weist nicht ab.** Vom letzten eingetragenen
Zyklus in Schritten von 28 Tagen, bis heute abgedeckt ist. Für alle Kunden
dasselbe Datum, keine Frist, wirksam am Tag danach — in der Antwort nicht von
einem eingetragenen Zyklus zu unterscheiden, und das ist Absicht: Es **ist**
derselbe Fall.

**Die Obergrenze ist keine Zierde.** Der fortgerechnete Schluss wird auf den Tag
vor dem nächsten eingetragenen Zyklus begrenzt. Ohne sie ginge gerade der
häufigste Verzugsfall schief — die Begründung steht in der Entscheidungstabelle
und als Fall in den Datenbanktests.

**Die Umbenennung ist kein Geschmack.** `ausEingetragenemZyklus` wäre jetzt
falsch: Der fortgerechnete Zyklus ist gerade **nicht** eingetragen, ergibt aber
dieselbe Antwort und denselben Satz. `amGemeinsamenZyklus` trifft beide Wege und
trennt sie vom Kaltstart — und genau daran hängt der Satz im Profil.

**Warum die Prüfung in PROJ-96 dazugehört.** Jene Datei prüft die alte Rechnung
und setzt damit den Kaltstart voraus. Diese Voraussetzung war bisher nur ein Satz
im Kommentar; jetzt bricht `beforeAll` mit einer Erklärung ab, wenn eine
Zyklus-Zeile am oder vor dem heutigen Tag beginnt. Ohne das hätte eine
liegengebliebene Zeile sechs Prüfungen rot gemacht, und die Meldung hätte über
Sonntage geredet statt über die Ursache. Dieselbe Lehre wie am 2026-11-18, als
eine einzige Zyklus-Zeile 25 Prüfungen verdorben hat.

**Was ausdrücklich nicht mitgeändert wurde.** Der Lastschriftlauf
(`src/lib/sepa/faelligkeit.ts`) und die Preisumstellung (`next_cycle_end`,
PROJ-102) haben denselben Rückfallweg je für sich. Beide bleiben, wie sie sind;
das wäre eine eigene Entscheidung und eine eigene Auslieferung.

**Geprüft:** `npm run build`, `npx tsc --noEmit`, `npm run lint`,
`npx vitest run src` → 1467 Prüfungen in 107 Dateien. Nach dem Einspielen in
die Testdatenbank: `tests/PROJ-107-kuendigung-am-zyklus-db.test.ts` **12 von
12** (fünf davon neu), und `tests/PROJ-96-kuendigungsfrist-db.test.ts`,
`tests/PROJ-109-barzahler-gemeinsame-zyklen-db.test.ts`,
`tests/PROJ-107-zyklen-db.test.ts`, `tests/PROJ-107-leistungszeitraum-db.test.ts`
→ **60 von 60**. Im Browser `tests/PROJ-107-kuendigung-im-profil.spec.ts` und
`tests/PROJ-96-kuendigungsfrist.spec.ts` → **20 von 20** in beiden
Browser-Projekten (2,7 min).

## Umsetzung — Stufe 2, fünfter Teil: die Belege (2026-12-11)

Die sieben offenen Bedingungen hatten Code, aber keine Prüfung. Jetzt haben
sie eine — und beim Belegen fielen **drei Fehler** auf, von denen zwei den
Kunden betrafen.

| Teil | Wo |
|---|---|
| A1 / B5 / B6 / B2 im Browser: Dialogwahl, Lauf, ausgelassene Abos, Hinweis im Entwurf | `tests/PROJ-107-zyklus-im-lauf.spec.ts` (7) |
| B1 / B3 im Browser: der Satz im Profil, das verschobene Ende, der Dialog | `tests/PROJ-107-kuendigung-im-profil.spec.ts` (4) |
| B3 / B4 an der Datenbank: ein Datum für zwei Konten und drei Beitrittstage, und was das Verschieben daran ändert | `tests/PROJ-107-kuendigung-am-zyklus-db.test.ts` (+3) |
| B4 am Einzug: eine Schliesswoche verschiebt die Sperre für alle, unabhängig vom Anker | `src/lib/sepa/ausgelassen.test.ts` (+5) |
| Die Ableitung „mit Zyklus“, an einer Stelle und geprüft | `src/lib/subscriptions/kuendigungsfenster.ts` (+ Test, 5) |

### Fehler 1: Der Hinweis im Profil erschien für niemanden

Die Seite fragte `billing_cycles`, um zu wissen, ob ein Zyklus eingetragen ist.
Auf dieser Tabelle liest **nur die Verwaltung**, und das ist Absicht (Migration
20261117140000). Für jeden Kunden kam eine leere Antwort zurück — ohne Fehler,
denn „keine Zeile“ ist kein Fehler. Die Seite fiel also still auf den alten
Fristsatz zurück, und der neue Satz war unerreichbar.

Die Lage ist genau die, vor der `.claude/rules/backend.md` warnt: Eine
Leseregel, die nichts zurückgibt, sieht aus wie eine leere Welt. Aufgefallen ist
es nur, weil der Browsertest den Satz wörtlich geprüft hat — der
Einheitentest der Textbausteine war grün, und die Seite sah unauffällig aus.

Jetzt leitet `ausEingetragenemZyklus` die Antwort aus dem Kündigungsfenster ab,
das der Kunde ohnehin bekommt. Die Ableitung ist deckungsgleich mit den beiden
SQL-Zweigen und unterscheidet alle drei Fälle eindeutig; der naheliegende
Vergleich `frist === zyklusschluss` läge an jedem siebten Datum daneben, weil
die Frist des Rückfallwegs auf einen Sonntag fällt und der Schluss manchmal auch.
Dass die Funktion selbst sagen sollte, welchen Weg sie ging, steht als offene
Frage.

### Fehler 2: Der Bestätigungsdialog nannte das Ende einen Tag zu spät

Eigener Nachtrag in PROJ-96, weil der Fehler beide Wege betraf und nicht erst
mit den Zyklen entstand. Kurz: Der Dialog sagt „läuft bis … und endet dann“
und braucht den letzten abgedeckten Tag, wurde aber mit dem
Wirksamkeitsdatum gefüllt — dem ersten Tag danach.

### Fehler 3: Eine Zusicherung in PROJ-96 schrieb den Fehler fest

Die Prüfung hiess „Der Kündigen-Dialog nennt dasselbe Datum“ und bestand,
weil beide Stellen dasselbe falsche Datum nannten. Zwei Angaben, die einander
bestätigen, sind kein Beleg, wenn beide aus derselben Zahl kommen. Sie nennt
jetzt beide Daten getrennt und prüft gegen, dass das frühere **nicht** im Dialog
steht.

### Was die Prüfungen aufräumen müssen

Beide neuen Browserdateien legen Zyklen an, und eine davon einen, der **heute**
umfasst — der gilt für das ganze Studio, solange er steht. Am 2026-12-10 verdarb
genau so eine liegengebliebene Zeile fünfundzwanzig fremde Prüfungen. Deshalb
dreimal Vorsorge: ein eigenes Konto mit eigenem Abo, Räumen auch beim **Start**
(ein Rest aus einem abgebrochenen Lauf würde das Anlegen ablehnen), und eine
Nachkontrolle nach dem Löschen. Geräumt wird nur, woran kein Lauf hängt; ein
Zyklus mit Einzug ist echtes Geld und wird gemeldet, nicht angefasst.

Dasselbe für den Entwurf: Er liegt in **2036**, wo sonst keine Prüfung arbeitet,
und wird am Ende gelöscht und nachgezählt. Ein stehengebliebener Entwurf sperrt
über die Vier-Wochen-Regel aus PROJ-70 fremde Suiten.

## Umsetzung — Stufe 2, vierter Teil: fertig (2026-11-18)

Die Upgrade-Differenz liest die Zyklen. Damit lesen **alle vier**
Zyklusrechnungen dieselbe Tabelle; die alte Formel lebt nur noch als Rückfall
für Tage ohne eingetragenen Zyklus.

| Teil | Wo |
|---|---|
| `zaehlt_zum_laufenden_zyklus` — die Frage, einmal | `supabase/migrations/20261118110000_proj107_upgrade_am_zyklus.sql` |
| `flatrate_upgrade_zyklus_wird_abgebucht` und `flatrate_upgrade_anrechnung` rufen sie auf | ebenda |
| Tests | `tests/PROJ-97-upgrade-ferienbewusst-db.test.ts` (+4) |

Dreimal stand dieselbe Frage da — zweimal für Einzüge, einmal für
Barzahlungen. Jetzt steht sie einmal da. Der Verweis des Laufs auf seinen
Zyklus hat Vorrang vor dem Datum, damit ein um einen Tag verschobener
Bankeinzug nicht den Zeitraum wechselt; dieselbe Regel wie `imSelbenZyklus` in
`src/lib/sepa/ausgelassen.ts`.

**Zwei Fälle, in denen vorher falsch gerechnet wurde**, beide durch je eine
Prüfung festgehalten, die vor der Migration rot war:

* Einzug oder Barzahlung am ersten Tag eines 42-Tage-Zyklus galt gegen Ende
  als abgelaufen — die Anrechnung fiel weg, **zu Lasten des Kunden**.
* Ein Einzug fünf Tage vor dem Zyklusbeginn wurde angerechnet, obwohl er zum
  Zyklus davor gehörte — **zu Lasten des Studios**.

## Umsetzung — Stufe 2, dritter Teil (2026-11-18)

Die Rechnung nennt den Leistungszeitraum: „Flatrate (30.11.2026 – 10.01.2027)".
Bei einem Mitgliedsbeitrag ist der Zeitraum die Angabe, auf die es ankommt —
er beantwortet „wofür war das?" und ist bei einer Rückfrage das Dokument, das
man vorlegt.

| Teil | Wo |
|---|---|
| `create_invoices_for_collection_run` nennt den Zeitraum | `supabase/migrations/20261118100000_proj107_leistungszeitraum.sql` |
| Tests | `tests/PROJ-107-leistungszeitraum-db.test.ts` (4) |

Drei Grenzen, und die beiden letzten sind wichtiger als die Angabe selbst:
**nur Abo-Positionen** (ein Ticket gilt für einen Abend), **nur mit Zyklus**
(lieber keine Angabe als eine erfundene), und **vor den Zusätzen**, weil der
Zeitraum zum Abo gehört und der Aufschlag zur Abrechnung.

Der Test lief vor der Migration bewusst einmal rot — und zwar nur im ersten
Fall. Die drei Gegenproben (Ticket, kein Zyklus, fremde Rolle) bestanden schon
vorher, womit belegt ist, dass die Prüfung etwas misst.

## Umsetzung — Stufe 2, zweiter Teil (2026-11-18)

Der Studierendenpreis liest die Zyklen. Von den drei Rechnungen war das die am
weitesten abgedriftete: `next_cycle_end` rechnet Ankerdatum + 28 · k und zählt
Ferien **gar nicht** mit — sie konnte mitten in einen Zyklus hinein umstellen,
und dann zahlte jemand für denselben Zeitraum zwei Preise.

| Teil | Wo |
|---|---|
| `umstellungAusZyklen`, rein und ohne Datenbank prüfbar | `src/lib/subscriptions/studentenpreis.ts` |
| Der Lauf lädt die Zyklen einmal statt je Abo | ebenda, `kuendigeUmstellungenAn` |
| Tests | `studentenpreis.test.ts` (+7), `tests/PROJ-102-studentenpreis-endet-db.test.ts` (+2) |

Der Umstellungstag ist jetzt für **alle** Abos derselbe — das ist kein
Nebeneffekt, sondern der Zweck. Die Zusage bleibt: mindestens vier Wochen
zwischen Ankündigung und neuem Preis, sonst einen Zyklus weiter. Die Konstante
heißt deshalb nicht mehr `ZYKLUS_TAGE`, sondern `VORLAUF_TAGE`: Seit ein Zyklus
42 Tage lang sein kann, wäre der alte Name eine Behauptung, die nicht stimmt.

Der Rückfallweg bleibt und wird von den unveränderten PROJ-102-Prüfungen
belegt — sie laufen ohne eingetragenen Zyklus für heute und treffen weiter den
Tag aus der alten Rechnung.

Offen aus Stufe 2: Upgrade-Differenz (PROJ-91/97), Leistungszeitraum auf der
Rechnung.

## Umsetzung — Stufe 2, erster Teil (2026-11-18)

Das Kündigungsfenster liest den eingetragenen Zyklus. Damit steht die
Zyklusrechnung nur noch einmal im Projekt — die zweite Fassung in SQL, vor der
die Migration zu PROJ-96 im Kommentar selbst warnte, ist ihre Aufgabe los.

| Teil | Wo |
|---|---|
| `abo_kuendigungsfenster` liest `billing_cycles` | `supabase/migrations/20261117230000_proj107_kuendigung_am_zyklus.sql` |
| AGB in beiden Sprachen, Stand auf 2026-11 | `terms-de.tsx`, `terms-en.tsx`, `src/lib/legal.ts` |
| Tests | `tests/PROJ-107-kuendigung-am-zyklus-db.test.ts` (4) |

**Keine Änderung an der Oberfläche.** Der Satz im Profil lautet schon
„Kündigung oder Pause bis {Datum} — wirkt dann zum {Datum}", und beide Angaben
stimmen im neuen Modell: Das erste ist das Zyklusende, das zweite der Tag
danach. Die Spalten `frist` und `frist_abgelaufen` bleiben deshalb in der
Signatur — `frist` trägt das Zyklusende, `frist_abgelaufen` ist mit Zyklus
immer falsch.

**Der Rückfall bleibt wörtlich erhalten** und ist geprüft: Ohne eingetragenen
Zyklus für den heutigen Tag gilt die Rechnung aus PROJ-96 unverändert. Deshalb
laufen deren sechs Browser- und elf Datenbankprüfungen weiter; beide Dateien
haben einen Nachtrag bekommen, der sie einordnet.

Offen aus Stufe 2: Studierendenpreis (PROJ-102), Upgrade-Differenz
(PROJ-91/97), Leistungszeitraum auf der Rechnung.

## Umsetzung — Stufe 1 (2026-11-17)

Vollständig: Fundament, Regel, Oberfläche, Tests.

| Teil | Wo |
|---|---|
| Tabelle, Trigger, `cycle_id` am Lauf | `supabase/migrations/20261117140000_proj107_zahlungszyklen.sql` |
| Korrektur: nur Überschneidung verboten | `supabase/migrations/20261117170000_proj107_nur_ueberschneidung_verboten.sql` |
| Die Regel „ein Einzug je Abo je Zyklus" | `src/lib/sepa/ausgelassen.ts` (`zyklus_eingezogen`) |
| Zyklus lesen, Einzüge je Abo | `src/lib/sepa/zyklus.ts` |
| Vorschlagsrechnung, offengelegt | `src/lib/sepa/zyklus-vorschlag.ts` |
| Aktionen | `src/lib/actions/admin/zyklen.ts` |
| Seite und Formular | `src/app/admin/zyklen/page.tsx`, `src/components/admin/zyklen/zyklen-manager.tsx` |
| Lauf hängt am Zyklus | `src/lib/actions/admin/sepa-collections.ts`, `src/app/admin/lastschriften/[id]/page.tsx` |
| Tests | `ausgelassen.test.ts` (+11), `zyklus-vorschlag.test.ts` (10), `tests/PROJ-107-zyklen-db.test.ts` (16), `tests/PROJ-107-zyklen.spec.ts` (14) |

**In der Produktion.** Alle Migrationen zu PROJ-107 sind eingespielt — Stufe 1 und 2 vom
2026-11-17/18, die Längengrenze am 2026-11-19. Eingespielt hat sie der Betreiber im
SQL-Editor; Claude schreibt die Datei und übergibt das SQL.

**Für den Betrieb:** Der erste Zyklus (30.11.2026–10.01.2027) wird über `/admin/zyklen`
eingetragen, nicht einmigriert — **erledigt am 2026-11-19** (Betreiber, Produktion). Damit der
Vorschlag für den **Folgezyklus** stimmt, muss die zweiwöchige Weihnachtspause unter „Ferien"
stehen.

**Und der Lauf wird am ersten Tag des Zyklus angelegt oder später, nie vorher.** Für den
ersten gemeinsamen Zyklus heißt das: ab dem 30.11.2026. Der Grund steht in der Migration
20261117230000 und ist leicht zu übersehen: Seit die Frist entfallen ist, wirkt eine Kündigung
bis zum **letzten Tag** des Zyklus. Wer den Lauf schon am 27.11. anlegt und freigibt, hat eine
Kündigung vom 28. oder 29.11. nicht darin und zieht für einen Zeitraum ein, den der Kunde
rechtzeitig gekündigt hat. Dieselbe Regel gilt für jeden weiteren Zyklus.

## Tech Design (Solution Architect)

_Erstellt 2026-11-17. Beschreibt **Stufe 1** im Detail — das, was der Umstieg am 30.11.2026
braucht — und skizziert Stufe 2 nur so weit, dass Stufe 1 ihr nicht im Weg steht._

### A) Was an Oberfläche entsteht

```
Verwaltung
├── Zyklen  (neue Seite, wie „Ferien")
│   ├── Liste: erster Tag · letzter Tag · Dauer · Zustand
│   │        Zustand ist eine von drei Auskünften:
│   │        „abgerechnet"  — in diesem Zyklus wurde schon eingezogen
│   │        „laufend"      — enthält den heutigen Tag
│   │        „künftig"      — noch nicht begonnen
│   ├── Formular „Zyklus anlegen"
│   │        erster Tag  = Tag nach dem letzten Zyklus (vorbelegt, bei leerer Liste frei)
│   │        letzter Tag = vier Kurswochen später (vorbelegt, änderbar) —
│   │                      gerechnet mit den eingetragenen Schließungen und
│   │                      offengelegt: „27.12.2026 + 14 Schließtage = 10.01.2027"
│   ├── Ändern und Löschen — nur bei „künftig"
│   └── Hinweis, wenn der letzte eingetragene Zyklus weniger als vier Wochen Vorlauf hat
│
├── Lastschriften  (bestehende Seite)
│   ├── Die nächsten Zyklen zum Mitlesen (neu) + Verweis auf die Zyklen-Seite
│   └── Formular „Lauf anlegen"  (geändert)
│            Zyklus        = Auswahl aus der Liste
│            Fälligkeitstag = erster Tag des Zyklus (vorbelegt, änderbar)
│
└── Lauf-Entwurf  (bestehende Seite)
    └── „Nicht aufgenommen" — ein Grund wird neu formuliert:
             statt „keine vier Wochen Abstand"
             künftig „In diesem Zyklus schon eingezogen am [Datum]"
```

Neu ist eine Seite und ein Abschnitt. Alles andere sind Änderungen an Formularen und
Sätzen, die es schon gibt — bewusst: Der Umstieg soll nichts verschieben, was du schon
kennst.

### B) Welche Angaben gespeichert werden

**Ein Zyklus** besteht aus vier Angaben: erster Tag, letzter Tag, wann angelegt, von wem.
Keine Nummer und kein Name — das Datum ist der Name. Vier Regeln hängen daran, und sie
gelten in der Datenbank, nicht im Formular:

1. Der letzte Tag liegt nicht vor dem ersten.
2. Der erste Tag ist der Tag nach dem letzten Tag des Vorgängers. Damit gibt es weder eine
   Lücke noch eine Überschneidung — und keinen Tag, der zu zwei Zyklen gehört.
3. Jedes Ende kommt nur einmal vor. So ist „der jüngste Zyklus" eine eindeutige Zeile und
   nicht eine Frage der Sortierung.
4. Ein Zyklus, in dem eingezogen wurde, ist unveränderlich.

**Ein Lastschriftlauf** merkt sich zusätzlich, zu welchem Zyklus er gehört. Heute trägt er
nur ein Fälligkeitsdatum; der Zyklus daneben macht aus „einmal je Zyklus" eine Nachfrage
statt einer Rechnung — und erlaubt es später, auf der Rechnung den Zeitraum zu nennen, ohne
ihn erneut zu ermitteln.

**Am Abo wird nichts gespeichert.** Kein „aktueller Zyklus", kein „bezahlt bis". Das wäre
ein Zustand, der mit der Zyklusliste synchron gehalten werden müsste — und jede zweite
Wahrheit über Geld ist genau das, was dieses Vorhaben beseitigen soll. Ob ein Abo in diesem
Zyklus schon eingezogen wurde, steht in den Positionen der Läufe, dort wo es herkommt.

**Entwürfe zählen mit**, wie bisher: Zwei offene Entwürfe zum selben Zyklus wären sonst zwei
Abbuchungen, sobald beide bestätigt werden.

**Für Zeiträume ohne eingetragenen Zyklus** gilt weiter die bisherige Vier-Wochen-Rechnung.
Das ist die Vergangenheit — und die Rückfallebene, falls der Umstieg verschoben werden muss.
Sie greift nicht stillschweigend: Wer einen Lauf für einen Tag ohne Zyklus anlegt, wird
darauf hingewiesen.

### C) Entscheidungen und warum

**Zyklen als eigene Liste, nicht als Datum am Abo.** Ein Datum an jedem Abo müsste bei jedem
Zykluswechsel für jeden Kunden fortgeschrieben werden — und jeder dieser Schreibvorgänge
kann scheitern, während die anderen gelingen. Eine Liste mit lückenlosen Zeiträumen gilt für
alle gleichzeitig, auch für Abos, die es heute noch nicht gibt.

**Lückenlosigkeit gehört in die Datenbank.** Bei den Barzahlern (PROJ-98) ist es genauso
gelöst und hat sich getragen. Eine Prüfung nur im Formular wäre wirkungslos, sobald Zyklen
einmal anders entstehen — aus einem Skript, einem Import, einer Reparatur von Hand.

**Der Lauf zeigt auf den Zyklus, statt dass man ihn aus dem Datum errät.** Verschiebst du
einen Fälligkeitstag um einen Tag über die Zyklusgrenze, soll der Lauf trotzdem zum
gemeinten Zyklus gehören. Ein Datumsvergleich würde das falsch beantworten, ein Verweis
nicht.

**Stufe 1 lässt das Kündigungsfenster absichtlich unberührt.** Die Rechnung „letzter Einzug
+ vier Wochen" ergibt in der Übergangszeit dasselbe Datum wie die Zyklusgrenze, solange die
Einzüge auf den Zyklusanfang fallen. Damit gilt pro Frage genau eine Regel — und in der
Woche vor dem 30.11. wird nicht an dem Teil gebaut, der Kunden etwas zusagt.

**Die Ferienrechnung bleibt im Code, verliert aber ihre Rolle in der Abrechnung.** Gelöscht
wird sie erst, wenn für alle Zeiträume Zyklen eingetragen sind. Ein Ausbau, der heute nichts
gewinnt, ist in der Woche vor einem Einzug kein guter Tausch.

**Der vorgeschlagene letzte Tag rechnet die Schließungen mit — und zeigt die Rechnung.**
Die vorhandene ferienbewusste Rechnung wird nicht abgeschafft, sondern degradiert: vom
Gesetz zum Vorschlag. Sie liefert den Vorbelegungswert, legt ihre Zwischenschritte offen
(„vier Wochen wären der 27.12., dazu 14 eingetragene Schließtage"), und der Betreiber
bestätigt oder überschreibt. Das ist der Unterschied zwischen einer Rechnung, der man
ausgeliefert ist, und einer, die man prüfen kann.

**Daraus folgt eine Voraussetzung, die nichts mit Code zu tun hat:** Schließungen müssen
unter „Ferien" eingetragen sein — sonst schlägt das Formular einen zu frühen letzten Tag
vor. In der Übergangszeit gilt das doppelt, weil bis Stufe 2 auch die Kündigungsdaten noch
aus dieser Rechnung kommen. Fehlt die Weihnachtspause dort, nennt das Profil einem
kündigenden Kunden den 28.12.2026 statt des 11.01.2027 — zwei Wochen zu früh.

**Der Zustand einer Zyklus-Zeile wird abgeleitet, nicht gespeichert.** „abgerechnet",
„laufend", „künftig" ergeben sich aus dem heutigen Tag und den Positionen der Läufe. Eine
gespeicherte Markierung könnte veralten.

### D) Fremdpakete

Keine. Liste, Formular und Auswahl entstehen aus den vorhandenen Bausteinen; die
Zyklen-Seite folgt dem Aufbau der Ferien-Verwaltung.

### Was Stufe 2 danach erbt

Kündigungsfenster, Studierendenpreis, Upgrade-Differenz und der Leistungszeitraum auf der
Rechnung lesen dann dieselbe Liste. Jede dieser Stellen rechnet heute selbst — die Umstellung
ist also jeweils ein Ersetzen, kein Hinzufügen. Erst danach verschwinden die doppelten
Fassungen, vor denen die Migration zu PROJ-96 im Kommentar warnt.

## QA Test Results (2026-12-11)

**Alle 24 Bedingungen erfüllt, kein offener Fehler.** Drei Fehler wurden beim
Belegen gefunden und behoben, zwei davon beim Kunden sichtbar — ihre
Beschreibung steht oben im fünften Teil.

### Was geprüft wurde

| Datei | Prüfungen | Art |
|---|---|---|
| `tests/PROJ-107-zyklen.spec.ts` | 14 | Browser: Liste, Formular, Vorschläge, Überschneidung, Lücke |
| `tests/PROJ-107-zyklus-im-lauf.spec.ts` | 7 | Browser: Dialogwahl, Lauf, ausgelassene Abos, Hinweis im Entwurf |
| `tests/PROJ-107-kuendigung-im-profil.spec.ts` | 4 | Browser: der Satz im Profil, verschobenes Ende, Dialog |
| `tests/PROJ-107-zyklen-db.test.ts` | 16 | Datenbank: Regeln, Rechte, sechs Lagen der Überschneidung |
| `tests/PROJ-107-kuendigung-am-zyklus-db.test.ts` | 7 | Datenbank: beide Wege, ein Datum für alle, Verschieben |
| `tests/PROJ-107-leistungszeitraum-db.test.ts` | 4 | Datenbank: der Zeitraum auf der Rechnung |
| `src/lib/sepa/ausgelassen.test.ts` | 58 | Einheiten: wer ausgelassen wird und warum |
| `src/lib/sepa/zyklus-wahl.test.ts` | 10 | Einheiten: laufender oder nächster Zyklus |
| `src/lib/subscriptions/kuendigungsfenster.test.ts` | 5 | Einheiten: welchen Weg das Fenster ging |

### Ergebnis der Läufe

| Lauf | Ergebnis |
|---|---|
| `npx vitest run src` | **1453 / 1453** in 107 Dateien |
| Datenbanktests der drei PROJ-107-Dateien | **27 / 27** |
| Die drei berührten Browserdateien, beide Geräte | **34 / 34** (8,8 min) |
| `npx tsc --noEmit`, `npm run lint`, `npm run build` | sauber |

Nach dem Lauf gegengeprüft: **keine** Zyklus-Zeile und **kein** Entwurf aus
diesen Prüfungen in der Testdatenbank zurückgeblieben, keine Fixtures mit
`E2E107`-Namen. Das ist hier kein Formalismus — ein Zyklus gilt für das ganze
Studio, und eine liegengebliebene Zeile rechnet jedem fremden Test das
Kündigungsfenster um.

### Was ausdrücklich **nicht** geprüft ist

- **Keine Migration nötig** für diesen Teil: `abo_kuendigungsfenster_intern`
  liefert auf dem Zyklusweg schon `frist = zyklusschluss` und
  `frist_abgelaufen = false`. „Keine Frist“ steht also seit dem 2026-11-17 in der
  Datenbank; gefehlt hat nur, dass die Oberfläche es sagt.
- **Der Stapelweg beim Bestätigen** (`bestaetigeBuchungenStapel`) bietet keine
  Wahl des Zyklus und nimmt immer den laufenden — so entschieden am 2026-12-11.
  Geprüft ist der einzelne Weg mit Dialog.
- **Englisch im Profil**: Der Schlüssel `cancelCycleEnd` ist in beiden Sprachen
  gesetzt, geprüft im Browser ist aber nur die deutsche Fassung. Die englische
  Zeile des Rückfallwegs prüft PROJ-96 weiter.
- **Die Ableitung `ausEingetragenemZyklus`** hängt an zwei SQL-Zweigen. Sie ist
  deckungsgleich und geprüft, bleibt aber eine Abhängigkeit — siehe die offene
  Frage dazu.

### Verdikt

**Auslieferbar.** Kein Fehler der Schwere Kritisch oder Hoch offen, keine
Migration auszuspielen.

## Deployment — Textnachtrag (2026-12-11)

| | |
|---|---|
| Stand | `5805411` |
| Deploy | `dpl_EeNWTuDW8fqybvmG15qFohwoXQYn` |
| Zeitpunkt | 2026-12-11, 21:21 Wiener Zeit |
| Bauzeit | 55 Sekunden |
| Adresse | https://app.viennasalsastudio.at |
| Marke | `v1.107.2-PROJ-107` |

Echter Git-Deploy: `app.viennasalsastudio.at` **und**
`viennasalsastudio-git-main-vienna-salsa-studio.vercel.app` zeigen auf diesen
Deploy. Keine Migration — die Änderung betrifft nur Text.

### Nachgesehen in Produktion

Beide Sprachfassungen der Seite wurden abgerufen und Wort für Wort geprüft:

| Adresse | Ergebnis |
|---|---|
| `/faq` | 200. „letzten Tag des laufenden Zyklus" vorhanden (sichtbarer Text und `FAQPage`-Auszeichnung), „Sonntag der letzten Kurswoche" steht nur noch als Orientierung daneben |
| `/en/faq` | 200. „last day of the current cycle" vorhanden, „Sunday of the last class week" nur noch als Orientierung |
| beide | „dieselbe Frist", „same deadline", „ab dem Ende des nächsten", „at the end of the next one" kommen nirgends mehr vor |

Keine Sprachvermischung: Die deutschen Formulierungen stehen nur auf `/faq`, die
englischen nur auf `/en/faq`.

## Deployment — Stufe 3 (2026-12-11)

| | |
|---|---|
| Stand | `3588a9f` (mit `18a7655` und `9215449`) |
| Deploy | `dpl_HB9tChsRciTDmZoCVtMxXuqVYe29` |
| Zeitpunkt | 2026-12-11, 20:45 Wiener Zeit |
| Bauzeit | 1 Minute |
| Adresse | https://app.viennasalsastudio.at |
| Marke | `v1.107.1-PROJ-107` |

Echter Git-Deploy: `app.viennasalsastudio.at` **und**
`viennasalsastudio-git-main-vienna-salsa-studio.vercel.app` zeigen auf diesen
Deploy.

**Die Migration lief zuerst.** `20261211170000_proj107_kuendigung_immer_am_zyklus.sql`
hat der Betreiber im SQL-Editor eingespielt — erst in die Testdatenbank, dort
geprüft, dann in die Produktion, und danach kam der Push. Umgekehrt hätte die
neue Oberfläche auf eine Funktion gezeigt, die den fortgerechneten Zyklus nicht
kennt.

**Was sie am Tag des Einspielens bewirkt: nichts Sichtbares.** Der 11.12.2026
liegt im ersten echten Zyklus (30.11.2026–10.01.2027), also antwortet die
Funktion wie bisher über den eingetragenen Zyklus. Der neue Weg greift erst,
wenn für einen Tag kein Zyklus eingetragen ist — frühestens nach dem
10.01.2027. Das ist gewollt: Die Änderung greift genau dort, wo bisher still
falsch gerechnet wurde.

### Nachgesehen in Produktion

| Adresse | Ergebnis |
|---|---|
| `/` | 200 |
| `/profil` | 307 nach `/login?redirect=%2Fprofil` |
| `/admin` | 307 nach `/login?redirect=/admin` |
| `/admin/zyklen` | 307 nach `/login?redirect=/admin` |
| `/admin/lastschriften` | 307 nach `/login?redirect=/admin` |

Was diese Prüfung **nicht** zeigt: Ein 307 belegt, dass die Seite existiert und
die Anmeldung verlangt — nicht, dass der Vorlauf-Hinweis und die Ferien an der
Zeile richtig erscheinen. Das ist angemeldet zu sehen.

### Der eine Handgriff zum Nachsehen

1. **Das Dashboard** (`/admin`): Steht dort kein Hinweis, ist alles in Ordnung —
   der nächste Zyklus ist weit genug entfernt. Erscheint einer, nennt er das
   Datum und führt zur Zyklen-Seite. Am 11.12.2026 ist zu erwarten, dass **kein**
   Hinweis erscheint, solange der Zyklus bis zum 10.01.2027 eingetragen ist: Das
   sind 30 Tage Vorlauf, zwei mehr als die Schwelle. Ab dem 14.12.2026 wird er
   erscheinen.
2. **`/admin/zyklen`**: Unter dem Zeitraum einer Zeile stehen jetzt die
   Schließungen, die hineinfallen — beim ersten Zyklus die Weihnachtspause, die
   seine 42 Tage erklärt. An einer Zeile ohne Schließung steht nichts.

### Zurücknehmen

Zweierlei, und in dieser Reihenfolge nur, wenn beides nötig ist:

1. **Die Oberfläche**: Vercel → Deployments → den vorigen (`q9ren7ytb`) →
   „Promote to Production". Der Vorlauf-Hinweis und die Ferien-Anzeige
   verschwinden damit; die Kündigungsrechnung bleibt die neue.
2. **Die Funktion**: den Block `abo_kuendigungsfenster_intern` aus
   `20261208120000_proj109_barzahler_gemeinsame_zyklen.sql` (samt `comment` und
   `revoke`) noch einmal ausführen. Dann gilt in einer Lücke wieder die alte
   Rechnung am einzelnen Abo. Daten gehen dabei nicht verloren — es ist eine
   Funktion, keine Tabelle.

## Deployment — Stufe 2 (2026-12-11)

| | |
|---|---|
| Stand | `cfc1456` (mit `434367f` und `c933f84`) |
| Deploy | `dpl_QCmyszduSjbzFx6oAYRzNVASBqQu` |
| Zeitpunkt | 2026-12-11, 13:49 Wiener Zeit |
| Bauzeit | 59 Sekunden |
| Adresse | https://app.viennasalsastudio.at |
| Marke | `v1.107.0-PROJ-107` |

Echter Git-Deploy, nicht von Hand hochgeschoben: Sowohl
`app.viennasalsastudio.at` als auch
`viennasalsastudio-git-main-vienna-salsa-studio.vercel.app` zeigen auf diesen
Deploy.

**Keine Migration auszuspielen.** Das war bei diesem Teil die wichtigste
Feststellung: `abo_kuendigungsfenster_intern` liefert auf dem Zyklusweg seit dem
2026-11-17 schon `frist = zyklusschluss` und `frist_abgelaufen = false`. „Keine
Frist“ stand also bereits in der Datenbank; gefehlt hat nur, dass die
Oberfläche es sagt.

### Nachgesehen in Produktion

| Adresse | Ergebnis |
|---|---|
| `/` | 200 |
| `/profil` | 307 nach `/login?redirect=%2Fprofil` |
| `/de/profil` | 307 nach `/profil` |
| `/admin/buchungen` | 307 nach `/login?redirect=/admin` |
| `/admin/lastschriften` | 307 nach `/login?redirect=/admin` |
| `/admin/zyklen` | 307 nach `/login?redirect=/admin` |

Was diese Prüfung **nicht** zeigt: Ein 307 belegt, dass die Seite existiert und
die Anmeldung verlangt — nicht, dass der neue Satz im Profil oder die Wahl im
Buchungsdialog richtig erscheinen. Das ist angemeldet zu sehen und steht unten
als der eine Handgriff für den Betreiber.

### Der eine Handgriff zum Nachsehen

Zwei Stellen, beide angemeldet, beide ohne Risiko:

1. **`/admin/buchungen`**, bei einer offenen regulären Buchung auf
   „Bestätigen“ — unter dem Preis steht jetzt „Beitrag ab“ mit dem laufenden
   Zyklus als Vorgabe. Der Dialog lässt sich schliessen, ohne etwas zu ändern.
2. **Das eigene Profil**, Klappe „Mein Abo“ — an einem aktiven Abo steht jetzt
   „Dieser Zyklus läuft bis …“ statt eines Stichtags, **sobald ein Zyklus für
   heute eingetragen ist**. Ist keiner eingetragen, bleibt die Fristzeile aus
   PROJ-96 stehen; das ist der Rückfallweg und richtig so.

   **Berichtigt am selben Tag durch Stufe 3:** Dieser Satz gilt nur noch im
   Kaltstart, also wenn überhaupt kein Zyklus eingetragen ist, der vor heute
   endet. In einer Lücke zwischen zwei Zyklen wird der Rhythmus jetzt
   fortgerechnet, und das Profil nennt dann dasselbe wie mit eingetragenem
   Zyklus — keine Frist, Ende des laufenden Zeitraums.

### Zurücknehmen

Über die Vercel-Oberfläche: Deployments → den vorigen (`cpfmykt8x`) →
„Promote to Production“. Datenbankseitig ist nichts zurückzunehmen — diese
Auslieferung hat kein Schema geändert.

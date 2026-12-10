# PROJ-111: Gutschein — Dauerrabatt oder nur die erste Abbuchung

## Status: Deployed
**Created:** 2026-12-09
**Last Updated:** 2026-12-10

## Dependencies
- Requires: PROJ-15 (Gutscheine & Rabattcodes) — die Tabelle `coupons`, die Prüfung
  „erstes Abo“ und das Einlösen beim Bestätigen der Buchungsanfrage
- Requires: PROJ-41 (Preise bei der Kursbuchung) — der Preis, von dem der Rabatt
  abgezogen wird, und die Kachel, in der der Kunde ihn sieht
- Requires: PROJ-102 (Studierendenpreis endet) — die vorgemerkte Preisänderung
  (`pending_price`, `pending_price_old`, `pending_price_date`) und der nächtliche Lauf,
  der fällige Vormerkungen umstellt
- Requires: PROJ-61 (Bankupload bestätigen) — die Bestätigung des Uploads ist der
  Moment, in dem die Rechnungen entstehen. Genau dort endet der Rabatt
- ~~Requires: PROJ-107 (Gemeinsame Zahlungszyklen)~~ — **mit dem Entwurf vom 2026-12-09
  entfallen.** Der Rabatt endet nicht an einem Datum, sondern nach der ersten Abbuchung;
  damit braucht dieses Feature keinen eingetragenen Folgezyklus und wartet nicht auf
  PROJ-107

## Problem

Ein Gutschein senkt heute den Preis des ersten Abos — und zwar für immer. Der
rabattierte Betrag wird beim Bestätigen zu `subscriptions.price`, und der
Lastschriftlauf bucht ihn Zyklus für Zyklus ab. Ein 20-%-Gutschein ist damit kein
Willkommensrabatt, sondern ein Dauerpreis von −20 %.

Das war nicht erkennbar: Die Spezifikation von PROJ-15 führt unter „Out of Scope“
*„Rabatt auf … spätere Abo-Zyklen“* und begründet es mit *„vermeidet Eingriff in die
laufende Abrechnung“*. Gemeint war: keine Mechanik, die einzelne Zyklen rabattiert.
Die Wirkung ist aber ein Rabatt auf alle Zyklen, weil ein Abo nur **einen** Preis hat.

Beides soll es geben, und welches von beidem, entscheidet der Betreiber beim Anlegen
des Gutscheins — nicht beim Bestätigen der Buchung, denn der Gutschein ist das
Werbemittel, und was er verspricht, muss vorher feststehen.

## User Stories
- Als Betreiber möchte ich beim Anlegen eines Gutscheins wählen, ob er dauerhaft gilt
  oder nur für die erste Abbuchung, damit ich eine Willkommensaktion machen kann, ohne
  mir einen Dauerpreis einzukaufen.
- Als Betreiber möchte ich in der Gutscheinliste auf einen Blick sehen, welche Art ein
  Code hat, damit ich bei der nächsten Aktion nicht den falschen weitergebe.
- Als Betreiber möchte ich beim Bestätigen einer Buchungsanfrage sehen, welcher Preis
  ab wann gilt, damit ich weiß, was ich gerade zusage.
- Als Kunde möchte ich beim Buchen erkennen, ob mein Code dauerhaft wirkt oder nur die
  erste Abbuchung senkt, damit ich nicht von der zweiten Abbuchung überrascht werde.
- Als Kunde möchte ich die bevorstehende Preisänderung in meinem Bereich sehen, damit
  ich sie nachlesen kann, ohne nachzufragen.

## Out of Scope
- **Rabatt über mehr als eine Abbuchung** (etwa „die ersten drei Zyklen“) — die Auswahl
  hat genau zwei Werte. Mehrere Stufen hätten eine eigene Tabelle gebraucht und wären
  ohne Not schwer vorherzusagen.
- **Eine eigene Benachrichtigung zum Ende des Rabatts** — bewusst nicht, siehe
  Product Decisions. Der reguläre Preis wird beim Buchen genannt und steht im Profil.
- **Nachträgliche Änderung schon eingelöster Gutscheine** — wer den Code eingelöst hat,
  behält seinen Preis und seine Vormerkung. Eine Umstellung wirkt nur auf künftige
  Einlösungen, wie ein neuer Kurskostensatz nur nach vorn wirkt (PROJ-110).
- **Rabatt auf Drop-ins, Tickets oder Bestandsabos** — bleibt wie in PROJ-15 draußen.
- **Rabatt in Prozent *und* Betrag gleichzeitig** — unverändert eines von beiden.
- **Eine Oberfläche, um eine Vormerkung von Hand zu setzen oder zu löschen** — das
  wäre ein eigenes Thema. Hier entsteht die Vormerkung allein beim Bestätigen.

## Acceptance Criteria

**Anlegen und Verwalten**

- [x] Angenommen ich lege einen Gutschein an, wenn ich das Formular öffne, dann gibt es
      eine Auswahl zwischen „dauerhaft“ und „nur erste Abbuchung“, und „dauerhaft“ ist
      vorbelegt
- [x] Angenommen ich lege einen Gutschein mit „nur erste Abbuchung“ an, wenn ich
      speichere, dann steht die Art an diesem Code und ist in der Liste zu sehen
- [x] Angenommen ein Gutschein wurde schon eingelöst, wenn ich seine Art ändere, dann
      gilt die neue Art nur für künftige Einlösungen — bestehende Abos und ihre
      Vormerkungen bleiben unverändert
- [x] Angenommen ein Gutschein wurde vor diesem Feature angelegt, wenn ich die Liste
      öffne, dann steht er als „dauerhaft“ da — so hat er immer gewirkt

**Buchen (Kundensicht)**

- [x] Angenommen ich gebe einen gültigen dauerhaften Gutschein ein, wenn die Prüfung
      antwortet, dann sagt der Hinweis, dass der Code den Beitrag dauerhaft senkt
- [x] Angenommen ich gebe einen gültigen Gutschein „nur erste Abbuchung“ ein, wenn die
      Prüfung antwortet, dann nennt der Hinweis den rabattierten Betrag **und** den
      regulären Beitrag ab der zweiten Abbuchung
- [x] Angenommen ich gebe einen Code ein, der für mich nicht gilt, wenn die Prüfung
      antwortet, dann ändert sich an der Ablehnung nichts gegenüber PROJ-15

**Bestätigen (Verwaltung)**

- [x] Angenommen eine Anfrage trägt einen dauerhaften Gutschein, wenn ich den
      Bestätigen-Dialog öffne, dann ist der Preis rabattiert vorgeschlagen und der
      Hinweis sagt „dauerhaft“ — wie heute
- [x] Angenommen eine Anfrage trägt einen Gutschein „nur erste Abbuchung“, wenn ich den
      Dialog öffne, dann ist der Preis rabattiert vorgeschlagen und der Hinweis nennt
      den regulären Preis ~~samt dem Datum, ab dem er gilt~~ **und sagt, dass es kein
      Datum gibt — umgestellt wird, sobald die erste Abbuchung abgerechnet ist**
      (Text nachgezogen am 2026-12-10: Der Entwurf vom 2026-12-09 hat das Datum
      abgeschafft, diese Zeile war stehen geblieben)
- [x] Angenommen ich bestätige eine solche Anfrage, wenn das Abo entsteht, dann ist der
      rabattierte Betrag sein Preis, und der reguläre Preis ist am Abo als der vermerkt,
      der nach der ersten Abbuchung gilt — ohne Datum
- [x] Angenommen ich öffne die Kundenakte zu einem solchen Abo, wenn ich es ansehe, dann
      steht dort, dass erst die erste Abbuchung rabattiert ist und welcher Preis danach
      gilt
- [x] Angenommen ich bestätige mehrere Anfragen stapelweise (PROJ-48), wenn darunter
      eine mit „nur erste Abbuchung“ ist, dann entsteht ihre Vormerkung genauso wie beim
      einzelnen Bestätigen

**Umstellen**

- [x] Angenommen ein Abo mit Rabattmerker steht in einem Lastschriftlauf, wenn ich den
      Bankupload bestätige, dann ist die Rechnung über den **rabattierten** Betrag — und
      von diesem Moment an läuft das Abo zum regulären Preis, der Merker ist abgeräumt
- [x] Angenommen ein Lauf ist angelegt, aber noch nicht bestätigt, wenn ich ihn verwerfe
      oder die Position entferne, dann bleibt der Rabatt erhalten — abgebucht ist erst,
      was eine Rechnung hat
- [x] Angenommen die Verwaltung hat den Preis des Abos zwischenzeitlich von Hand
      geändert, wenn die erste Abbuchung durchgeht, dann wird der Merker **nicht**
      angewendet, sondern nur abgeräumt — ein Preis von Hand sticht den Merker
      (dieselbe Regel wie in PROJ-102)
- [x] Angenommen das Abo ist gekündigt oder pausiert, wenn ein Lauf angelegt wird, dann
      steht es nicht darin, und der Merker bleibt unangetastet
- [x] Angenommen der Kunde sieht sein Profil, wenn seine erste Abbuchung noch
      rabattiert ist, dann steht dort der rabattierte Betrag **und** der Preis, der danach
      gilt — ohne Datum, weil es keines gibt

## Edge Cases

- ~~**Kein Folgezyklus eingetragen.**~~ **Entfallen am 2026-12-09.** Der Merker braucht
  kein Datum, also auch keinen eingetragenen Zyklus. Das Bestätigen muss deshalb nichts
  verweigern — der Fall, gegen den die Verweigerung schützen sollte (ein stiller
  Dauerrabatt), kann so nicht mehr entstehen.
- **Eingestiegen, kurz bevor der Zyklus endet.** Der ursprüngliche Entwurf hätte hier den
  Rabatt verschluckt: Die Vormerkung zum nächsten Zyklusbeginn wäre fällig gewesen, bevor
  überhaupt einmal abgebucht wurde. Mit dem Merker am Ereignis statt am Datum trägt die
  erste Abbuchung den Rabatt, egal wann sie kommt.
- **Rücklastschrift auf die erste Abbuchung.** Der Rabatt ist verbraucht: Die Rechnung ist
  entstanden, das Abo läuft ab jetzt zum regulären Preis. Eine fehlgeschlagene Einziehung
  ist ein Zahlungsvorgang und keine Preisfrage — nachzufordern ist der rabattierte Betrag
  (PROJ-37).
- **Gekündigt, bevor je abgebucht wurde.** Der Merker bleibt am Abo stehen und wirkt
  nichts: Der reguläre Preis wird nie hergestellt, weil nie eingezogen wird. Harmlos, und
  kein Grund für eine Aufräumung.
- **Einstieg mitten im Zyklus.** Der Kunde zahlt für den Rest des Zyklus den vollen
  Preis (Regel aus PROJ-107) — und genau diese Abbuchung trägt den Rabatt. Ab dem
  nächsten Zyklusbeginn gilt der reguläre Preis.
- **Die Verwaltung überschreibt den vorgeschlagenen Preis.** Die Vormerkung bleibt der
  reguläre Preis aus der Anfrage. Trägt die Verwaltung als Preis genau den regulären
  Betrag ein, entsteht **keine** Vormerkung — es gibt nichts umzustellen.
- **Rabatt größer als der Preis.** Wie heute: Der rabattierte Preis ist nie kleiner als
  0 €. Die Vormerkung auf den regulären Preis bleibt davon unberührt.
- **Gutschein wird zwischen Anfrage und Bestätigung ungültig** (abgelaufen, erschöpft,
  stillgelegt). Wie heute: Er wird nicht eingelöst, die Anfrage wird trotzdem
  bestätigt. Dann gibt es keinen Rabatt — und folglich auch keine Vormerkung.
- **Der Kunde steigt vor der ersten Abbuchung auf die Flatrate um** (PROJ-87/88). Das
  Upgrade setzt einen eigenen Preis; der Merker darf den nicht überschreiben. Deshalb
  merkt sich das Abo **beide** Beträge — den rabattierten, den es gesetzt hat, und den
  regulären. Stimmt der Preis nicht mehr mit dem rabattierten überein, wurde er von Hand
  oder durch ein Upgrade geändert: Dann wird der Merker nur abgeräumt, nicht angewendet.
  Dieselbe Regel, die in PROJ-102 schon gilt — und dort räumt sie auch wirklich ab, nicht
  nur manchmal: `stelleFaelligeUm` löscht die Vormerkungsfelder außerhalb der Bedingung.
  Der offene Punkt aus dem ersten Entwurf ist damit am Code beantwortet.
- **Zwei Codes, ein Kunde.** Unverändert: Es wird höchstens einer eingelöst, und nur
  beim allerersten Abo.

## Technical Requirements
- Sicherheit: Das Anlegen und Ändern von Gutscheinen bleibt Admin-Sache (RLS, wie
  PROJ-15). Die Art eines Codes ist über `check_coupon_code` für den Kunden sichtbar —
  das ist gewollt, sie gehört in den Hinweis beim Buchen.
- Die Art ist ein Wert mit genau zwei möglichen Inhalten, in der Datenbank
  abgesichert (CHECK), nicht nur in der Oberfläche.
- Keine neue Benachrichtigungsart, also keine Migration an
  `notification_queue.event_type`.

## Open Questions
- [ ] Soll die Gutscheinliste zählen, wie viele Abos gerade noch im Rabatt laufen (also
      einen offenen Merker haben)? Wäre ein Nebenprodukt des Merkers und erst nach
      der ersten Aktion zu beurteilen.
- [ ] **Barzahler mit Gutschein „nur erste Abbuchung“.** Für sie entsteht keine
      Rechnung aus einem Lastschriftlauf, der Merker bliebe also stehen und der Rabatt
      endete nie. Heute ist das ohne Wirkung, weil ein Gutschein beim ersten Abo eingelöst
      wird und Barzahler von Hand eingetragen werden (PROJ-82/84). Zu entscheiden, bevor
      ein Barzahler je einen Code bekommt: Soll die Barzahlungserfassung den Merker
      genauso abräumen? (Beim Entwurf am 2026-12-09 aufgefallen.)
- [ ] **Weg B aus BUG-1: Soll der Dialog aufhören, einen Gutschein anzubieten, den die
      Datenbank nicht mehr einlösen wird?** Heute kann ein Rabatt gewährt werden, ohne
      gezählt zu werden — ein Nebeneffekt aus PROJ-15, nicht aus diesem Feature. Nach der
      Behebung von BUG-1 kostet das kein Geld mehr am falschen Ende (der Rabatt endet
      jetzt in jedem Fall), aber die Zählung „x von y eingeöst“ bleibt ungenau. Eigene
      Spezifikation, wenn es stört. (In der QA am 2026-12-10 aufgefallen.)

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Die Art steht am Gutschein, nicht an der Buchung | Der Gutschein ist das Werbemittel; was er verspricht, muss vor der Weitergabe feststehen. An der Buchung wäre es eine Entscheidung der Verwaltung über den Kopf des Kunden hinweg | 2026-12-09 |
| Den Rabatt trägt die **erste Abbuchung**, auch wenn das ein angebrochener Zyklus ist | Einfach zu erklären („Ihre erste Abbuchung ist günstiger“) und es mildert genau die Stelle, an der ein Neukunde heute am ehesten reklamiert: voller Preis für einen halben Zyklus | 2026-12-09 |
| Keine eigene Benachrichtigung zum Ende des Rabatts | Der reguläre Preis war von Anfang an vereinbart, wird beim Buchen genannt und steht als Vormerkung im Profil. Eine eigene Art hätte eine Migration und zweisprachige Texte gekostet, ohne dem Kunden etwas Neues zu sagen | 2026-12-09 |
| ~~Ohne eingetragenen Folgezyklus wird das Bestätigen verweigert~~ — **entfallen**, ersetzt durch die Zeile darunter | Die Verweigerung schützte davor, ohne Vormerkung zu bestätigen. Hängt der Rabatt am Ereignis statt am Datum, gibt es nichts mehr zu verweigern | 2026-12-09 |
| Der Rabatt endet **nach der ersten Abbuchung**, nicht an einem Datum | Beim Entwurf kam heraus, dass die Vormerkung zum nächsten Zyklusbeginn den Rabatt in einem häufigen Fall verschluckt: Wer kurz vor Zyklusende einsteigt und für diesen Zyklus keinen Lauf mehr bekommt, wird erstmals im nächsten Zyklus abgebucht — da ist die Vormerkung schon fällig. Am Ereignis hält das Versprechen immer | 2026-12-09 |
| Die Abnahmebedingung zum Bestaetigen-Dialog nennt kein Datum mehr | Der Text verlangte noch „den regulaeren Preis samt dem Datum, ab dem er gilt“ — ein Rest aus dem ersten Entwurf. Seit dem 2026-12-09 endet der Rabatt an einem Ereignis; die Oberflaeche sagt das ausdruecklich. In der QA am 2026-12-10 nachgezogen, ohne Aenderung am Verhalten | 2026-12-10 |
| Der Merker folgt dem angehefteten Gutschein, nicht der tatsächlichen Einlösung | In der QA zeigte BUG-1, dass beides auseinanderfällt: Zwei offene Anfragen mit demselben Code sind erlaubt, eingelöst wird aber nur einmal. Der Rabatt *wurde* trotzdem zweimal gewährt, also muss er zweimal enden. Die Alternative — den zweiten Gutschein gar nicht mehr anbieten — wäre die größere Änderung und bleibt eine eigene Frage | 2026-12-10 |
| Bestandsgutscheine sind „dauerhaft“, und das ist auch die Vorbelegung | So haben sie immer gewirkt; alles andere wäre eine rückwirkende Änderung an Zusagen, die draußen sind | 2026-12-09 |
| Eine Änderung der Art wirkt nur nach vorn | Dieselbe Linie wie bei den Kurskosten in PROJ-110: Eine Änderung legt die Zukunft fest und lässt die Vergangenheit stehen | 2026-12-09 |
| Genau zwei Werte, keine Stufen wie „die ersten drei Zyklen“ | Zwei Werte sind vorhersagbar und ohne neue Tabelle zu haben. Stufen wären eine eigene Spezifikation — wenn sich zeigt, dass sie gebraucht werden | 2026-12-09 |

### Technical Decisions
<!-- Added by /architecture -->
| Decision | Rationale | Date |
|----------|-----------|------|
| Die Art ist ein Wert am Gutschein mit genau zwei erlaubten Inhalten, in der Datenbank abgesichert | Eine Prüfung nur in der Oberfläche hält nicht: Dieselbe Tabelle wird von der Gutscheinprüfung, vom Einlösen und vom Bestätigen gelesen. Bestandscodes bekommen „dauerhaft“ als Vorgabewert — so haben sie immer gewirkt | 2026-12-09 |
| Umgestellt wird dort, wo die Rechnungen entstehen, und nicht im nächtlichen Lauf | „Abgebucht“ heißt in diesem Projekt genau eines: Die Bestätigung des Bankuploads hat aus den Positionen Rechnungen gemacht (PROJ-61). Das ist derselbe Vorgang, in dem auch die Vorabankündigungen eingereiht werden — eine Stelle, ein Schritt, keine zwei Wahrheiten | 2026-12-09 |
| Ein Lauf, der verworfen oder korrigiert wird, verbraucht den Rabatt nicht | Dasselbe Kriterium von der anderen Seite: Vor der Bestätigung gibt es keine Rechnung, also ist nichts abgebucht. Hinge die Umstellung am Erzeugen der Bankdatei, kostete eine abgelehnte Datei den Kunden seinen Rabatt (PROJ-47) | 2026-12-09 |
| Ein eigener Merker am Abo, nicht die Vormerkung aus PROJ-102 | Die Vormerkung hat ein Datum und einen einzigen Platz. Ohne Datum fiele sie dem nächtlichen Lauf nie zu, und der Platz ist belegt: Solange eine Vormerkung steht, kündigt PROJ-102 das Ende des Studierendenpreises nicht an. Zwei Dinge auf einem Platz wären eine Falle | 2026-12-09 |
| Der Merker hält **beide** Beträge: den rabattierten und den regulären | Nur so ist beim Abbuchen zu erkennen, ob der Preis zwischenzeitlich von Hand oder durch ein Flatrate-Upgrade geändert wurde. Stimmt er nicht mehr, wird der Merker abgeräumt und nicht angewendet — dieselbe Regel wie in PROJ-102 | 2026-12-09 |
| Der reguläre Preis kommt aus der Anfrage, nicht aus einer Rechnung zur Laufzeit | Es ist der Preis, der dem Kunden bei der Anfrage gezeigt wurde und seit damals feststeht (PROJ-41). Später nachzurechnen hieße, eine Zusage im Nachhinein zu verändern | 2026-12-09 |
| Die Gutscheinprüfung für den Kunden muss neu angelegt werden, nicht geändert | `check_coupon_code` gibt eine feste Satzform zurück; um die Art mitzuliefern, ändert sich diese Form. Eine Datenbankfunktion lässt ihre Rückgabeform nicht ersetzen — sie muss fallen und neu entstehen. Das gehört in dieselbe Migration, sonst steht die Buchung zwischen zwei Fassungen | 2026-12-09 |
| Die Kundenauskunft nennt keinen Termin, sondern „ab der zweiten Abbuchung“ | Es gibt kein Datum mehr, und das ist ehrlicher: Wann die zweite Abbuchung kommt, hängt am Zyklus und am Lauf. Ein genannter Termin wäre ein Versprechen, das die Anwendung nicht hält | 2026-12-09 |
| Die Gültigkeitsregel eines Gutscheins liegt an einer Stelle, nicht in jeder Ansicht neu | Bei der Behebung von BUG-1 prüfte die Buchungsliste Stilllegung, Ablauf und Kontingent, der Server dagegen nichts. Jede Seite für sich zu reparieren hätte die nächste Abweichung nur verschoben. `gutscheinNochGueltig` ist jetzt die eine Regel, die Liste und Server lesen — Dialog und Ergebnis können nicht mehr auseinanderlaufen | 2026-12-10 |
| Keine neue Benachrichtigungsart | `notification_queue.event_type` hat eine geprüfte Liste; eine neue Art kostet eine Migration und zweisprachige Texte. Der reguläre Preis steht beim Buchen und im Profil — eine Nachricht sagte nichts Neues | 2026-12-09 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)

**In einem Satz:** Der Gutschein bekommt eine Art, das Abo bekommt einen Merker „der
reguläre Preis gilt nach der ersten Abbuchung“ — und abgeräumt wird dieser Merker genau
dort, wo aus einer Lastschriftposition eine Rechnung wird.

### A) Was wo hinzukommt

```
Gutscheine verwalten  (/admin/gutscheine)
+-- Formular .................... Auswahl: dauerhaft | nur erste Abbuchung
|                                 (dauerhaft ist vorbelegt)
+-- Liste ....................... je Code ein Abzeichen mit der Art

Kurs buchen  (Kundensicht)
+-- Gutscheinfeld ............... der Hinweis nennt bei „nur erste Abbuchung“
                                  beide Beträge: rabattiert und regulär danach

Buchungsanfragen  (/admin/buchungen)
+-- Bestätigen-Dialog ........... rabattierter Preis vorgeschlagen, dazu der
|                                 Satz, welcher Preis ab der zweiten Abbuchung gilt
+-- Stapel-Vorschau ............. dieselbe Angabe je Zeile        (PROJ-48)

Kundenakte  (/admin/kunden/…)
+-- Abo mit Rabatt .............. „erste Abbuchung rabattiert, danach X €“

Mein Bereich  (Kundensicht, /profil)
+-- Abo mit Rabatt .............. derselbe Satz, ohne Datum

Lastschrift  (/admin/lastschriften/…)
+-- Bankupload bestätigen ....... hier endet der Rabatt: Rechnung über den
                                  rabattierten Betrag, Abo ab jetzt regulär
```

### B) Was gespeichert wird

**Am Gutschein** eine Art: dauerhaft oder nur die erste Abbuchung. Genau zwei mögliche
Inhalte, von der Datenbank erzwungen. Bestandscodes sind dauerhaft, weil sie es immer
waren.

**Am Abo**, und nur bei einem Gutschein der zweiten Art, zwei Beträge: der rabattierte,
den das Abo gerade hat, und der reguläre, der nach der ersten Abbuchung gelten soll. Kein
Datum. Warum zwei und nicht einer: Beim Abbuchen muss zu erkennen sein, ob der Preis
inzwischen von Hand oder durch ein Flatrate-Upgrade geändert wurde. Steht dort nicht mehr
der rabattierte Betrag, hat jemand anders entschieden — dann wird der Merker weggeräumt
und **nicht** angewendet. Das ist dieselbe Regel, mit der PROJ-102 das Ende des
Studierendenpreises absichert.

Beide Beträge verschwinden in dem Moment, in dem die erste Rechnung entsteht. Ein Abo
ohne Merker ist ein Abo mit einem Preis — nicht mehr und nicht weniger.

**Keine neue Tabelle.** Zwei Spalten am Abo, eine am Gutschein.

### C) Tech-Entscheidungen und warum

**1. „Abgebucht“ ist in diesem Projekt kein Gefühl, sondern ein Zeitpunkt.** Eine
Lastschriftdatei kann heruntergeladen, von der Bank abgelehnt, korrigiert und neu erzeugt
werden; ein Lauf kann verworfen werden. Erst wenn der Betreiber bestätigt, dass die Bank
die Datei angenommen hat, entstehen die Rechnungen — das war die ganze Absicht von
PROJ-61. Genau dort endet der Rabatt. Hinge er am Erzeugen der Datei, würde eine
abgelehnte Datei den Kunden seinen Rabatt kosten; hinge er am Datum, verfiele er bei
jedem, der kurz vor Zyklusende einsteigt.

**2. Ein eigener Merker, nicht die vorhandene Vormerkung.** Die Vormerkung aus PROJ-102
braucht ein Datum, und sie hat nur einen Platz. Ohne Datum würde der nächtliche Lauf sie
nie aufgreifen. Und wäre sie belegt, könnte PROJ-102 das Ende des Studierendenpreises
nicht ankündigen — die Ankündigung setzt voraus, dass dort nichts steht. Ein studierender
Neukunde mit Willkommensrabatt hätte zwei Dinge auf einem Platz gehabt.

**3. Die Umstellung sitzt im selben Vorgang wie die Rechnungserstellung.** Nicht davor,
nicht danach, nicht in einem zweiten Lauf, der es „nachher auch noch“ macht. Was in
einem Schritt geschieht, kann nicht halb geschehen.

**4. Was der Kunde liest, nennt keinen Termin.** „Ihre erste Abbuchung: 48 €, danach
60 €“ statt „ab 29.01. 60 €“. Wann die zweite Abbuchung kommt, hängt am Zyklus und
daran, wann der Betreiber einzieht. Ein Datum wäre ein Versprechen, das die Anwendung
nicht in der Hand hat.

**5. Der reguläre Preis ist der aus der Anfrage.** Er wurde dem Kunden beim Buchen gezeigt
und steht seit damals fest (PROJ-41). Überschreibt der Betreiber den Vorschlag im Dialog,
bleibt der reguläre Preis der aus der Anfrage — und trägt er genau den regulären Betrag
ein, entsteht gar kein Merker, weil es nichts umzustellen gibt.

**6. Die Gutscheinprüfung muss neu entstehen.** Sie liefert dem Kunden heute eine feste
Satzform; die Art kommt hinzu, damit der Hinweis beim Buchen die Wahrheit sagen kann. Eine
Datenbankfunktion lässt ihre Rückgabeform nicht einfach ersetzen — sie muss fallen und neu
angelegt werden, in derselben Migration, damit die Buchung nie zwischen zwei Fassungen
steht.

**7. Eine Migration, und der Betreiber spielt sie ein.** Sie bringt die Art am Gutschein,
die zwei Spalten am Abo, die neue Gutscheinprüfung und die Erweiterung der
Rechnungserstellung. Erst einspielen, dann ausliefern — Code vor der Migration zeigt
Fehler statt Gutscheinen.

### D) Abhängigkeiten

Keine neuen Pakete. Verwendet wird, was vorhanden ist: die Gutscheintabelle und ihre
Prüfung (PROJ-15), der Preis aus der Anfrage (PROJ-41), die Regel „ein Preis von Hand
sticht eine Vormerkung“ (PROJ-102), die Bestätigung des Bankuploads (PROJ-61) und die
Preisanzeige im Profil.

**PROJ-107 ist keine Voraussetzung mehr.** Das war im ersten Entwurf die unangenehmste
Abhängigkeit — ein Feature, das auf ein noch unfertiges wartet. Mit dem Merker am Ereignis
statt am Datum ist sie weg.

### Was dieses Design nicht löst

- **Mehr als eine rabattierte Abbuchung.** Der Merker kennt „bis zur ersten“ und sonst
  nichts. „Die ersten drei Zyklen“ bräuchte einen Zähler und wäre ein eigenes Vorhaben.
- **Ein Rabatt für Barzahler.** Wer kein Lastschriftmandat hat, kommt in keinem Lauf vor,
  also entsteht für ihn keine Rechnung aus einem Lauf — der Merker würde ewig stehen und
  der Rabatt nie endeten. Gutscheine gelten wie in PROJ-15 beim ersten Abo mit Mandat; für
  Barzahler ist das eine offene Frage, nicht ein stiller Fehler.
- **Der Blick von oben: wie viele Abos gerade noch im Rabatt laufen.** Wäre ein
  Nebenprodukt des Merkers und steht als offene Frage in der Spezifikation.

## Implementation Notes

**Migration** `supabase/migrations/20261209233000_proj111_gutschein_art_und_erste_abbuchung.sql`
— am 2026-12-09 in die **Testdatenbank** eingespielt (Produktion folgt vor dem Push).
Vier Teile:

1. `coupons.discount_scope` (`not null default 'permanent'`, CHECK auf genau zwei Werte).
   Bestandscodes sind damit dauerhaft, ohne dass eine Zeile angefasst wird.
2. `subscriptions.intro_price` und `subscriptions.intro_regular_price`, dazu die Bedingung
   `subscriptions_intro_beides_oder_nichts`: beide Beträge oder keiner, und der reguläre
   nie unter dem rabattierten. Ein halber Merker ist in der Datenbank unmöglich.
3. `check_coupon_code` fällt und entsteht neu mit `discount_scope` in der Rückgabe — die
   Satzform einer Funktion lässt sich nicht ersetzen (Präzedenz: PROJ-44).
4. `release_collection_run` bekommt nach `create_invoices_for_collection_run` zwei
   UPDATEs: der erste stellt den regulären Preis her, wo `price` noch dem `intro_price`
   entspricht (Cent-Spielraum 0,005); der zweite räumt alle übrigen Merker der
   abgerechneten Abos ab, ohne den Preis anzufassen. Reihenfolge ist wesentlich — der
   zweite trifft genau die Fälle, in denen der Preis von Hand oder durch ein
   Flatrate-Upgrade geändert wurde. Beide Funktionen wurden Zeile für Zeile gegen ihre
   vorherige Fassung geprüft, damit sich am Geldweg nichts anderes verschiebt.

**Gemeinsamer Baustein** `src/lib/gutscheine/rabattart.ts`: die zwei Werte, die
Aufschriften, `zuRabattart()` (Unbekanntes gilt als dauerhaft) und `introMerker()`. Die
Regel, wann ein Merker entsteht, steht damit genau einmal — und wird vom Einzeldialog
(Vorschau), vom einzelnen Bestätigen und vom Stapel aus derselben Quelle gelesen. 14
Unit-Tests.

**Verwaltung** (`/admin/gutscheine`): Auswahl im Anlege-Formular mit „Dauerrabatt“ als
Vorbelegung und einem erklärenden Satz darunter; das Raster ging von fünf auf drei
Spalten, damit sechs Felder nicht zerquetscht werden. In der Liste eine Spalte „Gilt“,
in der die Art zugleich **umgestellt** werden kann — ein Bearbeitungsweg für Gutscheine
gab es bisher nicht. Neue Server-Action `setCouponScope`, Validierung serverseitig gegen
dieselben zwei Werte.

**Kundensicht beim Buchen:** `checkCouponCode` liefert die Art mit. Steht der Tarif schon
fest, nennt der Hinweis **beide** Beträge (`couponFirstChargeAmounts`), sonst wenigstens
die Regel; der dauerhafte Fall sagt jetzt ausdrücklich „dauerhaft, Zyklus für Zyklus“.
Fünf neue bzw. geänderte Texte in `messages/de.json` und `messages/en.json`.

**Bestätigen:** Der Hinweis im Dialog rechnet mit dem Preis, der **gerade im Feld steht** —
überschreibt der Betreiber den Vorschlag mit dem regulären Betrag, sagt die Zeile sofort,
dass kein Merker entsteht. Der Stapel zeigt dieselbe Angabe je Zeile. Beide Wege schreiben
den Merker am Abo; die Werte rechnet der Server neu aus, nicht der Bildschirm.

**Der Merker folgt dem angehefteten Gutschein, nicht der Einlösung.** Ein Gutschein, der
zwischen Anfrage und Bestätigung ungültig wurde, erzeugt keinen Merker — genau wie im Edge
Case beschrieben. Geprüft wird das mit `gutscheinNochGueltig` aus
`src/lib/gutscheine/rabattart.ts`, und zwar von der Buchungsliste und vom Server mit
derselben Regel, damit Dialog und Ergebnis nicht auseinanderlaufen können.

Der Rückgabewert von `redeem_coupon_for_booking` steuert den Merker **nicht**. Das war der
erste Entwurf und die Ursache von BUG-1: Die Datenbank löst nur ein, solange der Kunde kein
Abo hat — bei zwei Anfragen mit demselben Code wurde der Rabatt also zweimal gewährt, aber
nur einmal beendet. Siehe die QA-Ergebnisse unten.

**Anzeige:** Kundenakte („Erste Abbuchung rabattiert — danach X €“, unter dem Abo-Namen)
und Kundenprofil (`introDiscountNotice`, über dem Kündigen-Knopf, ohne Datum).

**Nebenbei:** `rabattierterPreis()` nimmt jetzt `Pick<Gutschein, …>` statt eines ganzen
Gutscheins — der Rabatt rechnet ohne Code, und der Buchungsdialog hat keinen.

**Geprüft:** `npx tsc --noEmit` sauber, `npm run lint` sauber, `npx vitest run src`
1405/1405 (105 Dateien, +20 neu), `npm run build` erfolgreich. Gegen die Testdatenbank
nachgewiesen: `first_charge` wird angenommen, ohne Angabe gilt `permanent`, ein dritter
Wert wird mit SQLSTATE 23514 abgelehnt, Umstellen funktioniert — Probedaten restlos
aufgeräumt.

**Offen für die QA:** Der Geldweg (`release_collection_run`) ist noch nicht gegen die
laufende Datenbank bewiesen — dazu braucht es eine Admin-Sitzung mit zweiter Stufe, also
den Playwright-Lauf. Das ist der erste Punkt der QA.

## QA Test Results

**Geprueft am:** 2026-12-10
**Stand:** 17 Abnahmebedingungen — **alle 17 erfuellt.** Eine davon ist mit einer
Korrektur an ihrem eigenen Text erfuellt (Bedingung 9).
**1 Fehler gefunden (BUG-1, Schwere Hoch), behoben am 2026-12-10 und nachgeprueft.
Kein Fehler offen.**

### Wie geprueft wurde

| Ebene | Datei | Umfang |
|---|---|---|
| Einheiten | `src/lib/gutscheine/rabattart.test.ts` | 21 Pruefungen auf `introMerker`, die Arten und `gutscheinNochGueltig` |
| Einheiten | `src/lib/bookings/stapel.test.ts` | 6 neue Pruefungen auf den Merker im Stapelvorschlag |
| Datenbank | `tests/PROJ-111-gutschein-erste-abbuchung-db.test.ts` | 20 Pruefungen: das Umstellen, die CHECKs, die Gutscheinpruefung, die Rechte |
| Oberflaeche | `tests/PROJ-111-gutschein-art.spec.ts` | 14 Pruefungen, **Chromium und Mobile Safari je 14/14** (die 14. ist die Regression auf BUG-1) |

Das **Umstellen** steht absichtlich im Datenbanktest und nicht im Browser: Es
entscheidet sich in `release_collection_run`, und dorthin kommt ein Browser nicht.
Ein Oberflaechentest haette hier nur gemessen, dass ein Knopf klickbar ist.

Dazu: `npx tsc --noEmit` sauber, `npm run lint` sauber, `npx vitest run src`
1412/1412, `npm run build` erfolgreich.

### Abnahmebedingungen

**Anlegen und Verwalten**

| # | Bedingung | Ergebnis | Belegt durch |
|---|---|---|---|
| 1 | Auswahl im Formular, „dauerhaft“ vorbelegt | erfuellt | E2E „Das Formular bietet beide Arten an“ |
| 2 | Anlegen mit „nur erste Abbuchung“ steht am Code und in der Liste | erfuellt | E2E „Ein neuer Code mit nur erste Abbuchung“ (auch nach dem Neuladen) |
| 3 | Aenderung der Art wirkt nur fuer kuenftige Einloesungen | erfuellt | E2E „Die Art nachtraeglich zu aendern laesst das Abo in Ruhe“ |
| 4 | Bestandscode steht als „dauerhaft“ da | erfuellt | E2E „Ein Code von vor diesem Feature“; DB „ohne Angabe gilt permanent“ |

**Buchen (Kundensicht)**

| # | Bedingung | Ergebnis | Belegt durch |
|---|---|---|---|
| 5 | Dauerhafter Code: der Hinweis sagt „dauerhaft“ | erfuellt | E2E „Ein dauerhafter Code sagt, dass er dauerhaft wirkt“ |
| 6 | „Nur erste Abbuchung“: der Hinweis nennt beide Betraege | erfuellt | E2E „nennt beide Betraege“ (48,00 € und 65,00 €) |
| 7 | Ablehnung unveraendert gegenueber PROJ-15 | erfuellt | E2E „Ein ungueltiger Code wird abgelehnt wie bisher“; Regression PROJ-15 21/21 |

**Bestaetigen (Verwaltung)**

| # | Bedingung | Ergebnis | Belegt durch |
|---|---|---|---|
| 8 | Dauerhaft: Preis rabattiert vorgeschlagen, Hinweis „dauerhaft“ | erfuellt | E2E „Ein dauerhafter Gutschein sagt Dauerrabatt“ (52 €, kein Merker) |
| 9 | „Nur erste Abbuchung“: regulaerer Preis ~~samt dem Datum, ab dem er gilt~~ | erfuellt **mit Korrektur am AC** | siehe „Korrektur an einer Abnahmebedingung“ |
| 10 | Beim Bestaetigen entsteht der Merker, ohne Datum | erfuellt (nach der Behebung von BUG-1) | E2E gruen (`intro=48 regulaer=65`); E2E „Zwei Anfragen mit demselben Code“: beide Abos tragen den Merker |
| 11 | Kundenakte nennt den Rabatt und den Preis danach | erfuellt | E2E „Nach dem Bestaetigen steht der Merker in der Kundenakte“ |
| 12 | Stapel erzeugt den Merker genauso | erfuellt | E2E „Der Stapel legt denselben Merker an wie der Einzelweg“ |

**Umstellen**

| # | Bedingung | Ergebnis | Belegt durch |
|---|---|---|---|
| 13 | Bankupload bestaetigt: Rechnung rabattiert, Abo regulaer, Merker weg | erfuellt | DB „stellt bei der Freigabe um“; DB „Rechnung ueber den rabattierten Betrag“ (48 €) |
| 14 | Lauf nicht bestaetigt oder verworfen: Rabatt bleibt | erfuellt | DB „haelt den Merker, solange der Lauf nicht freigegeben ist“ und „auch wenn der offene Lauf verworfen wird“ |
| 15 | Preis von Hand sticht den Merker, der wird nur abgeraeumt | erfuellt | DB „laesst einen Preis von Hand stehen“ (70 € bleibt 70 €, Merker weg) |
| 16 | Gekuendigt oder pausiert: nicht im Lauf, Merker unangetastet | erfuellt | DB „laesst ein Abo ausserhalb des Laufs unangetastet“ |
| 17 | Kundenprofil: beide Betraege, kein Datum | erfuellt | E2E „Der Kunde sieht denselben Satz, ohne Datum“ (Pruefung auf ein Datumsmuster schlaegt bewusst an, wenn eines auftaucht) |

### Korrektur an einer Abnahmebedingung

Bedingung 9 verlangte den regulaeren Preis „samt dem Datum, ab dem er gilt“. Ein
Datum gibt es nach der Produktentscheidung vom 2026-12-09 nicht mehr — der Rabatt
endet an einem Ereignis. Die Zeile war aus dem ersten Entwurf stehen geblieben; die
Oberflaeche sagt stattdessen ausdruecklich, dass es kein Datum gibt und wann
umgestellt wird. Die Bedingung ist entsprechend nachgezogen (im AC-Block oben
durchgestrichen und ersetzt). Keine Aenderung am Verhalten, nur am Text.

### Grenzfaelle aus der Spezifikation

| Grenzfall | Geprueft | Ergebnis |
|---|---|---|
| ~~Kein Folgezyklus eingetragen~~ | entfallen | Der Merker braucht kein Datum, also auch keinen Zyklus |
| Eingestiegen kurz vor Zyklusende | ja, baulich | Im ganzen Weg kommt kein Datum vor; der Merker haengt an der Rechnung. Der Fall kann nicht mehr entstehen |
| Ruecklastschrift auf die erste Abbuchung | ja, abgeleitet | Der Merker ist mit der Rechnung verbraucht (DB-Test). Was danach mit der Zahlung passiert, findet keinen Merker mehr vor — nachgefordert wird der rabattierte Betrag (PROJ-37) |
| Gekuendigt, bevor je abgebucht wurde | ja | DB „Abo ausserhalb des Laufs“: Merker bleibt, wirkt nichts |
| Einstieg mitten im Zyklus | ja, baulich | wie oben — kein Datum im Spiel |
| Verwaltung ueberschreibt den Preis | ja | E2E: der Hinweis sagt sofort „es entsteht kein Merker“; DB: ein Preis von Hand wird nicht ueberschrieben |
| Rabatt groesser als der Preis | ja | Einheitentest: Preis 0 €, Merker `{0, 65}` — der regulaere Preis bleibt unberuehrt |
| Gutschein wird zwischen Anfrage und Bestaetigung ungueltig | ja | abgelaufen/aufgebraucht/stillgelegt: die Liste zeigt den Code nicht mehr als gueltig, es gibt keinen Vorschlag und keinen Merker. Eine Variante schlug fehl (BUG-1) und ist behoben — Oberflaeche und Server lesen jetzt dieselbe Regel |
| Umstieg auf die Flatrate vor der ersten Abbuchung | ja | derselbe Mechanismus wie „Preis von Hand“ (DB-Test) |
| Zwei Codes, ein Kunde | unveraendert | PROJ-15, Regression gruen |

### Gefundene Fehler

**BUG-1 — Der Bestaetigen-Dialog verspricht einen Merker, der nicht entsteht.
Schwere: Hoch. Behoben am 2026-12-10, nachgeprueft.**

Hoch und nicht Mittel, weil hier **Bedingung 10 verletzt** ist — das ist nicht ein
Grenzfall neben dem Feature, sondern sein Kern: Der Rabatt endet nicht. Der Weg
dorthin braucht keinen Kunstgriff, nur zwei Kurse und einen Code.

Zwei offene Anfragen mit demselben Code. Die Datenbank laesst das zu, solange der
Kunde noch kein Abo hat — beide Anfragen tragen den Gutschein.

So nachzustellen (genau so gemessen am 2026-12-10):

1. Ein Kunde ohne Abo stellt zwei Anfragen fuer zwei Kurse, beide mit demselben
   Code der Art „nur erste Abbuchung“ (65 € Kurspreis, 17 € Rabatt).
2. Die Verwaltung bestaetigt die erste Anfrage. Dialog: „Nur die erste Abbuchung
   ueber 48,00 € — ab der zweiten gilt 65,00 €.“ Vorschlag 48 €. Das Abo entsteht
   mit `intro_price = 48`, `intro_regular_price = 65`. Richtig.
3. Die Verwaltung bestaetigt die zweite Anfrage. Der Dialog sagt **denselben Satz**
   und schlaegt wieder 48 € vor.
4. Das zweite Abo entsteht mit `price = 48`, aber **`intro_price = null`**. Es
   bleibt fuer immer bei 48 €.

Ursache: Der Merker folgt der *tatsaechlichen* Einloesung. `redeem_coupon_for_booking`
loest beim zweiten Mal nicht ein, weil der Kunde nun ein Abo hat — die Einloesung
zaehlt korrekt nur einmal. Der Preis im Feld ist davon unberuehrt, also wird der
Rabatt gegeben, aber nicht beendet. Genau der Dauerrabatt, den dieses Feature
abschaffen soll.

Vor PROJ-111 war der Ausgang derselbe (48 € fuer immer) — neu ist, dass die
Oberflaeche jetzt das Gegenteil zusagt. Eine falsche Zusage ueber Geld ist schlimmer
als eine fehlende.

Zwei moegliche Wege, beide gehoeren in den Entwicklungsschritt und nicht in die QA:

- **A (eine Zeile):** Der Merker folgt dem angehefteten Gutschein und dem
  eingetragenen Preis, nicht der Einloesung. Dann haelt die Zusage immer. Der
  Rabatt *wurde* gegeben, also ist es richtig, ihn zu beenden.
- **B (groesser, eigenes Thema):** Der Dialog hoert auf, einen Gutschein
  anzubieten, den die Datenbank nicht mehr einloesen wird — dieselbe Pruefung wie
  im Einloese-Vorgang. Das raeumt zugleich einen alten Nebeneffekt aus PROJ-15 auf:
  ein Rabatt, der gewaehrt, aber nie gezaehlt wird.

Empfehlung war **A jetzt, B als eigene Spezifikation** — der Code ist noch nicht
ausgeliefert. Der Betreiber hat am 2026-12-10 Weg A gewaehlt.

**Behoben am 2026-12-10 (Weg A).** Der Merker richtet sich nach dem angehefteten
Gutschein und dem eingetragenen Preis, nicht nach der Einloesung.

Die eine Zeile allein haette die Abweichung nur umgedreht. Der Server las
`discount_scope`, ohne die Gueltigkeit zu pruefen; die Buchungsliste prueft
dagegen Stilllegung, Ablauf und Kontingent. Ein abgelaufener Gutschein und ein von
Hand gesenkter Preis haetten dann einen Merker erzeugt, von dem der Dialog nie
gesprochen hat — derselbe Fehler, nur in die andere Richtung. Deshalb liegt die
Regel jetzt an **einer** Stelle, und beide Seiten lesen sie:

| Datei | Aenderung |
|---|---|
| `src/lib/gutscheine/rabattart.ts` | neu `gutscheinNochGueltig(gutschein, heute)`: stillgelegt, abgelaufen, aufgebraucht. Ausdruecklich **nicht** die Einloesung — ob eingeloest wird, entscheidet die Datenbank, und zwar mit der zusaetzlichen Bedingung „der Kunde hat noch kein Abo“ |
| `src/lib/actions/admin/bookings.ts` | Einzelweg und Stapel: der Rueckgabewert von `redeem_coupon_for_booking` steuert den Merker nicht mehr. Der Merker entsteht aus dem angehefteten Gutschein, wenn `gutscheinNochGueltig` haelt |
| `src/app/admin/buchungen/page.tsx` | die bisher eingebaute Gueltigkeitspruefung ruft dieselbe Regel auf, statt sie ein zweites Mal zu formulieren |
| `src/lib/gutscheine/rabattart.test.ts` | 7 neue Pruefungen auf die Regel, darunter der Fall aus BUG-1: `redemption_count: 1` bei `max_redemptions: 1` ist aufgebraucht, bei mehr nicht |

Warum das richtig ist: Der Rabatt *wurde* in beiden Faellen gegeben — 48 € statt
65 €. Dass die Einloesung nur einmal zaehlt, ist Absicht und bleibt so. Beendet
werden muss der Rabatt aber dort, wo er gewaehrt wurde.

Nachgeprueft, genau wie der Fehler gemessen wurde: dieselben zwei Anfragen mit
demselben Code, beide ueber die Oberflaeche bestaetigt. Beide Abos tragen jetzt
`intro_price = 48` und `intro_regular_price = 65`, der Dialog nennt in beiden
Runden 65,00 €, und `redemption_count` steht weiterhin auf **1**. Das steht als
14. Pruefung dauerhaft in der Suite („BUG-1: Zwei Anfragen mit demselben Code —
beide Abos fallen zurueck“), gruen auf Chromium und Mobile Safari.

Weg B ist damit nicht erledigt, nur entschaerft: Ein Gutschein, der gewaehrt aber
nicht gezaehlt wird, bleibt ein alter Nebeneffekt aus PROJ-15. Als Offene Frage
vermerkt.

### Sicherheitsdurchsicht (Red Team)

Fuenf Angriffe versucht, fuenf abgewehrt — alle als dauerhafte Pruefungen in
`tests/PROJ-111-gutschein-erste-abbuchung-db.test.ts`. Gemessen wurde jeweils der
**Inhalt danach**, nicht nur „es gab keinen Fehler“: Eine Sperre durch RLS liefert
leer statt Fehler, und ein Test, der das verwechselt, meldet gruen.

| Versuch | Ergebnis |
|---|---|
| Kunde liest die Gutscheintabelle | leer — die Art eines Codes ist Betreibersache |
| Kunde stellt die Art eines Gutscheins um | ohne Wirkung, Wert unveraendert |
| Kunde setzt den Merker an seinem **eigenen** Abo (um den Preis senken zu lassen) | ohne Wirkung. Zusaetzlich verbietet die CHECK-Bedingung die Richtung „regulaer unter rabattiert“ |
| Kunde gibt einen Lastschriftlauf frei | `not authorized` |
| Unangemeldeter fragt die Gutscheinpruefung | `not authenticated` |

Dazu geprueft: Der Kunde **darf** den Merker an seinem eigenen Abo lesen (gewollt,
er steht im Profil) — diese Pruefung belegt zugleich, dass die Schreibsperre oben
wirklich am Schreibrecht scheitert und nicht schon am Leserecht.

Weiter gegen die Oberflaeche geprueft: Die Betraege des Merkers rechnet immer der
Server aus den Werten der Anfrage; der Bildschirm schickt nur den Preis, und der
war schon vorher die Entscheidung der Verwaltung (begrenzt durch `MAX_PRICE`). Ein
Merker laesst sich damit nicht von aussen einschmuggeln.

### Regression

| Suite | Ergebnis | Warum geprueft |
|---|---|---|
| PROJ-15 Gutscheine + PROJ-48 Stapel | 21/21 | Die Texte `couponValidPercent`/`couponValidFixed` haben einen Zusatz bekommen; die Stapelvorschau hat eine Zeile mehr |
| PROJ-41 Preise + PROJ-102 Studierendenpreis | 21/21 | Buchungsdialog und die Abo-Anzeige im Profil |
| DB: PROJ-68, PROJ-102, PROJ-87, PROJ-111 | 79/79 | `release_collection_run` und `create_invoices_for_collection_run` liegen im Geldweg; PROJ-102 teilt die Regel „ein Preis von Hand sticht eine Vormerkung“ |
| `npx vitest run src` | 1412/1412 | alle Einheiten- und Komponententests |

Nach der Behebung von BUG-1 vollstaendig wiederholt, weil der Fix die
Buchungsliste und beide Bestaetigungswege anfasst:

| Suite | Ergebnis |
|---|---|
| PROJ-111 Oberflaeche, Chromium | 14/14 |
| PROJ-111 Oberflaeche, Mobile Safari | 14/14 |
| PROJ-15 Gutscheine + PROJ-48 Stapel, Chromium | 21/21 |
| PROJ-111 Datenbank | 20/20 |
| `npx vitest run src` | 1412/1412 |

### Konsole und Markup

Auf `/admin/gutscheine` (samt Auf- und Zuklappen der neuen Auswahl und einer
Umstellung in der Liste), `/admin/buchungen` und `/admin/kunden`: **keine Fehler,
keine React-Warnungen, keine Hydration-Meldung.** Die einzigen vier Meldungen
betrafen ein Bild auf der Startseite (Next.js-Hinweis zu `loading="eager"`), ohne
Bezug zu diesem Feature. `tests/markup-verschachtelung.test.ts` 3/3 — die neuen
`span`-Bloecke stehen in keinem Absatz.

### Nebenbefunde (nicht blockierend)

- **PostgREST und der Vorgabewert.** Eine Einfuegung mit **mehreren** Zeilen in
  `coupons`, bei der nicht jede Zeile `discount_scope` nennt, scheitert: PostgREST
  bildet die Vereinigung aller Spalten und schreibt fuer die fehlende ausdruecklich
  NULL, statt den Vorgabewert greifen zu lassen. Die Anwendung ist nicht betroffen
  (sie legt einzeln an und setzt die Art immer). Ein Seed oder ein Skript mit
  gemischten Zeilen laeuft hier auf. Beim Aufbau der E2E-Fixtures gefunden.
- **Zwei Fallen in den Pruefungen selbst**, beide schon aus anderen Features
  bekannt und hier erneut zugeschnappt: Der Abschnitt „Mein Abo“ im Kundenbereich
  ist zugeklappt (wie PROJ-102), und `style: "currency"` liefert in Node und im
  Browser verschiedene Zeichenfolgen — geprueft wird deshalb die Zahl (wie PROJ-47).
- **Die Suite raeumt ihren Kurs weg.** PROJ-15 laesst seinen Fixture-Kurs stehen
  und nutzt ihn wieder; diese Suite loescht ihn, nachdem eine liegengebliebene
  Zeile in PROJ-107 einmal fuenfundzwanzig Pruefungen verdorben hat. Die
  Restekontrolle in `afterAll` wirft, wenn Gutschein, Kurs oder Abo uebrig bleiben.

### Urteil

**Auslieferbar.** Alle 17 Abnahmebedingungen sind erfuellt, kein Fehler ist offen.
Belegt ist der Geldweg in der Datenbank, die Oberflaeche in beiden Browsern, die
Rechte aus Kundensicht und die Regression der angrenzenden Features.

BUG-1 war der eine Fehler der Schwere Hoch und ist behoben: Oberflaeche und Server
lesen dieselbe Gueltigkeitsregel, der Merker folgt dem Gutschein und nicht der
Einloesung. Die Zusage im Dialog haelt jetzt auch dann, wenn ein Kunde zwei
Anfragen mit demselben Code stellt — dauerhaft abgesichert durch die
14. Oberflaechenpruefung.

Status **Approved**.

**Vor dem Ausliefern:** Die Migration
`20261209233000_proj111_gutschein_art_und_erste_abbuchung.sql` liegt nur in der
Testdatenbank. Sie muss in der Produktion eingespielt sein, **bevor** der Code
dorthin geht — sonst zeigt die Gutscheinliste einen Fehler statt der Codes.

## Deployment

**Stand:** `7007258` — **Deploy:** `dpl_5uH7mJWAhGERd2i6iKN5xt1uUb9w`, 2026-12-10
14:46 (Wien), Bauzeit 1 min. Tag `v1.111.0-PROJ-111`. Betroffen sind
`https://app.viennasalsastudio.at/admin/gutscheine` (die neue Auswahl im Formular
und die Spalte „Gilt“ in der Liste), `/admin/buchungen` (der Hinweis im
Bestätigen-Dialog und in der Stapelvorschau), `/admin/kunden/<id>` und `/profil`.

Wie bei PROJ-110 über die **Git-Anbindung**: Der Push auf `main` hat den Deploy von
selbst ausgelöst. Beide Aliasse zeigen auf diesen Deploy,
`viennasalsastudio-git-main-…` eingeschlossen — der Beleg, dass es ein echter
Git-Deploy war und kein CLI-Wurf. Sechs Commits, ausschließlich PROJ-111.

Die Reihenfolge stimmte: Die Migration
`20261209233000_proj111_gutschein_art_und_erste_abbuchung.sql` war vor dem Push in
der Produktion (Betreiber, 2026-12-10). Das war hier nicht Formsache — die
Gutscheinliste liest `discount_scope`. Ohne die Spalte hätte die Seite einen
Fehler gezeigt statt der Codes.

### Nachgeprüft gegen die Produktion
- `/` antwortet mit **200**
- `/admin/gutscheine`, `/admin/buchungen` und `/admin/kunden` antworten einem
  anonymen Besucher mit **307** nach `/login?redirect=/admin`, `/profil` mit **307**
  nach `/login?redirect=%2Fprofil`. Die Routen sind also ausgeliefert (ein fehlender
  Build hätte 404 ergeben, ein Serverfehler 500) **und** die Wache greift
- Keine neuen Umgebungsvariablen, also nichts in Vercel nachzutragen
- `tsc`, Lint und Build liefen vor dem Push lokal durch; der Vercel-Build ebenso

**Was von hier aus nicht geprüft werden kann:** Dass `discount_scope` in der
Produktion wirklich lesbar ist. Der anonyme Besucher wird umgeleitet, **bevor** die
Abfrage läuft — die 307 beweist die Route, nicht die Spalte. Dafür wäre eine
Anmeldung in der Produktion nötig, und Produktionsdaten bleiben außerhalb der
Konversation (CLAUDE.md).

Der erste Blick gehört deshalb dem Betreiber, und ein Aufruf reicht: **`/admin/gutscheine`
öffnen.** Zeigt die Liste die bestehenden Codes mit der Spalte „Gilt“ auf
„Dauerrabatt“, ist alles belegt — die Spalte existiert, der Vorgabewert hat
gegriffen, und die Bestandscodes wirken weiter wie bisher. Zeigt die Seite einen
Fehler, fehlt die Migration.

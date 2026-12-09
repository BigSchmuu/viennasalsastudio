# PROJ-111: Gutschein — Dauerrabatt oder nur die erste Abbuchung

## Status: Planned
**Created:** 2026-12-09
**Last Updated:** 2026-12-09

## Dependencies
- Requires: PROJ-15 (Gutscheine & Rabattcodes) — die Tabelle `coupons`, die Prüfung
  „erstes Abo“ und das Einlösen beim Bestätigen der Buchungsanfrage
- Requires: PROJ-41 (Preise bei der Kursbuchung) — der Preis, von dem der Rabatt
  abgezogen wird, und die Kachel, in der der Kunde ihn sieht
- Requires: PROJ-102 (Studierendenpreis endet) — die vorgemerkte Preisänderung
  (`pending_price`, `pending_price_old`, `pending_price_date`) und der nächtliche Lauf,
  der fällige Vormerkungen umstellt
- Requires: PROJ-107 (Gemeinsame Zahlungszyklen) — der Beginn des Folgezyklus ist das
  Datum der Vormerkung. **PROJ-107 ist noch In Progress**; ohne eingetragenen Folgezyklus
  verweigert dieses Feature das Bestätigen (siehe Edge Cases)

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

- [ ] Angenommen ich lege einen Gutschein an, wenn ich das Formular öffne, dann gibt es
      eine Auswahl zwischen „dauerhaft“ und „nur erste Abbuchung“, und „dauerhaft“ ist
      vorbelegt
- [ ] Angenommen ich lege einen Gutschein mit „nur erste Abbuchung“ an, wenn ich
      speichere, dann steht die Art an diesem Code und ist in der Liste zu sehen
- [ ] Angenommen ein Gutschein wurde schon eingelöst, wenn ich seine Art ändere, dann
      gilt die neue Art nur für künftige Einlösungen — bestehende Abos und ihre
      Vormerkungen bleiben unverändert
- [ ] Angenommen ein Gutschein wurde vor diesem Feature angelegt, wenn ich die Liste
      öffne, dann steht er als „dauerhaft“ da — so hat er immer gewirkt

**Buchen (Kundensicht)**

- [ ] Angenommen ich gebe einen gültigen dauerhaften Gutschein ein, wenn die Prüfung
      antwortet, dann sagt der Hinweis, dass der Code den Beitrag dauerhaft senkt
- [ ] Angenommen ich gebe einen gültigen Gutschein „nur erste Abbuchung“ ein, wenn die
      Prüfung antwortet, dann nennt der Hinweis den rabattierten Betrag **und** den
      regulären Beitrag ab der zweiten Abbuchung
- [ ] Angenommen ich gebe einen Code ein, der für mich nicht gilt, wenn die Prüfung
      antwortet, dann ändert sich an der Ablehnung nichts gegenüber PROJ-15

**Bestätigen (Verwaltung)**

- [ ] Angenommen eine Anfrage trägt einen dauerhaften Gutschein, wenn ich den
      Bestätigen-Dialog öffne, dann ist der Preis rabattiert vorgeschlagen und der
      Hinweis sagt „dauerhaft“ — wie heute
- [ ] Angenommen eine Anfrage trägt einen Gutschein „nur erste Abbuchung“, wenn ich den
      Dialog öffne, dann ist der Preis rabattiert vorgeschlagen und der Hinweis nennt
      den regulären Preis samt dem Datum, ab dem er gilt
- [ ] Angenommen ich bestätige eine solche Anfrage, wenn das Abo entsteht, dann steht
      der rabattierte Preis als Preis und der reguläre als Vormerkung zum Beginn des
      nächsten Zahlungszyklus
- [ ] Angenommen ich bestätige eine solche Anfrage, wenn ich danach das Dashboard
      öffne, dann steht die bevorstehende Preisänderung in der Liste der vorgemerkten
      Änderungen
- [ ] Angenommen ich bestätige mehrere Anfragen stapelweise (PROJ-48), wenn darunter
      eine mit „nur erste Abbuchung“ ist, dann entsteht ihre Vormerkung genauso wie beim
      einzelnen Bestätigen

**Umstellen**

- [ ] Angenommen ein Abo hat eine Vormerkung zum heutigen Tag, wenn der nächtliche Lauf
      durchgeht, dann läuft das Abo ab jetzt zum regulären Preis und die Vormerkung ist
      abgeräumt
- [ ] Angenommen die Verwaltung hat den Preis des Abos zwischenzeitlich von Hand
      geändert, wenn die Vormerkung fällig wird, dann wird sie **nicht** angewendet —
      ein Preis von Hand sticht eine Vormerkung (bestehende Regel aus PROJ-102)
- [ ] Angenommen das Abo ist gekündigt oder pausiert, wenn die Vormerkung fällig wird,
      dann wird sie nicht angewendet
- [ ] Angenommen der Kunde sieht sein Profil, wenn eine Vormerkung besteht, dann stehen
      alter Preis, neuer Preis und Datum dort — ohne weitere Arbeit, die Anzeige gibt es
      seit PROJ-102

## Edge Cases

- **Kein Folgezyklus eingetragen.** Dann hat die Vormerkung kein Datum. Das Bestätigen
  wird **verweigert**, mit der Begründung „Trage zuerst den nächsten Zahlungszyklus
  ein“ und einem Link dorthin; die Anfrage bleibt offen. Ein Bestätigen ohne Vormerkung
  wäre ein stiller Dauerrabatt — die gefährlichste der drei Möglichkeiten, weil niemand
  davon erfährt.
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
- **Der Kunde kündigt vor der Umstellung.** Die Vormerkung wird nicht angewendet, der
  reguläre Preis wird nie abgebucht.
- **Der Kunde steigt vor der Umstellung auf die Flatrate um** (PROJ-87/88). Das Upgrade
  setzt einen eigenen Preis; die Vormerkung darf den nicht überschreiben. Die bestehende
  Regel deckt das ab: Stimmt der Preis nicht mehr mit dem vorgemerkten alten Wert
  überein, bleibt die Vormerkung liegen. **Zu prüfen**, dass sie dabei auch abgeräumt
  wird und nicht ewig stehen bleibt.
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
      eine offene Vormerkung haben)? Wäre ein Nebenprodukt der Vormerkung und erst nach
      der ersten Aktion zu beurteilen.

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Die Art steht am Gutschein, nicht an der Buchung | Der Gutschein ist das Werbemittel; was er verspricht, muss vor der Weitergabe feststehen. An der Buchung wäre es eine Entscheidung der Verwaltung über den Kopf des Kunden hinweg | 2026-12-09 |
| Den Rabatt trägt die **erste Abbuchung**, auch wenn das ein angebrochener Zyklus ist | Einfach zu erklären („Ihre erste Abbuchung ist günstiger“) und es mildert genau die Stelle, an der ein Neukunde heute am ehesten reklamiert: voller Preis für einen halben Zyklus | 2026-12-09 |
| Keine eigene Benachrichtigung zum Ende des Rabatts | Der reguläre Preis war von Anfang an vereinbart, wird beim Buchen genannt und steht als Vormerkung im Profil. Eine eigene Art hätte eine Migration und zweisprachige Texte gekostet, ohne dem Kunden etwas Neues zu sagen | 2026-12-09 |
| Ohne eingetragenen Folgezyklus wird das Bestätigen verweigert | Die Vormerkung braucht ein Datum. Bestätigen ohne Vormerkung wäre ein stiller Dauerrabatt — und still ist hier das Schlimmste. Der Fall ist selten, weil die Zyklen im Voraus eingetragen werden, und er ist mit einem Handgriff behoben | 2026-12-09 |
| Bestandsgutscheine sind „dauerhaft“, und das ist auch die Vorbelegung | So haben sie immer gewirkt; alles andere wäre eine rückwirkende Änderung an Zusagen, die draußen sind | 2026-12-09 |
| Eine Änderung der Art wirkt nur nach vorn | Dieselbe Linie wie bei den Kurskosten in PROJ-110: Eine Änderung legt die Zukunft fest und lässt die Vergangenheit stehen | 2026-12-09 |
| Genau zwei Werte, keine Stufen wie „die ersten drei Zyklen“ | Zwei Werte sind vorhersagbar und ohne neue Tabelle zu haben. Stufen wären eine eigene Spezifikation — wenn sich zeigt, dass sie gebraucht werden | 2026-12-09 |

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

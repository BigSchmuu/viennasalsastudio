# PROJ-105: Ein widerrufenes Mandat bleibt sichtbar — und zieht nicht mehr ein

## Status: Deployed
**Created:** 2026-11-17
**Last Updated:** 2026-12-11 (die Sperre ohne Mandatszeile, ausgeliefert)

## Dependencies
- Requires: PROJ-7 (SEPA-Lastschrift und Mandate) — `sepa_mandates`, `revoked_at`, `generateRunXml`
- Requires: PROJ-103 (Der Lauf nennt die ausgelassenen Abos) — die Liste, neben die diese tritt, und die gemeinsame Regel `auslassGrund`
- Requires: PROJ-70 (Einzug nur nach Unterrichtswochen) — `istFaellig`, die Frage „wäre überhaupt etwas offen"
- Requires: PROJ-84 / PROJ-98 (Barzahlungen) — `add_cash_entry`, die Liste, auf die ein Betrag ohne Mandat gehört
- Berührt: PROJ-96 (Kündigungsfrist) — das Enddatum, das begrenzt, wie lange ein offener Zyklus noch holbar ist
- Berührt: PROJ-87 (Aufschlag auch ohne Beitrag) — dort wurde dasselbe Muster für Aufschläge schon einmal gelöst

## Anlass

Am 2026-11-17, vor einem Einzug, fiel dem Betreiber auf, dass ein Abo „plötzlich nicht mehr
im Lastschriftlauf" stand. Die Kette dahinter, rekonstruiert aus vier Daten:

| Schritt | |
|---|---|
| 1 | Lauf zum **18.11.** angelegt, das Abo war darin |
| 2 | Kunde kündigt → Enddatum aus genau diesem Lauf gerechnet: 18.11. + 28 = **16.12.** |
| 3 | Kunde entfernt im Profil die Bankdaten → Mandat auf widerrufen |
| 4 | Entwurf verworfen und neu angelegt → **das Abo ist in keiner Liste mehr** |

Bezahlt war bis 14.11. (Einzug am 18.10.), das Abo läuft bis 16.12. Offen ist genau ein
Zyklus — und er stand nirgends. Keine Zeile, kein Grund, keine Zahl. Ohne den Zufall, dass
der Betreiber nachgefragt hat, wäre der Beitrag verloren gewesen: Ab einem Fälligkeitstag
am oder nach dem 16.12. greift die Kündigungssperre, und das Abo fällt zu Recht und
dauerhaft aus jedem Lauf.

### Befunde aus dem Code, die den Umfang bestimmen

**1. Das Mandat wird vor dem Grund geprüft.** In
[sepa-collections.ts:103](../src/lib/actions/admin/sepa-collections.ts#L103) filtert
`createCollectionRun` zuerst auf ein gültiges Mandat und erst danach mit `auslassGrund`.
Der Kommentar daneben begründet das so: Ein Barzahler „gehört nicht in einen
Lastschriftlauf und auch nicht unter die ausgelassenen Abos: Dort stünde er bei jedem Lauf
und gäbe nichts zu beurteilen." Für einen echten Barzahler ist das richtig. Für ein
**widerrufenes** Mandat ist es falsch — da gibt es sehr wohl etwas zu beurteilen, und zwar
einmalig. [laufLuecken](<../src/app/admin/lastschriften/[id]/page.tsx#L112>) auf der
Entwurfsseite zieht dieselbe Grenze.

**2. Der Widerruf prüft nichts.** `revokeMandate`
([mandate.ts:114](../src/lib/actions/mandate.ts#L114)) setzt `revoked_at` und fertig —
ohne Blick darauf, ob ein aktives Abo noch einen Zyklus schuldet. Das ist als Vorgang
richtig (ein Mandat darf jederzeit widerrufen werden), nur folgenlos protokolliert.

**3. Und der schwerere Fund: Der Einzug prüft es auch nicht.** Eine Position trägt IBAN und
Mandatsreferenz **vom Anlegen des Laufs**. `generateRunXml`
([sepa-collections.ts:355](../src/lib/actions/admin/sepa-collections.ts#L355)) liest die
Mandate danach nur noch, um `consented_at` für das Unterschriftsdatum zu holen —
`revoked_at` kommt in der Abfrage nicht vor. Auch `release_collection_run` prüft es nicht.
**Wird ein Mandat zwischen Anlegen und Herunterladen widerrufen, enthält die Bankdatei
trotzdem eine Lastschrift dagegen.** Im Fall oben hat genau das nur deshalb nicht
stattgefunden, weil der Betreiber den Entwurf verworfen hat. Ein Einzug nach Widerruf ist
eine nicht autorisierte Lastschrift: Der Kunde kann sie 13 Monate lang zurückholen, und
recht hat er dabei.

## Die Regel in zwei Absätzen

**Sichtbar bleiben (Verlust verhindern).** Ein Abo kommt in eine neue, dritte Liste im
Entwurf — „Mandat widerrufen, Beitrag offen" —, wenn alle vier zutreffen:

1. Status `active`.
2. Kein gültiges Mandat (keine Zeile mit `revoked_at IS NULL`).
3. **Aber mindestens eine widerrufene Zeile** in `sepa_mandates`. Das ist die Trennlinie
   zum echten Barzahler: Der hat nie ein Mandat erteilt und soll die Liste nicht füllen.
4. `auslassGrund` liefert `null` oder `kein_preis` — das Abo wäre mit Mandat in diesen Lauf
   gekommen, der Beitrag ist also offen.

**Nicht einziehen (unerlaubten Einzug verhindern).** Ist zu einer Position im Lauf das
Mandat widerrufen, wird die Datei **nicht** erzeugt. Die Meldung nennt die betroffenen
Zeilen, die Positionen sind im Entwurf als solche gekennzeichnet, und der Betreiber
entfernt sie. Stillschweigend aus der Datei zu lassen wäre falsch: Die Freigabe erzeugt
Rechnungen aus den Positionen, und es entstünde eine Rechnung über Geld, das nie geflossen
ist.

## User Stories

1. **Als Betreiber** will ich beim Anlegen eines Laufs sehen, welche Abos ihren Beitrag
   schulden, aber kein Mandat mehr haben, damit ein Widerruf mich nicht einen Zyklus kostet.
2. **Als Betreiber** will ich in dieser Zeile den letzten Einzug und — bei angekündigter
   Kündigung — das Enddatum sehen, damit ich erkenne, wie viel offen ist und wie lange ich
   dafür noch Zeit habe.
3. **Als Betreiber** will ich den Betrag aus dieser Zeile heraus auf die Barzahlungsliste
   setzen können, weil ich ihn per Lastschrift nicht mehr holen darf.
4. **Als Betreiber** will ich, dass echte Barzahler in dieser Liste nicht auftauchen, damit
   sie mir nicht bei jedem Lauf Arbeit vortäuscht.
5. **Als Betreiber** will ich keine Datei erzeugen können, in der eine Lastschrift gegen ein
   widerrufenes Mandat steht — auch dann nicht, wenn ich es übersehe.
6. **Als Kunde**, der seine Bankdaten entfernt hat, will ich nicht gegen meinen Widerruf
   abgebucht werden.

## Out of Scope

- **Kein Einzug ohne Mandat, auch nicht einmalig.** `fuegeLaufPositionHinzu` lehnt das heute
  ab und soll es weiter ablehnen. Die bestehende Meldung bleibt.
- **Keine Bankdaten durch die Verwaltung.** Ein Mandat erteilt nur der Kontoinhaber selbst
  ([mandate.ts](../src/lib/actions/mandate.ts), `auth.uid()`). Daran wird nicht gerührt.
- **Kein Hinweis für den Kunden beim Entfernen der Bankdaten.** Bewusst zurückgestellt
  (Entscheidung 2026-11-17): Er müsste zweisprachig und juristisch sauber sein, verhindert
  den Fall nur manchmal, und die Liste trifft den Betreiber ohnehin im richtigen Moment.
- **Keine Benachrichtigung beim Widerruf.** Bräuchte eine neue Benachrichtigungsart samt
  Migration (`notification_queue.event_type` hat eine CHECK-Liste); dafür ist der Nutzen zu
  klein, solange die Liste existiert.
- **Keine Warnung beim Verwerfen** eines Entwurfs, aus dem ein Kündigungsdatum gerechnet
  wurde → war **PROJ-106**, ist mit PROJ-107 **entfallen** (2026-11-19): Das Kündigungsdatum
  wird nicht mehr aus einem Lauf gerechnet, sondern aus dem eingetragenen Zyklus gelesen.
  Begründung in [PROJ-107](PROJ-107-gemeinsame-zyklen.md).
- **Der Fall „es entsteht gar kein Lauf"** bleibt wie in PROJ-103: dort gibt es keine Seite,
  nur die zusammenfassende Zeile.
- **Keine Mahnung und keine Rechnung ohne Einzug.** Offene Posten bleiben, was sie sind:
  zurückgebuchte Rechnungen.
- **Kein Rückdatieren des Kündigungsdatums.** Dem Kunden wurde ein Datum genannt; das bleibt
  stehen.

## Acceptance Criteria

**Format:** Angenommen [Vorbedingung] / Wenn [Aktion] / Dann [Ergebnis]

### Die Liste

- [x] Angenommen ein aktives Abo hätte an diesem Fälligkeitstag einen Beitrag offen und sein Mandat wurde widerrufen, wenn der Betreiber den Entwurf öffnet, dann steht es unter „Mandat widerrufen, Beitrag offen" mit Kundenname, Bezeichnung und Betrag
- [x] Angenommen dieses Abo wurde früher schon eingezogen, wenn die Zeile erscheint, dann nennt sie das Datum des letzten Einzugs
- [x] Angenommen dieses Abo ist zusätzlich gekündigt und das Enddatum liegt in der Zukunft, wenn die Zeile erscheint, dann nennt sie das Enddatum und dass ab diesem Tag kein Einzug mehr möglich ist — belegt im Browser am 2026-11-20 (Die Zeile nennt das Enddatum einer Kündigung); der Satz selbst war schon durch `ohne-mandat.test.ts` gedeckt — dass er **ankommt**, stand nirgends
- [x] Angenommen der Kunde hat nie ein SEPA-Mandat erteilt, wenn der Entwurf geöffnet wird, dann steht sein Abo in keiner der drei Listen
- [x] Angenommen das alte Mandat wurde durch ein neues ersetzt, wenn der Entwurf geöffnet wird, dann steht das Abo nicht in dieser Liste, sondern wird normal eingezogen — belegt am 2026-11-20 (Ein neues Mandat holt das Abo zurück in den Lauf): neues Mandat erteilt, neuer Lauf, Abo nicht mehr unter den Widerrufen und die Position trägt die **neue** Mandatsreferenz
- [x] Angenommen ein Abo mit widerrufenem Mandat wurde im selben Zyklus schon eingezogen, wenn der Entwurf geöffnet wird, dann steht es nicht in dieser Liste
- [x] Angenommen ein Abo mit widerrufenem Mandat ist zum Fälligkeitstag gekündigt oder pausiert, wenn der Entwurf geöffnet wird, dann steht es nicht in dieser Liste
- [x] Angenommen ein Abo mit widerrufenem Mandat hat keinen Preis hinterlegt, wenn der Entwurf geöffnet wird, dann steht es mit „—" als Betrag in dieser Liste und der fehlende Preis wird benannt — am 2026-11-20 nachgeholt. Der Browsertest hat jetzt den fünften Kunden, den es dafür braucht
- [x] Angenommen es gibt kein solches Abo, wenn der Entwurf geöffnet wird, dann erscheint die Liste nicht
- [x] Angenommen die Mandate lassen sich nicht lesen, wenn der Entwurf geöffnet wird, dann erscheint ein Fehler und nicht eine leere Liste

### Der Weg zur Barzahlung

- [x] Angenommen eine Zeile dieser Liste ist zu sehen, wenn der Betreiber „Auf die Barzahlungsliste" wählt und den vorgeschlagenen Betrag bestätigt, dann entsteht ein Eintrag in der Barzahlungsliste für dieses Abo
- [x] Angenommen der Betrag ist vorbelegt, wenn der Betreiber ihn ändert, dann gilt der geänderte Betrag
- [x] Angenommen für dieses Abo steht schon ein Eintrag auf der Barzahlungsliste, wenn der Entwurf geöffnet wird, dann sagt die Zeile das und bietet es nicht erneut an
- [x] Angenommen der Betreiber versucht ein Abo ohne gültiges Mandat über „Trotzdem aufnehmen" in den Lauf zu holen, wenn er bestätigt, dann lehnt die App es mit der bestehenden Meldung ab — belegt am 2026-11-20. Geprüft auf dem **einzigen** Weg, auf dem das im Betrieb vorkommt: Die Seite ist geladen, dann wird das Mandat widerrufen, dann klickt der Betreiber

### Die Sperre beim Einzug

- [x] Angenommen zu einer Position im Entwurf ist das Mandat widerrufen, wenn der Betreiber die SEPA-Datei herunterladen will, dann entsteht keine Datei und die Meldung nennt die betroffenen Kunden
- [x] Angenommen zu einer Position im Entwurf ist das Mandat widerrufen, wenn der Betreiber den Entwurf ansieht, dann ist diese Position erkennbar gekennzeichnet
- [x] Angenommen der Betreiber entfernt diese Position, wenn er die Datei danach erneut anfordert, dann entsteht sie
- [x] Angenommen zu allen Positionen sind die Mandate gültig, wenn der Betreiber die Datei anfordert, dann verhält sich alles wie bisher
- [x] Angenommen zu einer Position ist das Mandat widerrufen, wenn der Betreiber den Upload bestätigen will, dann wird auch das verweigert und der Lauf bleibt Entwurf — beim Bauen ergänzt: Die Bestätigung macht aus Positionen Rechnungen, und eine Rechnung über eine Lastschrift gegen einen Widerruf wäre der schlechtere Zustand von beiden
- [x] Angenommen eine Position ist durch Guthaben auf 0 € gedeckt, wenn ihr Mandat widerrufen ist, dann sperrt das nicht — sie steht in keiner Bankdatei und bucht nichts ab

### Ohne hinterlegtes Mandat (ergänzt am 2026-12-11)

- [x] Angenommen zu einer Position gibt es **gar keine** Zeile in `sepa_mandates`, wenn der Betreiber die Datei anfordert, dann entsteht keine Datei und die Meldung nennt den Kontoinhaber samt dem Grund „die Datei würde ein Unterschriftsdatum nennen, das niemand gegeben hat“
- [x] Angenommen dieselbe Lage, wenn der Betreiber den Upload bestätigen will, dann wird auch das verweigert und der Lauf bleibt Entwurf
- [x] Angenommen dieselbe Lage, wenn der Betreiber den Entwurf ansieht, dann ist die Position gekennzeichnet — und zwar **nicht** als Widerruf, sondern mit dem eigenen Satz
- [x] Angenommen der Betreiber entfernt diese Position, wenn er die Datei danach erneut anfordert, dann entsteht sie
- [x] Angenommen im selben Lauf steht eine Position mit widerrufenem **und** eine ohne hinterlegtes Mandat, wenn der Betreiber die Datei anfordert, dann nennt eine Meldung beide Ursachen — nicht erst die eine und nach dem nächsten Klick die andere

## Nachtrag (2026-11-20): die vier offenen Kriterien belegt

Alle vier waren **gebaut** — keines war ein fehlendes Feature. Was fehlte, war der Beweis, dass
die Regel auch ankommt. Das ist hier kein formaler Mangel: Eine Zeile, die ihren Satz nie
erzeugt, und eine Liste, die ein gelöstes Problem weiter anzeigt, fallen beide nicht auf — sie
sehen aus wie „nichts offen".

| Kriterium | Was der Test zeigt |
|---|---|
| Das Enddatum in der Zeile | Kündigung zum 02.03.2035 gesetzt, Fälligkeit 05.02.2035: Die Zeile nennt „Ab dem 02.03.2035 wird ohnehin nicht mehr eingezogen" und steht weiter in der Liste — der Beitrag für diesen Zeitraum ist offen |
| Neues Mandat statt des widerrufenen | Neues Mandat erteilt, neuer Lauf vier Wochen später: nicht mehr unter den Widerrufen, sondern als Position mit der **neuen** Mandatsreferenz |
| „Trotzdem aufnehmen" ohne Mandat | Seite geladen, dann Mandat widerrufen, dann geklickt: „Für diesen Kunden gibt es kein gültiges SEPA-Mandat mehr", und es entsteht keine Position |
| Abo ohne Preis | Steht mit „—" in der Liste und nennt „Kein Preis am Abo hinterlegt" |

**Der dritte brauchte eine Überlegung, keine Mechanik.** Die drei Listen sieben Abos ohne
gültiges Mandat aus — über die Oberfläche ist „Trotzdem aufnehmen" dafür also gar nicht
erreichbar. Der Riegel in `fuegeLaufPositionHinzu` ist deshalb kein doppelter Zaun, sondern
der einzige an genau einer Stelle: Die Seite war geladen, als das Mandat noch galt. Genau so
prüft der Test es.

**Zwei Kunden mehr im Fixture** (fünf statt drei): einer, dessen Abo später beginnt — nur ein
nachtragbares Abo steht überhaupt im Dialog —, und einer ohne Preis.

**Geprüft:** `tests/PROJ-105-mandat-widerrufen.spec.ts` 11/11 in Chromium **und** in Mobile
Safari (2026-11-20). Beide Fälligkeitstage stehen im Aufräumen; ein stehengelassener Lauf
verdirbt die Sperren der nächsten Suite.

## Nachtrag (2026-12-11): die letzte stille Stelle wird laut

Die offene Frage aus dem Nachtrag vom 2026-11-20 ist entschieden und umgesetzt.
Der Betreiber hat „sperren wie ein Widerruf“ gewählt.

### Was der Fall war

Eine Position trägt ihre Mandatsreferenz als **Abschrift vom Anlegen des
Laufs**, nicht als Verweis. Gibt es zu dieser Referenz keine Zeile mehr, dann
setzte `generateRunXml` statt des Unterschriftsdatums den Fälligkeitstag ein:

```
mandateSignedDate: signedDateByReference.get(item.mandate_reference) ?? run.due_date
```

Die Bankdatei behauptete damit ein Datum, an dem niemand etwas unterschrieben
hat. Welche Zustimmung eine Lastschrift trägt, ist genau die Frage, auf die es
bei einer Rückholung ankommt. Die Zeile steht seit dem 2026-08-14 so da (`101445c`, PROJ-7) — vier Monate.

### Die Herkunft der vier Fälle — zweimal gemessen, zweimal anders

Dieser Abschnitt hat am 2026-12-11 zwei Fassungen gehabt. Die erste steht unten
berichtigt, weil sie auf einem Fehlschluss beruhte; der Weg dorthin gehört
hierher, damit ihn niemand ein zweites Mal geht.

**Erste Messung.** In der Testdatenbank haben **4 von 25** Positionen eine
Mandatsreferenz, zu der es keine Zeile gibt: zwei im Entwurf zum 01.10.2026, zwei
im freigegebenen Lauf zum 15.01.2028. Alle vier tragen die Form, die
`generateMandateReference()` erzeugt — `VSS-…`, 21 und 23 Zeichen —, und
**keine** die Form der Testfixtures (`E2E…`). Daraus war geschlossen: Die
Annahme vom 2026-11-20, der Fall stamme aus Testaufräumungen, trägt nicht.

**Dieser Schluss war falsch.** Die Form der Referenz sagt nichts über die
Herkunft, denn die Fixtures schreiben sie nicht von Hand: `PROJ-7` legt seine
Mandate **über die Oberfläche** an, und dort läuft `generateMandateReference()`.
Ein Fixture-Mandat sieht deshalb aus wie ein echtes.

**Zweite Messung, über den Kunden statt über die Form.** Alle vier Positionen
gehören Kunden der PROJ-7-Fixtures. Damit ist die Kette vollständig:

1. `tests/PROJ-7-sepa-lastschrift-mandate.spec.ts` legt im `beforeAll` die
   Mandate seiner beiden Fixture-Kunden **weg** — `delete` auf `sepa_mandates`
   mit dem Dienstschlüssel, damit die Datei mit einem leeren Formular beginnt.
2. Ältere Läufe halten aber Positionen dieser Kunden: der Entwurf zum 01.10.2026
   (aus PROJ-59) und der Lauf zum 15.01.2028 (aus PROJ-10). Ihre
   Mandatsreferenz ist eine **Momentaufnahme** vom Anlegen des Laufs, kein
   Fremdschlüssel.
3. Nach dem Löschen zeigt die Momentaufnahme ins Leere.

**Die Einschätzung vom 2026-11-20 war also richtig:** Diese vier Fälle stammen
aus einer Testaufräumung, und kein Weg der Anwendung erzeugt sie.

### Warum die Sperre trotzdem bleibt

Die Begründung ist nach der zweiten Messung eine andere — und sie hält.

**Nichts hält den Zustand fern.** Es gibt keinen Fremdschlüssel von
`sepa_collection_items.mandate_reference` auf `sepa_mandates.mandate_reference`,
und es kann keinen geben: Die Referenz ist absichtlich eine Momentaufnahme. Die
Zusicherung „zu jeder Position gibt es eine Mandatszeile" ruht also allein
darauf, dass niemand je eine Mandatszeile löscht. Durchgesetzt wird sie von
keiner Stelle.

**Dass der naheliegende Weg heute versperrt ist, ist ein Zufall zweier
Spaltendefinitionen.** `sepa_mandates.customer_id` hängt mit
`on delete cascade` an `profiles` — ein gelöschtes Profil nimmt seine Mandate
mit. `sepa_collection_items.customer_id` zeigt ohne `on delete`-Zusatz auf
`profiles`, verweigert das Löschen also. Nur deshalb kann eine Löschung des
Kunden — der Fall, der bei einem Auskunfts- oder Löschbegehren zuerst kommt —
keine Position verwaisen lassen. Wer eines Tages `on delete cascade` an die
Positionen schreibt oder historische Mandate ausräumt, hätte den Zustand da, und
niemand würde es merken.

**Und das Verhalten davor war still und falsch.** Die Datei setzte an die
Stelle des Unterschriftsdatums den Fälligkeitstag
(`signedDateByReference.get(...) ?? run.due_date`) — ein Datum, an dem niemand
etwas unterschrieben hat. Welche Zustimmung eine Lastschrift trägt, ist genau
die Frage, auf die es bei einer Rückholung ankommt. Für eine Bankdatei ist
„diesen Zustand erzeugt heute kein Weg" der falsche Maßstab, solange ihn nichts
verhindert und sein Eintreten nichts meldet.

Der Preis ist gering: fünf Zeilen Mengendifferenz auf Daten, die ohnehin gelesen
werden, und ein Pfad, der nur verweigern kann.

### Was gebaut wurde

| Teil | Wo |
|---|---|
| `ohneMandatszeileInhaber` und `ohneMandatszeileMeldung` — eigene Ursache, eigener Satz | `src/lib/sepa/mandat-sperre.ts` |
| `sperrgrund` — beide Sperren in einer Antwort | ebenda |
| Beide Aufrufer rufen nur noch `sperrgrund` | `src/lib/actions/admin/sepa-collections.ts` (Datei erzeugen und Upload bestätigen) |
| Kennzeichnung an der Zeile, `data-testid="mandat-fehlt"` | `src/components/admin/sepa/collection-run-detail.tsx` |
| Die zweite Ursache wird beim Laden des Entwurfs mitgerechnet | `src/app/admin/lastschriften/[id]/page.tsx` |
| 12 Einheitentests dazu (19 statt 7 in der Datei) | `src/lib/sepa/mandat-sperre.test.ts` |
| 4 Browserprüfungen dazu (15 statt 11 je Browser-Projekt) | `tests/PROJ-105-mandat-widerrufen.spec.ts` |

**Zwei Dinge sind ausdrücklich so gewollt:**

- **Eigener Satz, nicht der des Widerrufs.** Die Folge ist dieselbe, die Ursache
  nicht. Wer „widerrufen“ gemeldet bekommt, sucht beim Kunden nach einer
  Erklärung, die es nicht gibt. Ein Einheitentest hält fest, dass im neuen Satz
  das Wort „widerrufen“ **nicht** vorkommt.
- **Eine Meldung für beide Ursachen.** Zwei getrennte Prüfungen hätten bedeutet:
  erst die eine Hälfte beheben, wieder drücken, dann die andere sehen. Ein
  Einheitentest hält zugleich fest, dass die Meldung bei einem reinen Widerruf
  **Wort für Wort** wie seit dem 2026-11-17 lautet — sonst hätte das
  Zusammenlegen still einen Text geändert, der in Produktion steht.

### Der Preis, offen benannt

Enthält ein Lauf so eine Position, kommt der Betreiber nicht weiter, bis er sie
entfernt und neu einträgt. Das ist beabsichtigt.

**Auch ein freigegebener Lauf ist betroffen** — nachgesehen am 2026-12-11:
`collection-run-detail.tsx` zeigt dort weiterhin „SEPA-XML herunterladen", und
der Knopf ruft denselben `generateRunXml`. Ein zweiter Abruf derselben Datei
würde also verweigert. In Produktion trifft das niemanden, solange der Zustand
dort nicht vorkommt (siehe die Herkunft oben); in der Testdatenbank betrifft es
die vier bekannten Positionen in zwei Läufen — den Entwurf zum 01.10.2026 und
den freigegebenen Lauf zum 15.01.2028 —, und **keine** Prüfung holt für diese
beiden eine Datei. Durchgesehen wurden alle Suiten, die eine Datei holen
oder einen Upload bestätigen — PROJ-10, PROJ-44, PROJ-47, PROJ-103, PROJ-104,
PROJ-105 —, und keine von ihnen tut das für einen dieser beiden Läufe.
PROJ-10 **legt** den Lauf zum 15.01.2028 an, wenn er fehlt, prüft danach aber
nur, dass der Knopf da ist, und überspringt den Aufbau, wenn der Lauf schon
existiert.

Die vier Positionen bleiben bewusst stehen: Sie zu löschen wäre nicht
umkehrbar, und sie stören nichts.

## Umsetzung (2026-11-17)

Beide Teile sind gebaut: zuerst die Sperre (sie verhindert einen unerlaubten Einzug), danach
die Liste (sie verhindert einen Verlust).

### Die dritte Liste

| Teil | Wo |
|---|---|
| Wer in die Liste gehört, und der Satz dazu | `src/lib/sepa/ohne-mandat.ts` |
| Beschaffung und Darstellung | `src/app/admin/lastschriften/[id]/page.tsx`, `src/components/admin/sepa/ohne-mandat-abos.tsx` |
| Weg zur Barzahlungsliste | bestehende Aktion `legeEintragAn` (PROJ-84), keine zweite |
| Tests | `ohne-mandat.test.ts` (11), zwei weitere in `tests/PROJ-105-mandat-widerrufen.spec.ts` |

Die Liste steht **über** den ausgelassenen Abos: Dort entgeht Geld, hier wird nur eine Regel
erklärt. Die Frist in der Zeile ist bewusst neutral formuliert („Ab dem … wird ohnehin nicht
mehr eingezogen") — bei einer Kündigung endet das Abo, bei einer Pause nicht, und ein Satz,
der nur für einen der beiden Fälle stimmt, wäre eine Falschaussage über Geld.

Geprüft wird die Trennlinie in beide Richtungen: Das Abo mit widerrufenem Mandat steht in der
Liste, der echte Barzahler kommt auf der Seite überhaupt nicht vor.

### Die Sperre beim Einzug

| Teil | Wo |
|---|---|
| Die Regel, rein und ohne Datenbank prüfbar | `src/lib/sepa/mandat-sperre.ts` |
| Sperre beim Erzeugen der Datei | `generateRunXml` in `src/lib/actions/admin/sepa-collections.ts` |
| Sperre beim Bestätigen des Uploads | `bestaetigeBankupload`, über `mandatsSperre` |
| Kennzeichnung an der Zeile | `src/app/admin/lastschriften/[id]/page.tsx`, `collection-run-detail.tsx` |
| Tests | `mandat-sperre.test.ts` (7), `tests/PROJ-105-mandat-widerrufen.spec.ts` (5) |

Die Meldung nennt den **richtigen** Weg zurück: Position entfernen und neu eintragen. Dann
greift ein inzwischen neu erteiltes Mandat, oder das Eintragen lehnt ab und der Betrag gehört
auf die Barzahlungsliste. Ohne diesen Satz würde der Betreiber den ganzen Entwurf verwerfen —
und damit Kündigungsdaten verwaisen lassen (der erste Fund desselben Tages).

Der Browsertest geht die Reihenfolge des Betriebs: Lauf anlegen, Datei holen (muss gehen),
Mandat widerrufen, Datei holen (darf nicht gehen), Position entfernen, Datei holen (muss
wieder gehen).

## Edge Cases

1. **Mehrere Abos desselben Kunden** — jedes bekommt seine eigene Zeile. Der Widerruf gilt
   für den Kunden, offen ist aber je Abo etwas anderes.
2. **Widerruf mitten im Lauf** — zwischen Anlegen und Herunterladen. Das ist der Fall, der
   die Sperre beim Einzug nötig macht; das Zeitfenster sind in der Praxis Tage.
3. **Abo ohne Preis und ohne Mandat** — fiele sonst durch alle drei Listen. Deshalb steht es
   in dieser, mit „—" und dem Datenfehler-Hinweis (siehe Acceptance Criteria).
4. **Kunde hinterlegt die Bankdaten erneut** — dann verschwindet die Zeile von selbst, und
   der Beitrag lässt sich mit „Trotzdem aufnehmen" ganz normal einziehen, solange der
   Fälligkeitstag vor dem Enddatum liegt.
5. **Beitrag steht schon auf der Barzahlungsliste** — die Zeile bleibt sichtbar, sagt es
   aber, damit nicht zweimal kassiert wird.
6. **Das Enddatum ist schon erreicht** — dann ist nichts mehr offen, und das Abo erscheint
   nicht. Der verlorene Zyklus wäre dann schon verloren; genau das soll die Liste vorher
   verhindern.
7. **Ein Ticket statt eines Abos** — Tickets ohne Mandat bleiben außen vor. Sie sind
   Einzelfälle und hängen nicht an einem Zyklus, der sonst für immer durchfällt.

## Technical Requirements

- Die Entwurfsseite lädt heute schon Mandate, Abos, Profile und frühere Einzüge in einem
  `Promise.all`. Die neue Liste soll aus demselben Durchgang kommen — keine zweite Abfrage
  und keine zweite Regel.
- Die Trennung „hatte ein Mandat" / „hatte nie eines" braucht die widerrufenen Zeilen aus
  `sepa_mandates`. Nur `customer_id` und `revoked_at`, keine IBAN.
- Security: Verwaltung, wie die übrige Lastschriftseite. `add_cash_entry` prüft die
  Berechtigung selbst (`darf_barzahlung_fuehren`).

## Open Questions

- [x] Soll die Sperre beim Einzug zuerst und getrennt kommen? → **Ja, am 2026-11-17 so
      ausgeliefert.** Sie ist der gravierendere Fund und der kleinere Eingriff; die dritte
      Liste folgt.
- [x] Eine Position, deren Mandatsreferenz **gar keine** Zeile in `sepa_mandates` hat, lief
      weiter durch: Das Unterschriftsdatum wurde dann durch den Fälligkeitstag ersetzt
      (`signedDateByReference.get(...) ?? run.due_date`). → **Entschieden am 2026-12-11:
      härten.** Eine solche Position sperrt jetzt wie ein Widerruf — mit eigener Meldung und
      eigener Kennzeichnung im Entwurf. Begründung und Messung stehen im Abschnitt
      „Nachtrag (2026-12-11)“ weiter unten; kurz: Die vier gefundenen Fälle stammen
      tatsächlich aus einer Testaufräumung (PROJ-7 löscht die Mandate seiner Fixtures),
      aber die Zusicherung „zu jeder Position gibt es eine Mandatszeile“ wird von keinem
      Fremdschlüssel durchgesetzt — und das alte Verhalten schrieb still ein
      Unterschriftsdatum in die Bankdatei, das niemand gegeben hat.
- [x] Soll eine Position mit widerrufenem Mandat beim Verwerfen/Entfernen zusätzlich
      automatisch auf der Barzahlungsliste landen? → **Nein** (Betreiber, 2026-11-20: ein
      Klick mehr ist kein Problem). Bei Geld entscheidet der Betreiber selbst; ein
      automatischer Eintrag wäre eine Geldforderung, die niemand geprüft hat.

## Decision Log

### Product Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Dritte Liste im Lauf-Entwurf, nicht Hinweis beim Kunden und nicht Benachrichtigung | Trifft den Betreiber genau dort, wo er ohnehin hinsieht, bevor Geld bewegt wird; kein Text in zwei Sprachen und keine Migration nötig | 2026-11-17 |
| Trennlinie „hatte einmal ein Mandat" statt „hat kein Mandat" | Ohne sie stünden alle echten Barzahler bei jedem Lauf in der Liste — genau der Grund, aus dem sie in PROJ-103 bewusst ausgeschlossen wurden | 2026-11-17 |
| Abos ohne Preis gehören mit „—" in diese Liste | Sonst entsteht ein neuer blinder Fleck: ohne Mandat und ohne Preis stünde ein Abo in gar keiner Liste | 2026-11-17 |
| Kein Einzug gegen ein widerrufenes Mandat, Datei verweigert statt Position stillschweigend ausgelassen | Die Freigabe macht aus Positionen Rechnungen; eine ausgelassene Position wäre eine Rechnung über nie geflossenes Geld. Und ein Einzug nach Widerruf ist nicht autorisiert | 2026-11-17 |
| Betrag auf die Barzahlungsliste nur auf Bestätigung, vorbelegt mit dem Abopreis | Bei Geld entscheidet der Betreiber selbst; ein vorbelegtes Feld ist ein Rat, der stimmen muss | 2026-11-17 |
| Das Kündigungsdatum wird nicht rückdatiert | Dem Kunden wurde ein Datum genannt. Es nachträglich zu verschieben wäre ein Wortbruch, auch wenn die Abbuchung dazu fehlt | 2026-11-17 |
| Kein automatischer Eintrag auf der Barzahlungsliste beim Entfernen einer Position | Betreiber am 2026-11-20: ein Klick mehr ist kein Problem. Ein automatischer Eintrag wäre eine Geldforderung, die niemand geprüft hat — und die Zeile bietet den Weg ohnehin an | 2026-11-20 |

### Technical Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Die Sperre steht als reine Funktion in `src/lib/sepa/mandat-sperre.ts`, nicht in den Aufrufern | Zwei Aufrufer stellen dieselbe Frage (Datei erzeugen, Upload bestätigen). Eine Regel an zwei Stellen läuft auseinander, und zwar still | 2026-11-17 |
| Eine Position ohne Mandatszeile sperrt wie ein Widerruf — aber mit eigenem Satz | Dieselbe Folge, andere Ursache. Wer „widerrufen“ liest, sucht beim Kunden nach einer Erklärung, die es nicht gibt, und findet nichts | 2026-12-11 |
| Beide Ursachen in **einer** Antwort (`sperrgrund`) | Sonst drückt der Betreiber zweimal auf denselben Knopf, um die zweite Hälfte des Problems zu erfahren. Die Mengen überschneiden sich nicht: Wer widerrufen hat, hat eine Zeile | 2026-12-11 |
| Der Rückfall `?? run.due_date` bleibt stehen, obwohl er unerreichbar ist | Als Gurt, damit dort auch dann ein Datum steht, wenn jemand die Sperre künftig umbaut. Der Kommentar sagt ausdrücklich, dass er kein Verhalten mehr ist, auf das sich etwas verlassen darf | 2026-12-11 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)
_To be added by /architecture_

## QA Test Results (2026-12-11)

Geprüft wurde der Nachtrag vom 2026-12-11 — die Sperre für Positionen **ohne**
hinterlegte Mandatszeile. Die 20 Kriterien vom 2026-11-20 sind unberührt; sie
sind in diesem Lauf mitgelaufen und wieder grün.

### Abnahmekriterien

25 von 25 erfüllt (20 belegt am 2026-11-20, 5 neu am 2026-12-11). Kein
Kriterium offen, keines zurückgestellt.

### Unit- und Komponententests (Vitest)

| Lauf | Ergebnis |
|------|----------|
| `src/lib/sepa/mandat-sperre.test.ts` | 19 von 19 — vorher 7. Die 12 neuen prüfen `ohneMandatszeileInhaber`, `ohneMandatszeileMeldung` und `sperrgrund` |
| `src/lib/sepa` (13 Dateien) | 212 von 212 |
| `src` (107 Dateien) | 1465 von 1465 |
| `tests/PROJ-59-ticket-storno-db.test.ts` | 11 von 11 — die Suite, deren Läufe zwei der vier waisen Positionen halten |

Die drei Fälle, auf die es ankommt, stehen einzeln in den Unit-Tests: nur ein
Widerruf (Meldung **Wort für Wort** wie vorher), nur eine fehlende Zeile, und
beides im selben Lauf (eine Antwort, beide Ursachen).

### Browsertests (Playwright)

`tests/PROJ-105-mandat-widerrufen.spec.ts` hat jetzt 15 Tests je Browser-Projekt
(vorher 11). Die vier neuen gehen den Weg des Betriebs: Entwurf mit einer waisen
und einer gültigen Position, Kennzeichnung ansehen, Datei anfordern (verweigert),
Upload bestätigen (verweigert, Lauf bleibt Entwurf), Position entfernen, Datei
anfordern (entsteht).

| Lauf | Ergebnis |
|------|----------|
| 7 Lastschrift-Suiten auf Chromium (PROJ-105, 7, 47, 104, 103, 36, 59) | 69 von 69, 28,8 min |
| dieselben 7 auf Mobile Safari | 66 von 69 — 3 rot, alle drei in PROJ-7, alle drei aus **einer** Ursache (siehe Befund unten) |
| die drei roten Tests einzeln auf Mobile Safari | 3 von 3, 1,5 min |
| PROJ-105 und PROJ-7 hintereinander auf Mobile Safari | 30 von 30, 11,3 min — die Suiten stören sich nicht |
| PROJ-7 nach der Härtung, beide Projekte | 30 von 30, 8,0 min |
| PROJ-10 und PROJ-44 auf Chromium | 26 von 26, 6,7 min — die beiden Suiten, die einen Bankupload bestätigen und in den sieben oben nicht dabei waren |

`npm run build`, `npx tsc --noEmit` und `npm run lint` laufen durch.

### Sicherheitsprüfung (Red Team)

- Die Änderung kann nur **verweigern**. Es gibt keinen Pfad, auf dem sie eine
  Datei erzeugt, die vorher nicht entstanden wäre — `sperrgrund` liefert
  entweder einen Text (Abbruch) oder `null` (Verhalten wie bisher).
- Keine neue Abfrage und keine neue Lesefläche: Beide Aufrufer lasen die
  Mandate zu den Referenzen des Laufs schon vorher. Neu ist allein eine
  Mengendifferenz auf Daten, die ohnehin im Speicher lagen.
- Die Meldung nennt Kontoinhaber. Das tat die Widerrufs-Meldung auch schon, und
  beide Stellen stehen hinter `requireAdmin`; die Entwurfsseite ist nicht
  öffentlich.
- Kein Umgehungsweg über „Trotzdem aufnehmen“: Das Eintragen prüft ein
  gültiges Mandat, eine waise Referenz entsteht dort also nicht.
- Keine neue Umgebungsvariable, kein Geheimnis, keine Migration.

### Befund: drei rote Tests in PROJ-7 auf Mobile Safari — kein Produktfehler

**Schwere:** Low, und zwar am Test, nicht am Produkt.

Im Siebener-Lauf auf Mobile Safari fielen drei Tests von
`tests/PROJ-7-sepa-lastschrift-mandate.spec.ts` um. Belegt, dass es nicht die
Änderung war:

1. Alle drei laufen einzeln auf Mobile Safari gegen denselben Code grün (3/3).
2. PROJ-105 und PROJ-7 hintereinander auf Mobile Safari: 30/30 — die neuen
   Tests hinterlassen PROJ-7 keinen Zustand.
3. Auf Chromium war dieselbe Datei im selben Lauf grün.
4. Die Testdatenbank stand danach auf dem Ausgangsstand: 4 Läufe,
   `billing_cycles` leer, keine liegengebliebenen E2E7-Mandate.

**Ursache, aus der Momentaufnahme gelesen:** Der erste der drei Tests klickt
„Lauf erstellen“, und danach steht die Seite unverändert da — keine
Fehlermeldung im Formular, kein Doppelt-Dialog, der Knopf ruhig und frei, und in
der Datenbank kein Lauf. Der Klick hat keinen Handler gefunden. Die beiden Tests
danach suchen den Lauf, den es deshalb nicht gibt.

**Härtung (2026-12-11):** Der Knopf ist `disabled={loading || !dueDate}` — frei
wird er genau dann, wenn React den Wert des Datumsfeldes im Zustand hat. Damit
ist „frei“ der Beleg, dass die Hydration durch ist. Die drei Stellen warten
jetzt darauf (`toBeEnabled`) statt auf 400 ms. Das ist Regel 5 aus
`docs/troubleshooting-tests.md`, „Nur im Vollauf rot, einzeln grün“: auf Sicht
warten, nicht auf Zeit.

### Produktionsreife

**READY.** Keine Critical- oder High-Befunde. Der einzige Befund liegt an einem
Test einer fremden Suite und ist behoben.

## Deployment (2026-12-11)

| | |
|---|---|
| Produktions-URL | https://app.viennasalsastudio.at |
| Commits | `92ff53b` (Sperre), `51605c2` (Härtung des PROJ-7-Tests) |
| Gepusht | `1384887..51605c2` auf `main` — der Push **ist** die Auslieferung (Vercel-Git-Anbindung) |
| Vercel-Deployment | `dpl_2t7XmSk9Ee2BQePybcp1BDYfHBUP`, gebaut in 59 s, 16:49 Wiener Zeit |
| Tag | `v1.105.0-PROJ-105` → `51605c2` |
| Migration | **keine** — reiner Anwendungscode |

Als echter Git-Deploy von `main` belegt: `vercel inspect` zeigt neben
`app.viennasalsastudio.at` auch `viennasalsastudio-git-main-vienna-salsa-studio.vercel.app`
auf dieses Deployment. (Ein `vercel --prod` von Hand trägt diesen Alias nicht.)

Prüfungen in Produktion:

| Pfad | Antwort |
|---|---|
| `/` | 200 |
| `/profil` | 307 → `/login?redirect=%2Fprofil` |
| `/de/profil` | 307 → `/profil` |
| `/admin/lastschriften` | 307 → `/login?redirect=/admin` |
| `/admin/zyklen` | 307 → `/login?redirect=/admin` |
| `/admin/buchungen` | 307 → `/login?redirect=/admin` |

Die eigentliche Wirkung lässt sich von aussen nicht prüfen: Sie zeigt sich erst
an einem Entwurf mit so einer Position, und dort nur dem angemeldeten Betreiber.
Belegt ist sie durch die Browserprüfungen gegen die Testdatenbank.

`docs/PRD.md` führt PROJ-105 nicht als eigene Zeile (die Fahrplantabelle nennt
nur „SEPA-Lastschriftmandate & Sammel-Einzug", bereits *Deployed*) — dort ist
also nichts zu ändern.

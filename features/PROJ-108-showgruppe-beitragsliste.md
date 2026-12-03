# PROJ-108: Showgruppe — Namen eintragen, Beitrag abhaken

## Status: Deployed
**Created:** 2026-12-03
**Last Updated:** 2026-12-03

## Dependencies
- Requires: PROJ-107 (Gemeinsame Zahlungszyklen) — die Spalten der Liste **sind** die Zyklen
- Requires: PROJ-58 (Zwei-Faktor-Anmeldung) — der Weg in den Adminbereich führt durch `requireAdmin`

## Problemstellung

Die Showgruppe zahlt ihren Beitrag nicht über die Lastschrift. Wer bezahlt hat,
wusste bisher nur der Betreiber — auf Papier, im Kopf oder in einer Tabelle
daneben. Mit jedem Zyklus wächst die Frage „hat die schon bezahlt?", und die
Antwort liegt außerhalb der App.

Gefragt war ausdrücklich **nicht** ein zweites Abrechnungssystem, sondern das,
was es vorher war: eine Liste mit Namen und Haken. Nur eben dort, wo auch die
Zahlungszyklen stehen, und mit einem Haken, der nicht verloren geht.

## User Stories

- Als Betreiber möchte ich die Tänzer der Showgruppe mit ihrem Namen eintragen,
  damit die Gruppe in der App steht und nicht auf einem Zettel.
- Als Betreiber möchte ich für jeden Zahlungszyklus abhaken, wer bezahlt hat,
  damit ich beim nächsten Training nicht nachfragen muss.
- Als Betreiber möchte ich auf einen Blick sehen, wie viele in diesem Zyklus
  noch fehlen, damit ich weiß, ob ich nachfassen muss.
- Als Betreiber möchte ich jemanden austragen können, der die Gruppe verlässt,
  ohne dass seine bezahlten Beiträge aus der Liste verschwinden.
- Als Betreiber möchte ich auch Tänzer aufnehmen, die kein Kundenkonto in der
  App haben, weil zur Showgruppe auch Externe gehören.

## Umfang

Ein Menüpunkt **Showgruppe** unter „Personen" im Adminbereich. Darauf eine
Tabelle: eine Zeile je Tänzer, eine Spalte je Zahlungszyklus, in jeder Zelle ein
Kästchen. Darunter eine Summenzeile „x von y" für jeden Zyklus, und — falls es
Ausgetretene gibt — eine zweite, abgesetzte Tabelle für sie.

## Out of Scope

- **Beträge.** Die Liste führt keinen Preis und keine Summe in Euro. Gefragt war
  ein Haken; ein Betragsfeld wäre eine zweite Stelle, an der Geld steht, und
  müsste mit dem Beitrag Schritt halten, den die Gruppe tatsächlich zahlt.
- **Rechnungen und Belege.** Kein Beleg, keine Rechnungsnummer, kein
  Buchhaltungs-Export. Der Showgruppen-Beitrag läuft außerhalb der Lastschrift
  und soll nicht in den Nummernkreis aus PROJ-10/PROJ-46 geraten.
- **Mahnungen und Benachrichtigungen.** Niemand wird automatisch erinnert. Wer
  fehlt, steht in der Summenzeile; angesprochen wird er im Training.
- **Verbindung zum Kundenkonto.** Bewusst keine Verknüpfung zu `customers`
  (siehe Decision Log). Damit auch kein Guthaben, keine Verrechnung, kein
  Kundenprofil-Hinweis.
- **Eigene Zyklen.** Die Showgruppe bekommt keinen eigenen Rhythmus. Sie folgt
  den Zahlungszyklen des Studios aus PROJ-107.
- **Lehrerzugang.** Lehrer sehen die Liste nicht (siehe Decision Log).

## Acceptance Criteria

### Tänzer verwalten

- [ ] Angenommen der Betreiber ist im Adminbereich, wenn er „Showgruppe" im Menü unter „Personen" wählt, dann sieht er die Beitragsliste
- [ ] Angenommen die Liste ist leer, wenn der Betreiber sie öffnet, dann steht dort, dass noch niemand eingetragen ist — und nicht eine leere Tabelle
- [ ] Angenommen der Betreiber trägt einen Namen ein, wenn er speichert, dann erscheint der Tänzer in der Liste, ohne dass ein Kundenkonto nötig war
- [ ] Angenommen ein Name steht schon auf der Liste, wenn der Betreiber ihn ein zweites Mal einträgt, dann wird das abgewiesen mit dem Hinweis, den Anfangsbuchstaben des Nachnamens dazuzuschreiben
- [ ] Angenommen ein Tänzer steht auf der Liste, wenn der Betreiber seinen Namen ändert, dann gelten die bereits gesetzten Haken weiter

### Abhaken

- [ ] Angenommen es gibt einen Zahlungszyklus, wenn der Betreiber die Liste öffnet, dann gibt es für diesen Zyklus eine Spalte mit erstem und letztem Tag
- [ ] Angenommen heute liegt in einem Zyklus, wenn der Betreiber die Liste öffnet, dann ist genau diese Spalte als „laufend" gekennzeichnet
- [ ] Angenommen ein Tänzer hat bezahlt, wenn der Betreiber das Kästchen in der Spalte des Zyklus setzt, dann ist der Haken nach dem Neuladen der Seite noch da
- [ ] Angenommen ein Haken war ein Versehen, wenn der Betreiber ihn wieder entfernt, dann ist der Zyklus für diesen Tänzer wieder offen
- [ ] Angenommen in einem Zyklus haben drei von sieben bezahlt, wenn der Betreiber die Liste ansieht, dann steht unter der Spalte „3 von 7"
- [ ] Angenommen es gibt noch keinen Zahlungszyklus, wenn der Betreiber die Liste öffnet, dann sagt ein Hinweis, dass die Spalten aus den Zahlungszyklen entstehen, und verlinkt dorthin — Namen kann er trotzdem schon eintragen

### Austritt und Löschen

- [ ] Angenommen ein Tänzer verlässt die Gruppe, wenn der Betreiber ihn als ausgetreten einträgt, dann steht er nicht mehr in der laufenden Liste, aber unter „Ausgetreten" mit dem Datum
- [ ] Angenommen ein Ausgetretener hat bezahlte Zyklen, wenn der Betreiber die Liste ansieht, dann sind seine Haken weiterhin sichtbar
- [ ] Angenommen ein Ausgetretener kommt zurück, wenn der Betreiber ihn zurück in die Gruppe nimmt, dann steht er wieder in der laufenden Liste
- [ ] Angenommen ein Tänzer hat noch keinen Zyklus abgehakt, wenn der Betreiber ihn löscht, dann verschwindet die Zeile
- [ ] Angenommen ein Tänzer hat schon abgehakte Zyklen, wenn der Betreiber ihn löschen will, dann wird das abgelehnt mit dem Hinweis, ihn stattdessen als ausgetreten einzutragen

### Rechte

- [ ] Angenommen jemand ist nicht angemeldet, wenn er `/admin/showgruppe` aufruft, dann landet er bei der Anmeldung
- [ ] Angenommen ein Lehrer ist angemeldet, wenn er `/admin/showgruppe` aufruft, dann kommt er nicht hinein
- [ ] Angenommen eine Abfrage auf die Liste scheitert, wenn die Seite lädt, dann erscheint ein Fehlerhinweis — und nicht eine leere Liste, die zum doppelten Eintrag verführt

## Edge Cases

- **Zweimal derselbe Name.** Abgewiesen, Groß- und Kleinschreibung zählen nicht
  („maria" ist „Maria"). Zwei Zeilen mit demselben Namen — eine abgehakt, eine
  nicht — wären genau die Panne, die eine solche Liste wertlos macht.
- **Doppelklick auf ein Kästchen.** Beide Richtungen sind widerspruchsfrei: ein
  zweites Einfügen scheitert am Eindeutigkeitsindex und gilt trotzdem als
  Erfolg, ein Löschen ohne Treffer ebenso. Keine Fehlermeldung, die nichts
  bedeutet.
- **Ein Zyklus wird gelöscht.** Die Haken dieses Zyklus gehen mit
  (`on delete cascade`). Ein Haken ohne Spalte wäre ein Datensatz, den niemand
  je wieder sieht.
- **Mehr als zwölf Zyklen.** Die Liste zeigt die jüngsten zwölf — bei
  vierwöchigen Zyklen rund eineinhalb Jahre. Ältere Haken bleiben in der
  Datenbank, fallen aber aus der Ansicht.
- **Niemand mehr in der laufenden Gruppe.** Die Tabelle sagt das und verweist
  auf „Ausgetreten", statt leer zu wirken.
- **Lesefehler beim Laden.** Eigener Hinweis mit der Bitte, nichts einzutragen,
  solange er steht. Eine leere Liste nach einem Lesefehler ist hier besonders
  gefährlich: Sie sieht aus wie „noch niemand da" und verführt zum zweiten
  Eintrag.

## Technical Requirements

- Zwei Tabellen: `show_group_dancers` (Name, Notiz, Eintritt, Austritt) und
  `show_group_payments` (Tänzer, Zyklus) mit `unique (dancer_id, cycle_id)`.
- RLS auf beiden Tabellen, nur `admin`, in allen vier Richtungen — freigegeben
  am 2026-12-03.
- Der Name ist eindeutig über `lower(btrim(name))`, zusätzlich eine Prüfung
  gegen leere Namen und eine Längengrenze von 80 Zeichen; dieselbe Grenze steht
  im Zod-Schema.
- Alle Datumsangaben in `Europe/Vienna` über `heuteInWien()`.
- Kein neues Paket.

## Open Questions

- [ ] Soll die Liste einen Beitrag in Euro führen, sobald der Betrag einmal
      feststeht? Heute bewusst nicht (siehe Out of Scope) — die Frage kommt
      wieder, wenn der Steuerberater nach den Showgruppen-Einnahmen fragt.
- [ ] Braucht es einen Hinweis im Adminbereich, wenn im laufenden Zyklus noch
      Haken fehlen (so wie der Buchungs-Zähler in der Navigation)? Erst
      sinnvoll, wenn die Liste im Betrieb ist.

## Decision Log

### Product Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Freie Namen statt Kundenkonten | Zur Showgruppe gehören auch Leute ohne Konto in dieser App, und der Beitrag hat mit dem Kursbetrieb nichts zu tun. Eine Verknüpfung auf `customers` hätte genau die ausgeschlossen, um die es geht. | 2026-12-03 |
| Nur ein Haken, kein Betrag | Gefragt war „abhaken". Ein Betragsfeld wäre eine zweite Stelle, an der Geld steht, und müsste mit dem tatsächlichen Beitrag Schritt halten. | 2026-12-03 |
| Die Spalten sind die Zahlungszyklen des Studios | „Bezahlt für diesen Zyklus" heißt damit dasselbe wie überall sonst im System, und die Spalten entstehen von selbst, sobald ein Zyklus angelegt wird. Ein frei getippter Monat hätte eine zweite Zeitrechnung eröffnet. | 2026-12-03 |
| Austritt statt Löschen | Ein Beitragsnachweis ist ein Geldnachweis; den wirft man nicht weg, weil jemand aufhört. Gelöscht wird nur eine Zeile ohne jeden Haken — also ein Tippfehler. | 2026-12-03 |
| Lehrer sehen die Liste nicht | Sie würde zeigen, wer seinen Beitrag schuldet. Das ist eine Auskunft über Geld, nicht über den Unterricht. | 2026-12-03 |
| Die Liste rechnet nichts und mahnt nicht | Sie merkt sich, was der Betreiber abgehakt hat, und behauptet nichts von sich aus. Dieselbe Haltung wie bei den Barzahlungen (PROJ-84): bei Geld entscheidet der Betreiber. | 2026-12-03 |

### Technical Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Ein Haken ist eine Zeile, kein Wahrheitswert | Kein Eintrag heißt „nicht bezahlt". Damit gibt es keinen dritten Zustand, der „weiß nicht" bedeuten könnte, und keine Zeile, die aus Versehen mit `false` stehen bleibt. | 2026-12-03 |
| Eindeutigkeit über `lower(btrim(name))` in der Datenbank | Eine Prüfung nur im Formular wäre wirkungslos, sobald ein Name einmal anders entsteht — aus einem Skript, einem Import, einer Reparatur von Hand. Vorbild: PROJ-107. | 2026-12-03 |
| Die Löschsperre steht in der Serveraktion, nicht in der Datenbank | Sie braucht eine Auskunft („trage ihn als ausgetreten ein") und keinen Abbruch. Ein Fremdschlüssel mit `restrict` hätte nur eine Fehlernummer geliefert. | 2026-12-03 |
| `on delete cascade` auf beide Fremdschlüssel | Ein Haken ohne Tänzer oder ohne Zyklus ist kein Nachweis, sondern Datenmüll. Die Sperre, die den Verlust verhindert, sitzt eine Ebene höher. | 2026-12-03 |
| `useOptimistic` statt eines eigenen Zustands | Der Haken soll sofort reagieren, die Wahrheit aber vom Server kommen. Ein `useState(prop)` wäre die bekannte Falle: nach `revalidatePath` bliebe er auf dem alten Wert stehen. | 2026-12-03 |
| Die jüngsten zwölf Zyklen als Spalten | Eine Liste, die alle Zyklen zeigt, wird mit jedem Jahr breiter, ohne dass jemand nach hinten schaut. Zwölf sind rund eineinhalb Jahre — und `.limit()` gehört ohnehin an jede Listenabfrage. | 2026-12-03 |
| Lesefehler brechen die Seite ab | Eine leere Liste ohne Fehlerprüfung ist eine unbeantwortete Frage — hier eine, die zum doppelten Eintrag verführt. Dieselbe Lehre wie PROJ-79 und PROJ-107. | 2026-12-03 |

---

## Implementierungsnotizen

### Gebaut

| Teil | Datei |
|---|---|
| Tabellen, Regeln, Zugriff | `supabase/migrations/20261203140000_proj108_showgruppe.sql` |
| Serveraktionen | `src/lib/actions/admin/showgruppe.ts` |
| Seite (liest, prüft Lesefehler) | `src/app/admin/showgruppe/page.tsx` |
| Liste, Dialoge, Summenzeile | `src/components/admin/showgruppe/showgruppen-liste.tsx` |
| Menüpunkt unter „Personen" | `src/components/admin/admin-nav.tsx` |
| Eingabeprüfung | `src/lib/validations/admin.ts` |
| Prüfungen | `tests/PROJ-108-showgruppe.spec.ts` |

### Der Fund beim Bauen: ein Haken, der gespeichert aussieht

Die erste Fassung zeigte den Haken sofort (`useOptimistic`) und sagte nicht,
dass noch geschrieben wird. Aufgefallen ist das an einer Prüfung, die nach dem
Klick sofort neu geladen hat: Das Neuladen brach die laufende Schreibanfrage
ab, der Haken war weg — **und weder Browser noch Server meldeten etwas**. Der
Fehlschlag sah wie ein Fehler der Anwendung aus; in Wirklichkeit war die
Prüfung zu schnell.

Das ist aber kein reines Prüfungsproblem. Dasselbe passiert einem Menschen, der
abhakt und im selben Moment den Reiter schließt. Deshalb zwei Änderungen:

1. **Die Seite sagt, dass sie schreibt.** Über der Tabelle steht „Wird
   gespeichert …", solange eine Anfrage läuft — als `role="status"`, also auch
   für Hilfsmittel hörbar. Was gespeichert aussieht, ist dann auch gespeichert.
2. **Die Prüfungen warten auf die Datenbank**, nicht auf die Anzeige
   (`wartenAufHaken`). Die Anzeige kann optimistisch lügen; die Datenbank nicht.

Beim Löschen steckte dieselbe Ursache in einer zweiten Verkleidung: Die
Prüfung suchte die Zeile in der Tabelle, während der Bestätigungsdialog noch
offen war. Radix verbirgt in diesem Zustand den Rest der Seite vor der
Bedienungshilfe — „Zeile nicht gefunden" hieß also nicht „gelöscht", sondern
„verdeckt". Die Prüfung wartet jetzt darauf, dass sich der Dialog schließt, und
zeigt im Fehlerfall die Meldung aus dem Dialog.

### Gemessen

**10 von 10 grün auf Chromium, 10 von 10 auf Mobile Safari.** `npx tsc
--noEmit` ohne Befund, `npm run lint` sauber, `npm run build` erfolgreich mit
der Adresse `/admin/showgruppe`.

Zusätzlich gegen die Testdatenbank geprüft, mit einer **echten Admin-Sitzung
samt zweiter Stufe** (PROJ-58): `current_role()` ergibt `admin`, Eintragen,
Abhaken und Löschen gehen; `anon` sieht nichts; derselbe Name in Großschrift
wird mit `23505` abgewiesen, ein leerer Name mit `23514`. Nach dem Lauf sind
null Zeilen aus der Suite übrig.

Nebenbei gelernt: Eine Probe **ohne** zweite Stufe gibt `current_role() = null`
und läuft in „violates row-level security policy" — das sieht wie ein Fehler
der neuen Regel aus, ist aber PROJ-58 bei der Arbeit.

### Stand der Datenbank

Migration am 2026-12-03 in **Testdatenbank und Produktion** eingespielt
(Supabase-SQL-Editor, durch den Betreiber). Die Testdatenbank habe ich selbst
geprüft; die Produktion ist über MCP nicht erreichbar und soll es nicht sein,
dort hat der Betreiber eine Struktur-Abfrage ausgeführt (nur Systemkatalog,
keine Daten) und das Ergebnis bestätigt:

| Tabelle | RLS | Regeln | Indizes | Prüfungen | Fremdschlüssel |
|---|---|---|---|---|---|
| `show_group_dancers` | an | 4 | 2 | 3 | 1 |
| `show_group_payments` | an | 4 | 3 | 0 | 3 |

Damit steht fest: In der Produktion ist die Zeilenschutz-Regelung aktiv und
vollständig — die Liste ist nicht offen, sobald der Code ausgeliefert wird.

Dass die Migration in der Produktion durchlief, belegt dort zugleich zwei
Voraussetzungen: `public.billing_cycles` (PROJ-107) und `public.profiles`
existieren, sonst wären die Fremdschlüssel abgewiesen worden.

Zwischen Migration und Auslieferung des Codes ist die Produktion
widerspruchsfrei: Die Migration legt nur zwei **neue** Tabellen an und ändert
keine bestehende Tabelle, Funktion oder Regel. Kein ausgelieferter Code liest
oder schreibt sie. Die Tabellen stehen also leer und unbenutzt da, bis die
Seite ausgeliefert wird — ein Admin kann in diesem Fenster nichts falsch
machen, weil es den Menüpunkt in der Produktion noch nicht gibt.

### Ausgeliefert

**Stand:** `b28f7b5` — **Deploy:** `dpl_DiyEKiAiKimLH3X1vBUg1HRVphbQ`,
2026-12-03 21:13 (Wien). Aliasse `app.viennasalsastudio.at`,
`viennasalsastudio.vercel.app` und
`viennasalsastudio-vienna-salsa-studio.vercel.app` zeigen darauf.

Nachgeprüft gegen die Produktion: `/`, `/kurse`, `/login`, `/en`, `/faq`
antworten mit 200; `/admin/showgruppe` und `/admin/zyklen` leiten unangemeldet
mit 307 nach `/login?redirect=/admin`. Die neue Adresse ist also da **und**
verschlossen.

Wie bei PROJ-46 aus einem **frischen Klon des Commits** mit `vercel --prod`
ausgeliefert, nicht aus dem Arbeitsverzeichnis: Die Git-Anbindung bei Vercel
löst weiterhin keinen Deploy aus, und ein CLI-Deploy lädt das Verzeichnis hoch,
nicht den Commit. `.env.local` wurde vor dem Upload aus dem Klon entfernt —
läge sie dabei, könnte Next.js beim Bauen die Vercel-Variablen damit
überschreiben.

Noch am selben Abend wurde die Git-Anbindung wieder geknüpft (siehe PROJ-46,
Nachtrag). Der Push von `99a530c` löste daraufhin einen regulären Git-Deploy
aus: `dpl_G7cjjPA9kUSWCZsTAz2NieMvUMbb`, 23:46, inhaltsgleicher
Anwendungscode. Seitdem läuft die Auslieferung wieder über `git push`.

### Noch nicht geschehen

- Niemand hat die Seite im Betrieb benutzt. Die Testdatenbank hat derzeit
  **keinen einzigen Zahlungszyklus**; die Suite legt sich daher einen an und
  räumt ihn wieder weg. In der Produktion gibt es den Zyklus ab 30.11.2026,
  dort ist die erste Spalte also sofort da.

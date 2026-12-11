# Troubleshooting: Tests & Testumgebung

Sammlung konkreter Probleme, die in diesem Projekt schon einmal Zeit gekostet haben —
mit der Ursache, nicht nur dem Rezept.

## `npx playwright install` hängt (WebKit, 2026-08-23)

**Symptom:** Der Befehl läuft scheinbar endlos. Im Browser-Cache
(`~/Library/Caches/ms-playwright/webkit-<version>/`) liegt nur eine einzige Datei
(`libwebrtc.dylib`, ~16 MB von insgesamt ~286 MB), und sie wächst nicht mehr. Der Prozess
verbraucht praktisch keine CPU. Ein zweiter Versuch scheitert zusätzlich an der Sperre
`~/Library/Caches/ms-playwright/__dirlock`, die der hängende Prozess hält.

**Nicht die Ursache:** das Netz. Ein direkter Abruf vom Playwright-CDN lieferte 9,4 MB/s.

**Tatsächliche Ursache:** Der Download ist bereits **vollständig**. Der Kindprozess
`oopDownloadBrowser` hält ein offenes Handle auf ein fertiges 80-MB-Archiv unter
`/private/var/folders/.../T/playwright-download-*/playwright-download-webkit-*.zip`.
Blockiert ist das **Entpacken**, nicht das Laden. Erkennbar daran, dass der Prozess weder
eine Netzwerkverbindung noch CPU-Last hat:

```bash
lsof -p <PID> -i          # keine Verbindung -> Download ist durch
lsof -p <PID> | grep zip  # zeigt das fertige Archiv
```

**Lösung:** Das bereits geladene Archiv von Hand entpacken.

```bash
# 1. Archiv sichern, BEVOR der Prozess beendet wird (er räumt Temp beim Beenden auf)
cp /private/var/folders/*/T/playwright-download-*/playwright-download-webkit-*.zip /tmp/webkit.zip
unzip -t /tmp/webkit.zip | tail -1      # Unversehrtheit prüfen

# 2. Hängende Prozesse beenden und Sperre entfernen
pkill -f "playwright install"
rm -rf ~/Library/Caches/ms-playwright/__dirlock ~/Library/Caches/ms-playwright/webkit-<version>

# 3. Selbst entpacken und als vollständig markieren
mkdir -p ~/Library/Caches/ms-playwright/webkit-<version>
unzip -q /tmp/webkit.zip -d ~/Library/Caches/ms-playwright/webkit-<version>
touch ~/Library/Caches/ms-playwright/webkit-<version>/INSTALLATION_COMPLETE

# 4. Prüfen
npx playwright test <eine-spec> --project="Mobile Safari"
```

Die Datei `INSTALLATION_COMPLETE` ist nicht optional — ohne sie hält Playwright den Browser
für unvollständig und lädt erneut.

**Nur die konfigurierten Browser installieren.** `playwright.config.ts` nutzt ausschließlich
`chromium` und `Mobile Safari` (WebKit). Ein `npx playwright install` ohne Argument lädt
zusätzlich Firefox und verlängert das Problem unnötig.

## E2E-Tests laufen gegen die Produktiv-Datenbank

Es gibt **keine Staging-Datenbank**. Daraus folgen drei Regeln, die im Projekt mehrfach
teuer verletzt wurden:

1. **Jede Suite stellt ihren Ausgangszustand selbst her** (`test.beforeAll` mit dem
   Service-Role-Schlüssel). Ohne das läuft eine Suite genau einmal grün und danach nie
   wieder, weil sie ihre eigenen Voraussetzungen aufbraucht. Betroffen waren zeitweise
   PROJ-3, 6, 7, 9, 10, 12, 14, 22 und 23.
2. **Niemals einen systemweiten Zustand behaupten** („kein Kunde passt zum Lauf", „dieser
   Wochentag ist leer", „genau 2 Zeilen"). Andere Suiten verändern denselben Datenbestand.
   Entweder relativ messen (Differenz vor/nach) oder die Bedingung für diesen einen Test
   gezielt herstellen und in `finally` zurücksetzen.
3. **Reihenfolge beachten.** Playwright arbeitet die Dateien alphabetisch ab: PROJ-10 läuft
   vor PROJ-7 und PROJ-9. Räumt eine Suite erst an ihrem eigenen Anfang auf, liegen ihre
   Rückstände aus dem Vorlauf noch da, wenn eine früher einsortierte Suite prüft.

## Zeitabhängige Tests

Drei Fallen, die alle schon zugeschlagen haben:

- **Wochenende:** Ein Test pausierte den *nächsten* Freitag, die Seite prüft aber den Freitag
  *dieser* Woche. Montags bis freitags derselbe Tag — samstags und sonntags eine Woche daneben.
- **Mitternacht:** Fixtures, die von „2 Stunden zurück bis 3 Stunden voraus" spannen, passen
  zwischen 21:00 und 02:00 nicht in denselben Kalendertag. PROJ-25 überspringt sich in diesem
  Fenster mit Begründung, statt falsch rot zu sein.
- **Feste Zeitstempel:** Fixture-Termine mit hart verdrahtetem Datum gehen still kaputt, sobald
  sie verstreichen. Termine relativ zu `now` setzen.

## Mobiles Safari (WebKit)

Die Suite läuft in zwei Browsern. WebKit ist dabei nicht nur „langsamer" — er verhält sich
an einigen Stellen anders, und jede dieser Stellen hat schon einmal einen Test gekostet.

- **Die Navigation liegt hinter dem Menü-Knopf.** Die Desktop-Leiste steht zwar im Markup,
  ist aber per CSS ausgeblendet (`hidden md:flex`). Ein Klick darauf läuft in die
  Zeitgrenze, statt zu sagen, was fehlt. Vor dem Zugriff auf Navigationslinks oder den
  Sprachumschalter also erst „Menü öffnen" anklicken — siehe `navBereich()` in
  `PROJ-43-englische-sprachvariante.spec.ts`.
- **Zwei Navigationen gleichzeitig brechen einander ab.** Lädt die Anwendung nach einer
  Aktion selbst nach (Buchung, Ticketkauf, Absage) und navigiert der Test im selben Moment,
  meldet Playwright „interrupted by another navigation". Auf Chromium passiert das fast
  nie. Abhilfe: `gehZu()` in PROJ-8 und PROJ-14 — vor der eigenen Navigation die laufende
  abwarten.
- **Zwischenablage-Rechte gibt es nicht.** `grantPermissions(["clipboard-read",
  "clipboard-write"])` wirft auf WebKit. Sichtbarkeit und Rückmeldung lassen sich trotzdem
  prüfen, nur das Rücklesen nicht.
- **Datei-Downloads gibt es nicht.** iOS öffnet Dateien, statt sie zu speichern; das
  `download`-Ereignis kommt nie. Der CSV-Export ist dort übersprungen.

### Der Hydrations-Konflikt auf /events

Ein Sonderfall, weil er **kein Testproblem ist, sondern ein Fehler der Anwendung**.

`formatDateTime` in `src/lib/formatting.ts` benutzt `toLocaleString("de-AT", …)`. Node und
WebKit sind sich über das Komma nach dem Wochentag nicht einig:

```
Server (Node, ICU 78):  Di., 08.09.2026, 15:38
Browser (WebKit):       Di. 08.09.2026, 15:38
```

React wirft den Teilbaum daraufhin weg und baut ihn neu auf („Hydration failed because the
server rendered text didn't match the client"). Ein Klick in diesem Moment landet auf einem
Element, das gleich darauf ersetzt wird — genau daran scheiterte PROJ-14 AC2.

Der Test wartet deshalb kurz, bevor er klickt. Das ist ein Pflaster: Solange die Ursache
steht, baut jeder Safari-Besucher die Eventliste beim Laden zweimal auf. Behoben wäre sie,
indem das Datum nicht der Landeseinstellung der jeweiligen Engine überlassen, sondern aus
`formatToParts` selbst zusammengesetzt wird — dann liefern beide Seiten dieselbe
Zeichenkette.

### Formularfelder vor der Hydration

Die Formulare des Kundenbereichs benutzen `react-hook-form` mit `Controller` —
die Felder sind also gesteuert, ihr Wert kommt aus dem Formularzustand. Wird
ein Feld befüllt, **bevor** React hydriert hat, setzt React es beim Hydrieren
auf den Anfangswert zurück, und das Formular meldet „ist erforderlich" an
einem Feld, in dem sichtbar etwas stand.

Für Tests heißt das: **nach `goto` warten, bevor gefüllt wird.** Auf Chromium
geht es meist auch ohne, auf WebKit nicht.

**Nachgemessen in der Produktion** (mit dem nativen `value`-Setter, so wie ein
echter Passwortmanager füllt — ein direkt gesetztes `input.value` ignoriert
React grundsätzlich und misst deshalb nichts):

| Wann gefüllt wird | Ergebnis |
| --- | --- |
| nach dem Laden, mit Ereignis | funktioniert |
| getippt | funktioniert |
| vor der Hydration | „ist erforderlich" |

Für echte Kunden ist der Fehler damit eng: Passwortmanager füllen im
Normalfall nach dem Laden. Ein Versuch, das Rennen mit einem Effekt zu
schließen, der die Feldinhalte nach dem Hydrieren ausliest, **funktioniert
nicht** — der Effekt läuft nach dem Commit, React hat den Wert da längst
zurückgesetzt. Er wurde wieder entfernt. Wer das Rennen wirklich schließen
will, muss die Werte sichern, *bevor* React hydriert (früh laufendes Skript im
Layout).

**Nicht nur Anmeldeformulare.** Die Regel gilt für *jedes* Formular, auch in
der Verwaltung — PROJ-28 füllte Betreff und Text direkt nach dem Aufruf von
`/admin/newsletter`, die Werte gingen verloren, das Formular blieb ungültig
und „Senden" deaktiviert. Der Fehler zeigte sich als Zeitüberschreitung beim
Klick, nicht als leeres Feld, was die Suche in die falsche Richtung lenkt.

So findet man die verbliebenen Stellen — ein Fenster von zwei Zeilen reicht
nicht, weil zwischen `goto` und `fill` oft noch eine Variablendeklaration
steht:

```python
for i, l in enumerate(zeilen):
    if not re.search(r'await page\.goto\(', l): continue
    for j in range(i + 1, min(i + 10, len(zeilen))):
        t = zeilen[j]
        if re.search(r'waitFor(Timeout|LoadState|URL|Selector)|toBeVisible|toHaveURL', t): break
        if ".fill(" in t: print(f"ungeschützt: {j+1}"); break
        if "await page.goto(" in t: break
```

## Nach dem Speichern gleich wieder öffnen (2026-09-09)

**Fehlerbild:** Ein Test speichert etwas im Admin-Dialog, klickt kurz darauf erneut auf
„Bearbeiten" und prüft den gespeicherten Wert — und scheitert mit `element(s) not found`.
Isoliert läuft er meist durch, im Volllauf fällt er gelegentlich um. Getroffen hat es
PROJ-30 (AC1/AC6) in zwei von vier Volllaufen, jedes Mal an anderer Stelle im Lauf.

**Ursache:** Der Dialog schließt sofort beim Absenden, die Liste dahinter wird aber erst
durch `revalidatePath` nachgeladen. Wer sofort wieder öffnet, bekommt den Dialog mit den
**alten** Props — bei PROJ-30 also die Rollenabfrage noch ausgeschaltet, weshalb das
Differenzfeld gar nicht erst gerendert wird. Verwandt mit dem bekannten Muster
„`useState(initialProp)` wird nach `revalidatePath` schal".

**Was nicht hilft:** `await page.waitForTimeout(1000)`. Das überdeckt die Lücke nur
meistens — unter der Last eines 1,7-Stunden-Laufs nicht mehr.

**Was auch nicht reicht:** `await expect(dialog).toBeHidden()`. Der Dialog ist *vor* der
Auffrischung zu; die Prüfung macht den Fehler dadurch sogar zuverlässig reproduzierbar
(was beim Diagnostizieren hilfreich war).

**Lösung:** Nach dem Speichern `await page.reload()`. Das Kriterium fragt ohnehin, ob der
Wert *gespeichert* wurde — nicht, ob sich die Liste im Hintergrund selbst auffrischt.

**Noch offen:** Dasselbe Muster steckt vermutlich in weiteren Suiten; `waitForTimeout`
kommt in `tests/` hundertfach vor. Es lohnt sich, betroffene Stellen bei der nächsten
Gelegenheit umzustellen — nicht auf Verdacht alle auf einmal.

## Ein Feld an einer geteilten Fixture verändern

**Symptom:** Ein Testlauf bringt auf einmal ein bis zwei Dutzend Fehlschläge in
Suiten, die mit der letzten Änderung nichts zu tun haben. Die Fehler sehen aus
wie Produktfehler — ein Knopf ist gesperrt, ein Element fehlt.

**Ursache (2026-09-10, 34 Fehlschläge):** Ein neuer Test setzte
`profiles.referral_source` auf `null`, damit die Frage „Wie hast du von uns
erfahren?" überhaupt erscheint — und stellte sie nicht zurück. Dieser eine Kunde
(`e2e12-a`) gehört **fünf** Suiten gleichzeitig. Ab da verlangte deren
Buchungsdialog eine Antwort, der Absende-Knopf blieb gesperrt, und siebzehn
Fälle fielen um. Die Anwendung hat sich dabei völlig richtig verhalten.

**Regeln:**

1. Wer an einer Fixture etwas verändert, das über den eigenen Test hinauswirkt,
   stellt es im `finally` zurück — nicht am Ende des Tests, denn der kann
   vorher abbrechen.
2. Vor dem Ändern prüfen, wer die Fixture sonst noch benutzt:
   `grep -rl "e2eXY-name@" tests/`. Bei mehr als einer Suite: eigene Daten
   anlegen statt fremde umzubiegen.
3. Kursnamen und andere Testdaten neutral wählen. „E2E9 Pausiert Kurs" stand in
   derselben Karte wie der Status „Pausiert" — die Statusprüfung fand plötzlich
   zwei Treffer.
4. Keine Fixture an Daten hängen, deren Name selbst das Ergebnis eines
   Testlaufs ist („E2E Salsa Kurs (erneut bearbeitet)"). Die sind beim nächsten
   Lauf weg.

## Nur im Vollauf rot, einzeln grün (2026-10-19)

**Symptom:** Eine ganze Spec-Datei fällt im vollständigen Lauf um, läuft allein
aber grün. Die Fehler sehen aus wie Produktfehler: ein gesperrter Knopf, eine
fehlende Meldung, ein Betrag, der nicht stimmt.

**Befund aus dem Vollauf vom 2026-10-19** (1467 von 1498 grün, 11 rot, keiner
davon ein Fehler der Anwendung):

- **Neun Fehlschläge in PROJ-8** aus *einer* Ursache. Die Datei ist eine
  durchlaufende Geschichte; die erste Buchung wurde abgewiesen, und alles
  danach hing in der Luft. Der geteilte Testkunde (`e2e8-customer`, **17**
  Suiten!) war noch im Kurs, und `create_regular_course_booking` sagt dazu
  „already enrolled" — über die Sicht `course_members`, in der neben dem Abo
  auch ein Flatrate-**Kursplatz** steckt. Das Zurücksetzen räumte nur Abos.
- **Ein Fehlschlag in PROJ-44** nur im zweiten Browser-Projekt. Die Auswahl des
  Geworbenen war unsortiert und traf dort einen Kunden mit **zwei** Abos; das
  Guthaben wurde korrekt verrechnet, nur gegen die Position des anderen Abos.
- **Ein Fehlschlag in PROJ-73** auf Mobile Safari, bei jedem Lauf ein anderer
  Test derselben Datei. Der Helfer klickte den Bereich auf und tippte sofort
  los; stand das Formular noch nicht, ging der Klick auf „Speichern" ins Leere
  und die erwartete Meldung kam nie.

**Regeln:**

1. **Erst die Artefakte lesen, dann neu laufen lassen.** Playwright leert
   `test-results/` bei jedem Start. In `error-context.md` steht die
   Momentaufnahme der Seite mit der Fehlermeldung — danach ist sie weg. Beim
   Lauf vom 2026-10-19 habe ich mir damit selbst den Beweis gelöscht.
2. **Ein Aufbau, der aufräumt, prüft sein Ergebnis.** `delete` ohne
   Fehlerprüfung scheitert stumm am Fremdschlüssel: Für `e2e8-customer` lagen
   149 gekündigte Abos herum, weil Laufpositionen daran hingen. Am Ende des
   `beforeAll` steht deshalb die Frage, die das Produkt stellt („ist der Kunde
   noch im Kurs?") — und ein Abbruch mit Klartext, wenn die Antwort falsch ist.
3. **Gekündigt heißt mit Datum.** `status = 'cancelled'` ohne `cancelled_at`
   ist ein Zwitter: in den Auswertungen (PROJ-79/80) keine Kündigung, für ein
   `delete … is("cancelled_at", null)` aber „noch offen".
4. **Fixtures nicht suchen, sondern festlegen.** Eine Auswahl ohne `order` ist
   nicht reproduzierbar — zwei Browser-Projekte landen auf verschiedenen Zeilen,
   und einer von beiden wird rot. Wer suchen muss, sortiert und verlangt die
   Eigenschaften, von denen der Test lebt (hier: genau ein Abo).
5. **Auf Sicht warten, nicht auf Zeit.** `waitForTimeout` nach dem Aufklappen
   ist auf dem langsamen mobilen Gerät zu kurz. Stattdessen auf das Feld
   (`toBeVisible`) und den freigegebenen Knopf (`toBeEnabled`) warten — und
   einen Abschnitt nur aufklappen, wenn `aria-expanded` nicht schon `true` ist.

**Dasselbe wieder am 2026-12-11, PROJ-7.** Drei Tests rot auf Mobile Safari, nur
im Lauf über sieben Suiten; einzeln grün, und mit der Nachbarsuite zusammen auch.
Rot waren sie aus *einer* Ursache: Der Klick auf „Lauf erstellen" ging ins
Leere — keine Fehlermeldung, kein Dialog, kein Lauf —, und die beiden Tests
danach suchten den Lauf, den es deshalb nicht gab.

Erkennbar an der Momentaufnahme: Formular ohne Alert, Knopf ruhig und **frei**,
Feld gefüllt, URL unverändert. Ein Klick, der nichts auslöst und nichts meldet,
ist fast immer ein Klick vor der Hydration.

Das Mittel ist wieder Regel 5, und hier besonders sauber: Der Knopf ist
`disabled={loading || !dueDate}` — frei wird er genau dann, wenn React den Wert
des Feldes im Zustand hat. `await expect(knopf).toBeEnabled()` ist damit nicht
nur eine längere Wartezeit, sondern der **Beleg**, dass der Handler hängt.
Nützlich überall, wo ein Knopf von einem Zustand abhängt, den der Test selbst
eingetippt hat.

## Einen Text im Produkt ändern

Wird eine Beschriftung geändert, brechen die Tests, die den alten Wortlaut
prüfen — und zwar oft in fremden Suiten. Vor der Änderung:
`grep -rn "alter Wortlaut" tests/ src/`.

Am 2026-09-10 wurde „Wie haben Sie von uns erfahren?" auf „du" umgestellt (die
einzige siezende Stelle im Kundenbereich). Betroffen waren vier Testdateien,
davon drei, die mit dem Thema nichts zu tun hatten.

## Grün mit dem Dienstschlüssel, rot für den Kunden (2026-10-26)

PROJ-94 hat `profiles.first_name` und `profiles.last_name` angelegt. Neun
Datenbankprüfungen dazu waren grün. Trotzdem konnte nach dem Einspielen
**niemand mehr ein Profil speichern** — nicht in der Kundenverwaltung, nicht
unter „Mein Profil", und das Einladen einer Lehrkraft blieb auf halbem Weg
stehen. Die Datenbank antwortete `42501 permission denied for table profiles`,
das Formular sagte nur „Profil konnte nicht gespeichert werden."

Der Grund lag nicht im neuen Code, sondern in einem alten Sicherheitsfix:
PROJ-44 hat das Update-Recht auf `profiles` von der Tabellenebene auf eine
**Spaltenliste** umgestellt. Postgres nimmt neue Spalten in eine solche Liste
nicht automatisch auf.

Gefunden hat es erst der volle Lauf — über sechs Umwege, weil drei Testdateien
(PROJ-4, PROJ-31) scheiterten, die mit Namen nichts zu tun haben. PROJ-31 setzt
das Geburtsdatum über dasselbe Verwaltungsformular; der Schreibfehler nahm ihm
die Vorbedingung.

**Regeln:**

1. **Eine Datenbankprüfung mit dem Dienstschlüssel beweist nichts über
   Rechte.** `service_role` umgeht RLS *und* Spaltenrechte. Wo eine Prüfung
   zeigen soll, dass der Kunde oder die Verwaltung etwas darf, muss sie sich
   anmelden und mit dem öffentlichen Schlüssel arbeiten — also als Rolle
   `authenticated`. Für PROJ-94 steht dieser Fall jetzt in
   `tests/PROJ-94-vorname-nachname-db.test.ts` samt Gegenprobe, dass die Sperre
   aus PROJ-44 weiter hält.
2. **Eine neue Spalte auf `profiles` braucht zwei Zeilen.** `alter table add
   column` *und* `grant update (…) on public.profiles`. Die bestehende Liste
   steht in `20260825233424_proj44_lock_referral_columns_properly.sql`; welche
   Tabellen überhaupt spaltenweise vergeben sind, zeigt
   `grep -rn "grant update (" supabase/migrations/`.
3. **Ein Schreibfehler auf einer Spalte nimmt die ganze Anweisung mit.** Das
   Formular schreibt Vorname, Nachname, Telefon, Geburtsdatum und Geschlecht in
   einem `update`. Gesperrt waren zwei Spalten — nicht speichern ließ sich
   keine. Wer eine Rechtefrage einkreist, probiert deshalb Spalte für Spalte
   einzeln.

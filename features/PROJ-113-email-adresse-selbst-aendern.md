# PROJ-113: Die E-Mail-Adresse selbst ändern

## Status: Deployed
**Created:** 2026-12-16
**Last Updated:** 2026-12-16 (ausgeliefert)

## Dependencies
- Requires: PROJ-2 (Auth & Kundenprofil) — das Konto und die Profilseite
- Requires: PROJ-73 (Passwort selbst ändern) — Vorbild und Prüfmuster für genau diese Art von Änderung
- Requires: PROJ-43 (Englische Sprachvariante) — der Abschnitt steht im Kundenbereich und ist zweisprachig

## Anlass

Die Adresse, mit der sich ein Kunde anmeldet, ist zugleich die, an die Rechnungen,
die Vorabankündigung der Abbuchung und jede Benachrichtigung gehen. Ändern kann sie
heute niemand — der Kunde nicht, und die Verwaltung auch nicht: `updateUserById`
kommt im ganzen Code nicht vor, die Kundenliste zeigt die Adresse nur an.

Der Code ist dafür bereits fast vollständig vorbereitet, und das ist der Grund, dieses
Vorhaben klein zu halten:

- Die Adresse existiert **genau einmal**, in `auth.users`. `profiles` hat keine
  E-Mail-Spalte, ausdrücklich als Absicht vermerkt in der PROJ-4-Migration. Es gibt
  also nichts abzugleichen.
- Alles, was Mails verschickt, liest sie **live**: `dispatch.ts` bei jedem Versand über
  die Admin-API, die Verwaltung über `admin_list_customer_emails()`. Eine geänderte
  Adresse gilt damit überall, ohne eine einzige weitere Änderung.
- Der Bestätigungsweg **steht schon**: `email_change` ist in `lib/auth/einmal-link.ts`
  bereits als gültiger Linktyp eingetragen, und `/auth/confirm` reicht an `/bestaetigen`
  weiter, wo erst ein Knopfdruck das Token einlöst (die Lösung vom 2026-09-14 gegen
  Mail-Scanner, die Links vorab öffnen).

## User Stories

- Als Kunde möchte ich meine E-Mail-Adresse im Profil selbst ändern können, damit
  Rechnungen und Ankündigungen dort ankommen, wo ich sie auch lese.
- Als Kunde möchte ich sehen, dass meine Änderung angefordert ist und was noch fehlt,
  damit ich nicht ein zweites Mal anfordere und mich frage, warum nichts passiert.
- Als Kunde möchte ich, dass niemand, der an meinem offenen Browser sitzt, meine
  Anmeldeadresse austauschen kann.
- Als Lehrkraft oder Betreiber möchte ich denselben Weg benutzen wie die Kunden, damit
  es für die eigene Adresse keinen Sonderweg über Supabase braucht.
- Als Betreiber möchte ich, dass eine geänderte Adresse überall gilt, ohne dass ich
  irgendwo etwas nachpflegen muss.

## Out of Scope

- **Änderung durch die Verwaltung.** Der Fall, auf den es im Betrieb am häufigsten
  hinausläuft — das alte Postfach ist weg —, lässt sich mit Selbstbedienung nicht
  lösen (siehe „Die Grenze dieses Vorhabens"). Eigene Entscheidung, eigene
  Auslieferung. Betreiberentscheidung vom 2026-12-16: zunächst nur Selbstbedienung.
- **Barzahler-Konten mit erfundener Adresse** (`offlineAdresse(uuid)` aus
  `teacher/barzahler-anlegen.ts`). Sie haben kein Passwort, niemand kann sich damit
  anmelden; der Weg ist für sie von vornherein zu.
- **Hinweis an den Betreiber**, wenn ein Kunde seine Adresse ändert. Betreiber­ent­scheidung
  vom 2026-12-16: nicht nötig.
- **Eine zweite Adresse** oder eine von der Anmeldung getrennte Rechnungsadresse.
- **Zurücknehmen einer angeforderten Änderung** — siehe Edge Cases, Supabase bietet
  dafür keinen Weg.

## Die Grenze dieses Vorhabens

`double_confirm_changes` (Supabase: „Secure email change") verlangt, dass **beide**
Adressen bestätigen, die alte und die neue. Das ist der Standard und soll so bleiben —
ohne ihn genügt der Zugriff auf eine fremde offene Sitzung, um ein Konto zu übernehmen.

Die Folge gehört aber ausgesprochen: Selbstbedienung hilft nur jemandem, der noch in
sein **altes** Postfach kommt. Wessen alte Adresse erloschen ist, kommt mit diesem
Vorhaben keinen Schritt weiter und braucht weiterhin den Betreiber — der es derzeit
ebenfalls nicht kann. Dieses Vorhaben schließt also die bequeme Hälfte der Fälle, nicht
die dringende.

## Acceptance Criteria

- [ ] Angenommen ich bin angemeldet, wenn ich im Profil die Gruppe „Einstellungen"
      öffne, dann finde ich einen Abschnitt „E-Mail-Adresse" mit meiner aktuellen
      Adresse.
- [ ] Angenommen ich gebe eine neue Adresse und mein aktuelles Passwort ein, wenn ich
      absende, dann sagt die Seite, dass ich die Änderung in **beiden** Postfächern
      bestätigen muss, und meine Anmeldeadresse ist noch die alte.
- [ ] Angenommen ich gebe ein falsches aktuelles Passwort ein, wenn ich absende, dann
      wird nichts geändert und es steht „Das aktuelle Passwort stimmt nicht" — nicht
      „Änderung fehlgeschlagen".
- [ ] Angenommen die neue Adresse gehört bereits zu einem Konto, wenn ich absende,
      dann sagt es das in einem eigenen Satz und nicht als allgemeiner Fehler.
- [ ] Angenommen ich gebe meine eigene aktuelle Adresse ein, wenn ich absende, dann
      wird keine Mail verschickt und es steht, dass das bereits meine Adresse ist.
- [ ] Angenommen ich habe eine Änderung angefordert, wenn ich das Profil neu lade,
      dann steht dort die angeforderte Adresse und was noch fehlt.
- [ ] Angenommen ich öffne den Link aus einer der beiden Mails, wenn ich auf den Knopf
      tippe, dann wird dieser Schritt bestätigt — und erst wenn beide bestätigt sind,
      ist die neue Adresse meine Anmeldeadresse.
- [ ] Angenommen beide Bestätigungen sind erfolgt, wenn danach eine Benachrichtigung an
      mich ausgeht, dann geht sie an die neue Adresse, ohne dass jemand etwas
      nachgepflegt hat.
- [ ] Angenommen ich habe meine Adresse geändert, wenn ich mich abmelde und neu
      anmelde, dann gilt die neue Adresse als Anmeldename und die alte nicht mehr.
- [ ] Angenommen ich bin ein Verwaltungskonto (Betreiber oder Lehrkraft), wenn ich
      denselben Abschnitt benutze, dann gilt derselbe Weg mit denselben Prüfungen.
- [ ] Angenommen die Seite steht auf Englisch, wenn ich den Abschnitt benutze, dann ist
      er vollständig englisch — Beschriftung, Hinweis und jede Fehlermeldung.
- [ ] Angenommen ich fordere die Änderung zu oft hintereinander an, wenn das
      Mailversand-Limit greift, dann nennt die Meldung das Limit und sagt nicht „bitte
      erneut versuchen" — der nächste Versuch scheiterte genauso.
- [ ] Angenommen meine Sitzung ist abgelaufen, während das Formular offen stand, wenn
      ich absende, dann wird nichts geändert und es steht, dass ich mich neu anmelden
      muss.
- [ ] Angenommen mein SEPA-Mandat ist hinterlegt, wenn ich meine Adresse ändere, dann
      bleiben IBAN, Kontoinhaber und Mandatsreferenz unverändert.

## Edge Cases

- **Nur eine der beiden Mails wird bestätigt.** Die Anmeldeadresse bleibt die alte. Der
  Hinweis im Profil muss das aushalten, ohne „fast fertig" zu behaupten — welcher der
  beiden Schritte noch fehlt, sagt Supabase nicht.
- **Eine angeforderte Änderung zurücknehmen.** Dafür gibt es keinen Weg: Die
  Anforderung verfällt mit ihrem Token (Standard eine Stunde), und eine neue Anforderung
  ersetzt die alte. Was die Oberfläche dazu sagt, steht in den offenen Fragen.
- **Ein Mail-Scanner öffnet den Link vorab.** Abgedeckt: Seit dem 2026-09-14 löst erst
  der Knopfdruck auf `/bestaetigen` das Token ein, nicht das Öffnen des Links.
- **Der Kunde ändert die Adresse, während ein Lastschriftentwurf offen ist.**
  Unkritisch — die Bankdatei trägt keine E-Mail-Adresse, und Rechnung wie
  Vorabankündigung lesen die Adresse beim Versand.
- **Zwei-Faktor-Konto** (PROJ-58). Die zweite Stufe hängt am Konto, nicht an der
  Adresse, und bleibt nach der Änderung gültig.
- **Konto ohne Passwort** (Barzahler an der Tür). Die Prüfung des aktuellen Passworts
  sperrt den Weg von selbst; es braucht keine eigene Bedingung dafür.
- **Zwei Kunden wollen dieselbe Adresse.** Supabase lehnt die zweite Anforderung ab.
  Das darf nicht als technischer Fehler erscheinen, sondern als Auskunft.

## Technical Requirements

- **Das aktuelle Passwort wird gegengeprüft**, über den cookie-freien Prüfclient aus
  PROJ-73 (`lib/supabase/pruefung.ts`). Mit dem gewöhnlichen Server-Client ginge dabei
  die laufende Sitzung verloren. Ohne diese Prüfung ist eine offene Sitzung der direkte
  Weg zur Kontoübernahme: Wer die Anmeldeadresse tauscht, lässt sich danach selbst ein
  Passwort zuschicken.
- **Keine neue Spalte, keine Migration.** Die Adresse steht in `auth.users`, der
  angeforderte Stand in `user.new_email`. Nichts davon gehört gespiegelt.
- **Fehlermeldungen als Schlüssel, nicht als fertiger Satz** — `lib/auth/fehler.ts`,
  mit einer eigenen Funktion neben `passwortaenderungsfehler`. Mindestens zu
  unterscheiden: falsches Passwort, Adresse bereits vergeben, dieselbe Adresse,
  Mailversand-Limit, abgelaufene Sitzung.
- **Zweisprachig** über next-intl, wie der ganze Kundenbereich.
- **Im Supabase-Dashboard** (Betreiberarbeit, kein Code): die Mailvorlage „Change Email
  Address" muss auf `/auth/confirm` mit `type=email_change` zeigen, wie die übrigen
  Vorlagen. Zu prüfen sind außerdem „Secure email change" und ob eigenes SMTP
  eingerichtet ist — ohne das gilt für Auth-Mails ein sehr enges Stundenlimit.

## Open Questions

- [ ] Soll die Oberfläche ein „Abbrechen" für eine angeforderte Änderung anbieten,
      obwohl Supabase das nicht kann? Vorschlag: nein, stattdessen der Satz „Die
      Anforderung verfällt nach einer Stunde" — ein Knopf, der nichts abbricht, wäre
      eine Behauptung über etwas, das nicht passiert.
- [ ] Soll nach der erfolgreichen Änderung eine Hinweismail an die **alte** Adresse
      gehen („Deine Anmeldeadresse wurde geändert")? Supabase kann das als
      Benachrichtigungsvorlage im Dashboard, also ohne Code. Vorschlag: ja, wenn es
      dort ohne Aufwand geht.
- [ ] Die Einstellung „Secure email change" im Dashboard prüfen. Die `config.toml` im
      Projektordner ist die Vorlage der Supabase-CLI (ihr `site_url` zeigt auf
      `127.0.0.1`) und beweist die Produktionseinstellung nicht. Die ganze Sicherheit
      dieses Vorhabens hängt daran.
- [ ] **Eigener Mailserver für das Testprojekt.** Am 2026-12-16 nachgemessen: Das
      Testprojekt hat keinen, und ohne ihn erlaubt der Anmeldedienst zwei Auth-Mails
      je Stunde. Eine Adressänderung kostet zwei. Solange das so ist, lässt sich der
      erfolgreiche Weg nicht prüfen (siehe „Was nicht geprüft ist"). Für die
      Produktion ist dieselbe Einstellung zu prüfen — dort wäre das Limit nicht nur
      ein Testproblem, sondern machte die Funktion unbenutzbar.

## Decision Log

### Product Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Nur Selbstbedienung, kein Weg für die Verwaltung | Betreiberentscheidung 2026-12-16 („nur für Selbstbedienung"). Der dringendere Fall — altes Postfach erloschen — bleibt damit bewusst offen, statt in diesem Vorhaben mitzulaufen; er ändert eine Anmeldeadresse ohne Nachweis über das Postfach und verdient eine eigene Entscheidung | 2026-12-16 |
| Kein Hinweis an den Betreiber bei einer Änderung | Betreiberentscheidung 2026-12-16. Beide Postfächer haben bestätigt, damit ist die Änderung belegt. Eine neue Benachrichtigungsart hätte außerdem eine Migration gekostet: `notification_queue.event_type` hat eine CHECK-Liste, und ohne Eintrag dort scheitert das Einreihen lautlos | 2026-12-16 |
| Verwaltungskonten benutzen denselben Weg | Betreiberentscheidung 2026-12-16. Eine Funktion, ein Weg, ein Test. Das aktuelle Passwort wird ohnehin abgefragt, und bei Verwaltungskonten kommt die zweite Stufe aus PROJ-58 noch dazu | 2026-12-16 |
| Das aktuelle Passwort wird abgefragt | Eine Adressänderung ist der kürzeste Weg zur Kontoübernahme — wer sie durchbekommt, lässt sich danach selbst ein Passwort zuschicken. Dasselbe Muster wie PROJ-73, und der Code dafür steht schon | 2026-12-16 |
| Beide Adressen bestätigen (Standard bleibt) | Ohne die doppelte Bestätigung genügt eine fremde offene Sitzung. Der Preis ist bekannt und angenommen: Wessen alte Adresse erloschen ist, dem hilft dieses Vorhaben nicht | 2026-12-16 |
| Kein „Abbrechen" einer angeforderten Änderung | Supabase bietet dafür keinen Weg. Lieber sagen, dass die Anforderung verfällt, als einen Knopf zeigen, der nichts tut | 2026-12-16 |

### Technical Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| _To be added by /architecture_ | | |

## Umsetzung (2026-12-16)

Gebaut wie vorgesehen, ohne Migration und ohne eine neue Spalte. Sieben Dateien:

| Datei | Was darin steht |
|---|---|
| `src/lib/validations/auth.ts` | `changeEmailSchema` — neue Adresse und aktuelles Passwort. Dass die neue nicht die alte sein darf, steht bewusst **nicht** hier: Dafür müsste das Schema die aktuelle Adresse kennen, und die kennt nur der Server |
| `src/lib/auth/adresse.ts` (+ Test) | `gleicheAdresse` — Vergleich klein geschrieben und ohne Leerzeichen am Rand. Ein Einzeiler mit eigener Datei, weil `a === b` die Schreibweise `Max@…` als Änderung durchgehen ließe: zwei Mails für nichts, und der Kunde wartet auf eine Umstellung, die keine ist |
| `src/lib/auth/fehler.ts` (+ Test) | `emailaenderungsfehler` und vier neue Schlüssel. Siehe „Was dabei gemessen wurde" |
| `src/lib/actions/email-aendern.ts` | Die Server-Aktion: prüfen, Adressen vergleichen, Passwort gegenprüfen, `updateUser({ email })` |
| `src/components/profile/email-aendern.tsx` | Das Formular, Zwilling des Passwortformulars daneben |
| `src/app/[locale]/(site)/profil/page.tsx` | Der Abschnitt, **vor** dem Passwort — die Adresse ist der Anmeldename |
| `messages/de.json`, `messages/en.json` | 13 Texte je Sprache |

**Die Reihenfolge in der Aktion ist nicht beliebig.** Der Adressvergleich steht vor der
Passwortprüfung: Wer aus Versehen seine eigene Adresse einträgt, soll nicht erst eine
Anmeldung und dann eine Mail auslösen.

**Ein Unterschied zum Passwortwechsel, mit Absicht.** `passwortAendern` meldet am Ende
die anderen Geräte ab und räumt damit zugleich die Sitzung weg, die das Gegenprüfen bei
Supabase angelegt hat. Hier wäre das falsch: Die Adresse ist noch gar nicht geändert,
sondern erst angefordert — jemanden dafür aus seinen anderen Geräten zu werfen, wäre
eine Strafe für eine Absichtserklärung. Stattdessen wird genau die eine Prüf-Sitzung
beendet (`scope: "local"` auf der Prüfverbindung, deren laufende Sitzung sie ist); die
echten Geräte des Kunden bleiben unberührt. Scheitert das Aufräumen, wird es protokolliert
und nicht gemeldet — die Änderung ist dann schon angefordert, und „fehlgeschlagen"
verleitete zum zweiten Versuch.

**Die angeforderte Adresse kommt aus `user.new_email`**, nicht aus dem Zustand im
Browser. Sie steht damit auch nach dem Neuladen noch da, und es gibt keine zweite
Antwort auf dieselbe Frage, die veralten könnte.

### Was dabei gemessen wurde

Die Fehlerzuordnung war zuerst geraten und darin falsch. Direkt gegen das Testprojekt
nachgemessen (ein Wegwerfskript, kein Code im Projekt):

| Angefragt | Antwort des Dienstes |
|---|---|
| neue Adresse auf `.test` | `email_address_invalid`, Status 400 — **und zwar wegen der bisherigen Adresse des Kontos**, die der Dienst in der Meldung nennt |
| zustellbare Adresse | `over_email_send_rate_limit`, Status 429 |

Zwei Folgen daraus:

1. `validation_failed` wurde aus der Zuordnung **entfernt**. Der Dienst benutzt den
   Code als Sammelposten; ihn als „ungültige E-Mail-Adresse" ans Feld zu schreiben
   hieße, den Kunden an einer Adresse suchen zu lassen, mit der nichts ist.
2. Welche der beiden Antworten kommt, hängt am Stundenkontingent — erst kam die eine,
   beim nächsten Lauf die andere. Eine Prüfung, die sich auf eine festlegt, wäre mal
   grün und mal rot gewesen.

### Was nicht geprüft ist, und warum nicht

Der erfolgreiche Weg — anfordern, zwei Mails, beide bestätigen, neue Adresse gilt — ist
gegen das Testprojekt **nicht erreichbar**: Testkonten tragen mit Absicht die Endung
`.test`, die der Dienst für eine vom Kunden angestoßene Änderung ablehnt, und mit einer
zustellbaren Adresse greift sofort das Zwei-Mails-pro-Stunde-Limit eines Projekts ohne
eigenen Mailserver.

Geprüft ist deshalb alles, was die Anwendung selbst beiträgt, einschließlich der
Zusicherung, dass in **keinem** abgelehnten Fall etwas halb Angefordertes am Konto
zurückbleibt. Was dem Anmeldedienst gehört, prüft der Anmeldedienst. Die Lücke steht als
offene Frage und schließt sich, sobald das Testprojekt einen Mailserver bekommt.

## QA Test Results (2026-12-16)

| Prüfung | Ergebnis |
|---|---|
| `npx vitest run src` | **1493/1493** in 110 Dateien (98 s) |
| `npx vitest run src/lib/auth` | **63/63** in 8 Dateien |
| `npx tsc --noEmit` | sauber |
| `npm run lint` | sauber |
| `npm run build` | erfolgreich |
| `npx playwright test tests/PROJ-113-email-aendern.spec.ts` | **10/10** (1,4 min), beide Browserprojekte |

### Die fünf E2E-Prüfungen

1. Der Abschnitt nennt die Adresse, mit der man sich anmeldet — und zeigt keinen
   Hinweis auf eine Anforderung, wenn keine offen ist.
2. Die Anfrage geht wirklich an den Anmeldedienst, seine Antwort steht am Feld, nichts
   steht als Erfolg da — und am Konto bleibt nichts halb Angefordertes zurück.
3. Ein falsches Passwort fordert gar nichts an (belegt am Konto, nicht an der Meldung).
4. Die eigene Adresse wird abgewiesen, in anderer Schreibweise eingetippt, ohne dass
   eine Mail hinausgeht.
5. Auf Englisch ist der Abschnitt englisch — und kein deutsches Wort steht darin.

### Regression

Weil der Abschnitt in die gemeinsame Profilseite eingehängt wurde, liefen die Suiten
mit, die dort arbeiten: PROJ-73 (Passwort), PROJ-43 (englische Variante), PROJ-58
(zweite Stufe), PROJ-16 (Benachrichtigungen), PROJ-2 (Auth und Profil) — 132 Prüfungen.

**124 von 132 bestanden, 8 rot — alle acht am selben Grund** (13,0 min).

Der zugängliche Name eines Akkordeon-Auslösers ist Titel **plus** Hinweis, und
`getByRole` trifft ihn als Teilzeichenkette ohne Rücksicht auf Groß- und
Kleinschreibung. Mein neuer Hinweis „Adresse für Anmeldung, Rechnungen und
Benachrichtigungen“ enthält das Wort, auf das die älteren Tests gezielt haben — damit
fand `{ name: "Benachrichtigungen" }` zwei Auslöser statt einem und Playwright brach
mit einem Strict-Mode-Verstoß ab. Auf Englisch dasselbe: „The address for signing in,
invoices and notifications“ gegen `{ name: "Notifications" }`.

Behoben wurden die Selektoren, nicht der Hinweis: der Text stimmt — die Adresse wird
für Benachrichtigungen benutzt — und ein Selektor, der am Wortanfang verankert ist
(`/^Benachrichtigungen/`, `/^Notifications/`), bleibt auch dann richtig, wenn später
noch etwas im Hinweis steht. Sieben Stellen in drei Dateien: vier in
`tests/PROJ-16-automatische-email-push-benachrichtigungen.spec.ts`, zwei in
`tests/PROJ-14-events-workshops-tickets-qr-checkin.spec.ts`, eine in
`tests/PROJ-43-englische-sprachvariante.spec.ts`.

Die beiden PROJ-14-Stellen waren im Regressionslauf gar nicht dabei — sie wären erst
im vollen Durchgang aufgefallen. Gefunden hat sie ein `grep` über alle Spezifikationen
nach demselben Selektor, nicht der Testlauf.

Nachlauf nach der Korrektur:

| Lauf | Ergebnis |
|---|---|
| PROJ-16 + PROJ-43, beide Projekte | 54 von 54 (5,0 min) |
| PROJ-14 AC13, beide Projekte | 2 von 2 (45 s) |
| `npx tsc --noEmit`, `npm run lint` | sauber |

## Deployment (2026-12-16)

| | |
|---|---|
| Commit | `43b8206` |
| Auslieferung | `viennasalsastudio-purhfk7ov`, Ready (Bauzeit 1 min laut `vercel ls`) |
| Beleg, dass es ein echter Git-Deploy ist | der Alias `viennasalsastudio-git-main-vienna-salsa-studio.vercel.app` zeigt darauf |
| Produktion | https://app.viennasalsastudio.at |
| Markierung | `v1.113.0-PROJ-113` |

Keine Migration nötig: das Vorhaben legt keine Spalte und keine Tabelle an. Die
Adresse wohnt weiterhin allein in `auth.users`, und `email_change` war bereits ein
gültiger `LinkTyp`.

Nach der Auslieferung geprüft:

| Pfad | Antwort |
|---|---|
| `/` | 200 |
| `/profil` | 307 nach `/login?redirect=%2Fprofil` |
| `/en/profil` | 307 nach `/en/login?redirect=%2Fen%2Fprofil` |
| `/faq` | 200 |

Mehr war von außen nicht zu sehen: der Abschnitt steht hinter der Anmeldung. Dass die
Profilseite in beiden Sprachen weiterleitet statt mit 500 zu antworten, belegt nur,
dass der neue Abschnitt die Seite nicht zerlegt hat — nicht, dass der Wechsel
funktioniert.

### Was der Betreiber noch prüfen muss

Zwei Einstellungen entscheiden darüber, ob der Wechsel für echte Kunden
funktioniert. Beide liegen im Supabase-Dashboard und waren von hier aus nicht
einsehbar — der MCP-Zugang meldet seit Sitzungsbeginn `AUTH_HEADER_REJECTED`, und
`supabase/config.toml` ist nur die Vorlage der CLI, nicht die Einstellung des
gehosteten Projekts.

1. **„Secure email change“ muss aktiv sein.** Ist sie aus, bestätigt nur das *neue*
   Postfach — dann genügt ein fremder Zugriff auf die offene Sitzung, um die Adresse
   zu übernehmen. Mit der Einstellung bestätigen beide Postfächer.
2. **Eigenes SMTP auf Test- *und* Produktionsprojekt.** Ohne das verschickt Supabase
   nur 2 Auth-Mails pro Stunde — geteilt mit Registrierung und Passwort-Vergessen.
   Genau diese Grenze hat im Test geantwortet (`over_email_send_rate_limit`).
3. **Die Mailvorlage „Change Email Address" muss angepasst werden.** Das ist beim
   Bauen übersehen worden und am 2026-12-16 beim Nachsehen aufgefallen. PROJ-2 hält
   fest, dass nur „Confirm signup" und „Reset Password" umgestellt wurden; die dritte
   Vorlage steht also noch auf Supabases `{{ .ConfirmationURL }}`. Unsere Route
   `src/app/auth/confirm/route.ts` löst selbst nichts ein, sondern erwartet
   `token_hash` **und** `type` und reicht an `/bestaetigen` weiter, wo per Knopf
   eingelöst wird — der Schutz gegen Mail-Scanner vom 2026-09-14. Fehlt `type`,
   landet der Kunde auf `/login?error=confirm_failed`.

   Einzutragen ist deshalb:

   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change&next=/profil
   ```

   `type=email_change` **fest eintragen**, nicht `{{ .Type }}` — PROJ-2 hat gemessen,
   dass diese Variable leer bleibt.

   Der fertige Vorlagentext liegt in `docs/mailvorlagen/change-email-address.html`
   — Hausform der übrigen Mails (gleiche Kopfleiste aus
   `src/lib/notifications/templates.ts`, `{{ .SiteURL }}` statt `SITE_URL`),
   zweisprachig, und so geschrieben, dass der Text für **beide** Empfänger stimmt.
   Er nennt die bisherige (`{{ .Email }}`) und die angeforderte Adresse
   (`{{ .NewEmail }}`, nur in dieser Vorlage verfügbar) und enthält die Adresse auch
   als Klartext, falls der Knopf nicht trägt. Das `&` vor `type` steht bewusst roh
   und nicht als `&amp;`: genau so stehen die beiden Vorlagen, die seit PROJ-2 in
   Produktion tragen.

   **Stand 2026-12-16:** Alle drei Punkte hat der Betreiber eingestellt — doppelte
   Bestätigung, eigenes SMTP und die Vorlage.

   Danach geprüft, soweit das ohne echtes Postfach geht: die Adressform aus der
   Vorlage wird von der App angenommen. Mit einem erfundenen Token

   ```
   /auth/confirm?token_hash=PROBE-KEIN-ECHTES-TOKEN&type=email_change&next=/profil
   ```

   antwortet die Produktion mit 307 auf
   `/bestaetigen?token_hash=…&type=email_change&next=%2Fprofil`, die Seite liefert 200,
   trägt die drei verborgenen Felder (`token_hash`, `type=email_change`, `next=/profil`)
   und zeigt den Knopf „E-Mail-Adresse bestätigen“. Damit ist der Fehlerweg
   ausgeschlossen, der hier zu befürchten war: ein fehlendes oder unbekanntes `type`
   hätte auf `/login?error=confirm_failed` geendet.

   **Weiterhin unbelegt** bleibt allein das Einlösen eines *echten* Tokens und dass
   beide Mails ankommen — dafür braucht es ein echtes Adresspaar. Solange das aussteht,
   gilt der Erfolgsfall als ungeprüft.

   **Nicht belegt:** Bei aktiver doppelter Bestätigung gehen zwei Mails raus, und die
   Dokumentation des Send-Email-Hooks nennt dafür zwei Tokenpaare
   (`token_hash` und `token_hash_new`, dem Namen nach über Kreuz). Ob ein einzelnes
   `{{ .TokenHash }}` im Dashboard-Editor je Empfänger richtig aufgelöst wird, sagt
   keine offizielle Quelle. Nach dem Eintragen also **einmal mit einem echten
   Adresspaar durchgehen** und prüfen, dass beide Mails ankommen und beide Links
   tragen. Solange das nicht geprüft ist, gilt der Erfolgsfall weiterhin als
   unbelegt.

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)
_To be added by /architecture_

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_

# PROJ-113: Die E-Mail-Adresse selbst ändern

## Status: Planned
**Created:** 2026-12-16
**Last Updated:** 2026-12-16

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

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)
_To be added by /architecture_

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_

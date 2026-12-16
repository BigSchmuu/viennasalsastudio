/**
 * Sind das dieselbe E-Mail-Adresse? (PROJ-113)
 *
 * Gebraucht an einer einzigen Stelle und trotzdem eine eigene Funktion: Der
 * Vergleich entscheidet, ob eine Bestätigungsmail hinausgeht, und er ist die
 * Art von Einzeiler, die man falsch schreibt. `a === b` ließe
 * `Max@Beispiel.at` neben `max@beispiel.at` als Änderung durchgehen — Supabase
 * schickt dann zwei Mails für nichts, und der Kunde wartet auf eine Umstellung,
 * die keine ist.
 *
 * Verglichen wird in Kleinschreibung und ohne umgebende Leerzeichen. Beides
 * genügt hier: Der lokale Teil einer Adresse ist nach dem Standard zwar
 * genaugenommen unterscheidend, aber kein Mailanbieter dieser Welt behandelt
 * ihn so, und Supabase selbst speichert Adressen klein.
 *
 * Bewusst **keine** Gültigkeitsprüfung: Die steht im Schema (`changeEmailSchema`).
 * Zwei Stellen, die beide entscheiden, was eine Adresse ist, driften.
 */
export function gleicheAdresse(a: string | null | undefined, b: string | null | undefined): boolean {
  const links = normalisiere(a);
  const rechts = normalisiere(b);
  // Zwei fehlende Adressen sind nicht „dieselbe": Sonst würde aus einem
  // fehlenden Wert ein Treffer, und der Aufrufer bräche mit „ist schon deine
  // Adresse" ab, obwohl er gar keine kennt.
  if (!links || !rechts) return false;
  return links === rechts;
}

function normalisiere(wert: string | null | undefined): string {
  return (wert ?? "").trim().toLowerCase();
}

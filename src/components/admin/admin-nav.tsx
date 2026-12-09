"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  UserMinus,
  LayoutDashboard,
  MapPin,
  Music2,
  GraduationCap,
  CalendarDays,
  PlaySquare,
  Users,
  UserCog,
  ClipboardList,
  ReceiptEuro,
  UserCheck,
  Mail,
  CreditCard,
  FileText,
  Bell,
  TicketPercent,
  CalendarOff,
  CalendarRange,
  Tags,
  HeartHandshake,
  Sparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavLink = { href: string; label: string; icon: LucideIcon };
type NavGroup = { title: string; links: NavLink[] };

const groups: NavGroup[] = [
  { title: "Übersicht", links: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }] },
  // Gleich hinter dem Dashboard: Hier arbeitet der Betreiber täglich, alles
  // andere seltener (Wunsch des Betreibers, 2026-10-05).
  {
    title: "Buchungen",
    links: [
      { href: "/admin/buchungen", label: "Buchungen", icon: ClipboardList },
      { href: "/admin/probestunden", label: "Probestunden", icon: UserCheck },
      // PROJ-60: bei den Buchungen, nicht bei den Kunden — es geht um Plätze an
      // einem Abend, nicht um Stammdaten.
      { href: "/admin/gasttaenzer", label: "Gasttänzer", icon: HeartHandshake },
    ],
  },
  {
    title: "Programm",
    links: [
      { href: "/admin/kurse", label: "Kurse", icon: GraduationCap },
      { href: "/admin/events", label: "Events", icon: CalendarDays },
      // PROJ-53: gleich neben den Events, denen sie zugeordnet werden.
      { href: "/admin/eventarten", label: "Eventarten", icon: Tags },
      { href: "/admin/standorte", label: "Standorte", icon: MapPin },
      // PROJ-51: Ferien gelten fürs ganze Studio und gehören deshalb zum
      // Programm, nicht zu einem einzelnen Kurs.
      { href: "/admin/ferien", label: "Ferien", icon: CalendarOff },
      { href: "/admin/tanzstile", label: "Tanzstile", icon: Music2 },
      { href: "/admin/videosaetze", label: "Videosätze", icon: PlaySquare },
    ],
  },
  {
    title: "Personen",
    links: [
      { href: "/admin/kunden", label: "Kunden", icon: Users },
      // PROJ-79: bei den Personen, nicht bei den Finanzen — es geht um
      // Kundenbeziehungen, und der Weg führt von hier ins Kundenprofil.
      { href: "/admin/kuendigungen", label: "Kündigungen", icon: UserMinus },
      { href: "/admin/lehrer", label: "Lehrer", icon: UserCog },
      // PROJ-108: Bei den Personen und nicht bei den Finanzen — die Liste
      // führt Namen, und der Haken ist eine Notiz, keine Buchung.
      { href: "/admin/showgruppe", label: "Showgruppe", icon: Sparkles },
    ],
  },
  {
    title: "Finanzen & Kommunikation",
    links: [
      { href: "/admin/newsletter", label: "Newsletter", icon: Mail },
      { href: "/admin/benachrichtigungen", label: "Benachrichtigungen", icon: Bell },
      { href: "/admin/gutscheine", label: "Gutscheine", icon: TicketPercent },
      // PROJ-110: An der Spitze des Geldblocks. Hier steht die Frage, auf die
      // alles darunter eine Teilantwort gibt — und von hier führt der Weg zu
      // den beiden Pflegeseiten (Kurskosten, Ausgaben).
      { href: "/admin/finanzen", label: "Finanzen", icon: Wallet },
      // PROJ-107: Vor den Lastschriften, weil der Lauf am Zyklus hängt — und
      // nicht unter ihnen, weil am Zyklus auch Kündigungsfristen und
      // Preisankündigungen hängen.
      { href: "/admin/zyklen", label: "Zahlungszyklen", icon: CalendarRange },
      { href: "/admin/lastschriften", label: "Lastschriften", icon: CreditCard },
      { href: "/admin/rechnungen", label: "Rechnungen", icon: FileText },
      { href: "/admin/offene-posten", label: "Offene Posten", icon: ReceiptEuro },
      // PROJ-81: neben den offenen Posten — dort stehen die zurückgebuchten
      // Lastschriften, hier das Bargeld, das noch fehlt. Dieselbe Frage, anderer
      // Weg.
      { href: "/admin/barzahlungen", label: "Barzahlungen", icon: Banknote },
    ],
  },
];

export function AdminNav({ openBookingsCount = 0 }: { openBookingsCount?: number }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin-Navigation"
      className="flex items-center gap-3 overflow-x-auto rounded-2xl border bg-muted/40 p-1.5"
    >
      {groups.map((group, groupIndex) => (
        <div key={group.title} className="flex shrink-0 items-center gap-1">
          {groupIndex > 0 && <span className="mr-2 h-5 w-px shrink-0 bg-border" aria-hidden="true" />}
          {group.links.map((link) => {
            const active = link.href === "/admin" ? pathname === "/admin" : pathname?.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-background hover:text-foreground"
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {link.label}
                {/* PROJ-39: only on Buchungen, and only when something is
                    actually waiting — a "0" badge would be pure noise. */}
                {link.href === "/admin/buchungen" && openBookingsCount > 0 && (
                  <span
                    aria-label={`${openBookingsCount} offene Buchungen`}
                    className={cn(
                      "ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                      active ? "bg-primary-foreground text-primary" : "bg-destructive text-destructive-foreground"
                    )}
                  >
                    {openBookingsCount > 99 ? "99+" : openBookingsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

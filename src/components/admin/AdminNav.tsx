"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  FileText,
  Globe2,
  Inbox,
  LayoutDashboard,
  MonitorSmartphone,
  Receipt,
  Settings,
  Users,
} from "lucide-react";

export type NavBadges = Partial<Record<string, { n: number; tone: "bad" | "blue" }>>;

const GROUPS = [
  {
    label: "Pilotage",
    items: [
      { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard },
      { href: "/admin/calendrier", label: "Calendrier", icon: CalendarDays },
      { href: "/admin/taches", label: "Tâches & interventions", icon: CheckSquare },
      { href: "/admin/demandes", label: "Demandes reçues", icon: Inbox },
    ],
  },
  {
    label: "Clients",
    items: [
      { href: "/admin/clients", label: "Clients", icon: Users },
      { href: "/admin/facturation", label: "Facturation", icon: Receipt },
    ],
  },
  {
    label: "Sites",
    items: [
      { href: "/admin/sites", label: "Sites", icon: MonitorSmartphone },
      { href: "/admin/contenus", label: "Contenus", icon: FileText },
      { href: "/admin/statistiques", label: "Statistiques", icon: BarChart3 },
      { href: "/admin/domaines", label: "Domaines & mails", icon: Globe2 },
    ],
  },
  { label: "", items: [{ href: "/admin/reglages", label: "Réglages", icon: Settings }] },
];

export function AdminNav({ orientation = "vertical", badges = {} }: { orientation?: "vertical" | "horizontal"; badges?: NavBadges }) {
  const pathname = usePathname();
  const horizontal = orientation === "horizontal";
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));

  const link = ({ href, label, icon: Icon }: (typeof GROUPS)[number]["items"][number]) => {
    const active = isActive(href);
    const b = badges[href];
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={[
          "group flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13.5px] transition-colors",
          active
            ? "bg-[var(--a-blue-soft)] font-medium text-[var(--a-blue)]"
            : "text-[var(--a-text-2)] hover:bg-[var(--a-panel-2)] hover:text-[var(--a-text)]",
        ].join(" ")}
      >
        <Icon size={16} className="shrink-0" aria-hidden />
        <span className="whitespace-nowrap">{label}</span>
        {b && b.n > 0 ? (
          <span
            className="ml-auto min-w-[18px] rounded-full px-1.5 text-center text-[11px] font-semibold tabular-nums text-white"
            style={{ background: b.tone === "bad" ? "var(--a-red)" : "var(--a-blue)" }}
          >
            {b.n}
          </span>
        ) : null}
      </Link>
    );
  };

  if (horizontal) {
    return (
      <nav aria-label="Navigation admin" className="flex gap-1 overflow-x-auto">
        {GROUPS.flatMap((g) => g.items).map(link)}
      </nav>
    );
  }
  return (
    <nav aria-label="Navigation admin" className="space-y-4">
      {GROUPS.map((g, i) => (
        <div key={i} className="space-y-0.5">
          {g.label ? <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--a-text-3)]">{g.label}</p> : null}
          {g.items.map(link)}
        </div>
      ))}
    </nav>
  );
}

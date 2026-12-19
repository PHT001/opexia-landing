"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LayoutGrid, Receipt } from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "Suivi des sites", icon: LayoutGrid, soon: false },
  { href: "/admin/contenus", label: "Contenus", icon: FileText, soon: true },
  { href: "/admin/facturation", label: "Facturation", icon: Receipt, soon: true },
];

export function AdminNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  const horizontal = orientation === "horizontal";
  return (
    <nav aria-label="Navigation admin" className={horizontal ? "flex gap-1 overflow-x-auto" : "space-y-0.5"}>
      {ITEMS.map(({ href, label, icon: Icon, soon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={[
              "group flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors",
              active
                ? "bg-[var(--a-blue-soft)] font-medium text-[var(--a-blue)]"
                : "text-[var(--a-text-2)] hover:bg-[var(--a-panel-2)] hover:text-[var(--a-text)]",
            ].join(" ")}
          >
            <Icon size={16} aria-hidden />
            <span>{label}</span>
            {soon && (
              <span className="ml-auto rounded-full border border-[var(--a-border)] px-1.5 py-px text-[10.5px] font-medium text-[var(--a-text-3)]">
                bientôt
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

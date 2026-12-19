import type { Metadata } from "next";
import { ClientChip, PlannedHeader } from "@/components/admin/Planned";
import { CLIENT_SITES } from "@/lib/admin/clients";

export const metadata: Metadata = { title: "Contenus" };

export default function ContenusPage() {
  return (
    <div>
      <PlannedHeader
        step={2}
        title="Contenus"
        intro="Modifier les textes et les photos de chaque site sans toucher au code. Pas encore construit : voici la structure prévue."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {CLIENT_SITES.map((site, i) => (
          <div
            key={site.slug}
            className="admin-rise rounded-2xl border border-dashed border-[var(--a-border-strong)] bg-[var(--a-panel)] p-5"
            style={{ animationDelay: `${60 + i * 60}ms` }}
          >
            <ClientChip site={site} />
            <ul className="mt-4 space-y-1.5">
              {site.content.plannedSections.map((s) => (
                <li
                  key={s}
                  className="flex items-center justify-between rounded-lg bg-[var(--a-panel-2)] px-3 py-2 text-[13px] text-[var(--a-text-2)]"
                >
                  {s}
                  <span className="text-[11px] text-[var(--a-text-3)]">textes · photos</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

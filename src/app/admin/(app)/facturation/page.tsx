import type { Metadata } from "next";
import { ClientChip, PlannedHeader } from "@/components/admin/Planned";
import { CLIENT_SITES } from "@/lib/admin/clients";

export const metadata: Metadata = { title: "Facturation" };

const COLUMNS = ["Abonnement", "Factures", "Notes"];

export default function FacturationPage() {
  return (
    <div>
      <PlannedHeader
        step={3}
        title="Facturation"
        intro="Abonnement de chaque client, factures émises et notes internes. Pas encore construit : aucune donnée n'est affichée tant que la source n'est pas branchée."
      />
      <div className="admin-rise overflow-hidden rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] shadow-[var(--a-shadow)]">
        <div className="hidden grid-cols-[1.4fr_1fr_1fr_1fr] gap-4 border-b border-[var(--a-border)] px-5 py-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--a-text-3)] md:grid">
          <span>Client</span>
          {COLUMNS.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        {CLIENT_SITES.map((site) => (
          <div
            key={site.slug}
            className="grid grid-cols-1 gap-3 border-b border-[var(--a-border)] px-5 py-4 last:border-0 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:items-center md:gap-4"
          >
            <ClientChip site={site} />
            {COLUMNS.map((c) => (
              <div key={c} className="flex items-center justify-between md:block">
                <span className="text-[12px] text-[var(--a-text-3)] md:hidden">{c}</span>
                <span className="rounded-full bg-[var(--a-panel-2)] px-2 py-0.5 text-[12px] text-[var(--a-text-3)]">
                  non branché
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

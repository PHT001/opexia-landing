import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { NewClientButton } from "@/components/admin/forms/ClientForms";
import { Badge, Card, EmptyState, PageHeader, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { invoiceTotals, isOverdue, loadDb } from "@/lib/admin/db";
import { euro } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Clients" };
export const dynamic = "force-dynamic";

const STATUS = { actif: { label: "Actif", tone: "ok" }, prospect: { label: "Prospect", tone: "blue" }, ancien: { label: "Ancien", tone: "muted" } } as const;

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const sites = CLIENT_SITES.map((s) => ({ slug: s.slug, name: s.name }));
  if (!isStoreConfigured()) return (<><PageHeader eyebrow="Clients" title="Clients" /><StoreMissing /></>);
  const db = await loadDb();
  const { statut } = await searchParams;
  const filter = statut === "prospect" || statut === "ancien" || statut === "actif" ? statut : "";
  const list = db.clients.filter((c) => !filter || c.status === filter).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const count = (s: string) => db.clients.filter((c) => c.status === s).length;

  return (
    <div>
      <PageHeader eyebrow="Clients" title="Clients" intro="Fiches clients, contacts et notes. Données privées, stockées hors du dépôt." actions={<NewClientButton sites={sites} />} />
      <Tabs
        active={filter ? `/admin/clients?statut=${filter}` : "/admin/clients"}
        items={[
          { href: "/admin/clients", label: "Tous", count: db.clients.length },
          { href: "/admin/clients?statut=actif", label: "Actifs", count: count("actif") },
          { href: "/admin/clients?statut=prospect", label: "Prospects", count: count("prospect") },
          { href: "/admin/clients?statut=ancien", label: "Anciens", count: count("ancien") },
        ]}
      />
      <Card pad={false}>
        {list.length ? (
          <ul className="divide-y divide-[var(--a-border)]">
            {list.map((c) => {
              const site = CLIENT_SITES.find((s) => s.slug === c.siteSlug);
              const due = db.invoices.filter((i) => i.clientId === c.id && isOverdue(i)).reduce((a, i) => a + invoiceTotals(i).ttc, 0);
              const st = STATUS[c.status];
              return (
                <li key={c.id}>
                  <Link href={`/admin/clients/${c.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--a-panel-2)] sm:px-5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--a-blue-soft)] text-[13px] font-semibold text-[var(--a-blue)]">
                      {c.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{c.name}</span>
                      <span className="block truncate text-[12.5px] text-[var(--a-text-3)]">
                        {[c.company, site?.domain, c.email].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </span>
                    {due ? <Badge tone="bad">{euro(due)} impayé</Badge> : null}
                    <Badge tone={st.tone}>{st.label}</Badge>
                    <ChevronRight size={16} className="shrink-0 text-[var(--a-text-3)]" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={Users}
            title={filter ? "Aucun client dans cette catégorie" : "Aucun client pour l'instant"}
            text="Crée la première fiche : coordonnées, site lié, contacts et notes."
            action={<NewClientButton sites={sites} />}
          />
        )}
      </Card>
    </div>
  );
}

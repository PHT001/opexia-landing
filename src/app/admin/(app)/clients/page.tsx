import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Globe, Mail, Users } from "lucide-react";
import { NewClientButton } from "@/components/admin/forms/ClientForms";
import { Badge, Card, EmptyState, PageHeader, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { invoiceTotals, isOverdue, loadDb, monthlyRecurringCents } from "@/lib/admin/db";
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
      {list.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {list.map((c, idx) => {
            const site = CLIENT_SITES.find((s) => s.slug === c.siteSlug);
            const due = db.invoices.filter((i) => i.clientId === c.id && isOverdue(i)).reduce((a, i) => a + invoiceTotals(i).ttc, 0);
            const st = STATUS[c.status];
            const rec = monthlyRecurringCents(db.subscriptions.filter((s) => s.clientId === c.id));
            const initials = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
            return (
              <li key={c.id} className="admin-rise" style={{ animationDelay: `${idx * 40}ms` }}>
                <Link
                  href={`/admin/clients/${c.id}`}
                  className="group flex h-full flex-col rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] p-4 shadow-[var(--a-shadow)] transition hover:-translate-y-0.5 hover:border-[var(--a-border-strong)] sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    {site ? (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--a-border)]" style={{ background: site.logoBg }}>
                        <Image src={site.logo} alt={`Logo ${c.name}`} width={48} height={48} unoptimized className={site.slug === "cedim" ? "h-auto w-10 object-contain" : "h-12 w-12 object-cover"} />
                      </span>
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--a-blue-soft)] text-[15px] font-semibold tracking-tight text-[var(--a-blue)]">{initials}</span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold tracking-tight">{c.name}</span>
                      <span className="block truncate text-[12.5px] text-[var(--a-text-3)]">{c.company || site?.tagline || "—"}</span>
                    </span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <dl className="mt-4 space-y-1.5 text-[12.5px]">
                    <div className="flex items-center gap-2 text-[var(--a-text-2)]"><Globe size={13} className="shrink-0 text-[var(--a-text-3)]" aria-hidden /><span className="truncate">{site?.domain || "Pas de site lié"}</span></div>
                    <div className="flex items-center gap-2 text-[var(--a-text-2)]"><Mail size={13} className="shrink-0 text-[var(--a-text-3)]" aria-hidden /><span className="truncate">{c.email || "E-mail non renseigné"}</span></div>
                  </dl>
                  <div className="mt-4 flex items-end justify-between gap-2 border-t border-[var(--a-border)] pt-3">
                    <span>
                      <span className="block text-[11.5px] text-[var(--a-text-3)]">Récurrent</span>
                      <span className="text-[17px] font-semibold tabular-nums tracking-tight">{rec ? euro(rec) : "—"}</span>
                      {rec ? <span className="text-[12px] text-[var(--a-text-3)]"> / mois</span> : <span className="ml-1 text-[12px] text-[var(--a-text-3)]">sans abonnement</span>}
                    </span>
                    {due ? <Badge tone="bad">{euro(due)} impayé</Badge> : <ChevronRight size={16} className="mb-1 shrink-0 text-[var(--a-text-3)] transition group-hover:translate-x-0.5" aria-hidden />}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card>
          <EmptyState
            icon={Users}
            title={filter ? "Aucun client dans cette catégorie" : "Aucun client pour l'instant"}
            text="Crée la première fiche : coordonnées, site lié, contacts et notes."
            action={<NewClientButton sites={sites} />}
          />
        </Card>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ChevronRight, Hourglass, Receipt, Repeat, Wallet } from "lucide-react";
import { InvoiceButton, SubscriptionButton, SubscriptionDelete, SubscriptionInvoice } from "@/components/admin/forms/BillingForms";
import { Badge, Card, EmptyState, PageHeader, Stat, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { invoiceTotals, isOverdue, loadDb, monthlyRecurringCents, today } from "@/lib/admin/db";
import { euro, fmtDay } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Facturation" };
export const dynamic = "force-dynamic";

const INV = { brouillon: ["Brouillon", "muted"], envoyee: ["Envoyée", "blue"], payee: ["Payée", "ok"], annulee: ["Annulée", "muted"] } as const;

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  if (!isStoreConfigured()) return (<><PageHeader eyebrow="Clients" title="Facturation" /><StoreMissing /></>);
  const db = await loadDb();
  const { vue } = await searchParams;
  const view = vue === "abonnements" || vue === "impayes" ? vue : "factures";
  const t = today();
  const clients = db.clients.map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const cName = (id: string) => db.clients.find((c) => c.id === id)?.name ?? "Client supprimé";

  const overdue = db.invoices.filter((i) => isOverdue(i, t));
  const pending = db.invoices.filter((i) => i.status === "envoyee");
  const sum = (l: typeof db.invoices) => l.reduce((a, i) => a + invoiceTotals(i).ttc, 0);
  const year = t.slice(0, 4);
  const paidYear = sum(db.invoices.filter((i) => i.status === "payee" && i.paidAt.startsWith(year)));
  const mrr = monthlyRecurringCents(db.subscriptions);

  const invoices = (view === "impayes" ? overdue : db.invoices).slice().sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.createdAt.localeCompare(a.createdAt));

  return (
    <div>
      <PageHeader
        eyebrow="Clients"
        title="Facturation"
        intro="Abonnements, factures et suivi des paiements. Une facture émise reçoit son numéro définitif et ne se supprime plus."
        actions={view === "abonnements" ? <SubscriptionButton clients={clients} today={t} /> : <InvoiceButton clients={clients} defaultVat={db.settings.defaultVatRate} today={t} />}
      />
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat icon={Hourglass} label="À encaisser" value={euro(sum(pending))} hint={`${pending.length} facture(s) envoyée(s)`} tone="blue" />
        <Stat icon={AlertTriangle} label="Impayés" value={euro(sum(overdue))} hint={overdue.length ? `${overdue.length} en retard` : "Aucun retard"} tone={overdue.length ? "bad" : "ok"} delay={50} />
        <Stat icon={Wallet} label={`Encaissé ${year}`} value={euro(paidYear)} hint="Factures payées (TTC)" delay={100} />
        <Stat icon={Repeat} label="Récurrent mensuel" value={euro(mrr)} hint={`${db.subscriptions.filter((s) => s.status === "actif").length} abonnement(s) actif(s), HT`} delay={150} />
      </section>
      <Tabs
        active={view === "factures" ? "/admin/facturation" : `/admin/facturation?vue=${view}`}
        items={[
          { href: "/admin/facturation", label: "Factures", count: db.invoices.length },
          { href: "/admin/facturation?vue=impayes", label: "Impayés", count: overdue.length },
          { href: "/admin/facturation?vue=abonnements", label: "Abonnements", count: db.subscriptions.length },
        ]}
      />

      {view === "abonnements" ? (
        <Card pad={false}>
          {db.subscriptions.length ? (
            <ul className="divide-y divide-[var(--a-border)]">
              {db.subscriptions.map((s) => {
                const period = s.period === "mensuel" ? t.slice(0, 7) : t.slice(0, 4);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--a-blue-soft)] text-[var(--a-blue)]"><Repeat size={15} aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{s.label}</span>
                      <span className="block truncate text-[12.5px] text-[var(--a-text-3)]">{cName(s.clientId)} · depuis le {fmtDay(s.startDate)}{s.lastInvoicedPeriod === period ? " · période facturée" : ""}</span>
                    </span>
                    <span className="text-[13.5px] font-medium tabular-nums">{euro(s.amountCents)} HT / {s.period === "mensuel" ? "mois" : "an"}</span>
                    <Badge tone={s.status === "actif" ? "ok" : s.status === "suspendu" ? "warn" : "muted"}>{s.status === "actif" ? "Actif" : s.status === "suspendu" ? "Suspendu" : "Terminé"}</Badge>
                    <span className="flex items-center gap-0.5">
                      {s.status === "actif" && s.lastInvoicedPeriod !== period ? <SubscriptionInvoice id={s.id} /> : null}
                      <SubscriptionButton sub={s} clients={clients} today={t} />
                      <SubscriptionDelete id={s.id} />
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={Repeat} title="Aucun abonnement" text="Hébergement, maintenance, référencement… Un clic crée ensuite la facture de chaque période." action={<SubscriptionButton clients={clients} today={t} />} />
          )}
        </Card>
      ) : (
        <Card pad={false}>
          {invoices.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[13.5px]">
                <thead>
                  <tr className="border-b border-[var(--a-border)] text-left text-[12px] text-[var(--a-text-3)]">
                    <th className="px-5 py-2.5 font-medium">Numéro</th>
                    <th className="px-3 py-2.5 font-medium">Client</th>
                    <th className="px-3 py-2.5 font-medium">Émise</th>
                    <th className="px-3 py-2.5 font-medium">Échéance</th>
                    <th className="px-3 py-2.5 text-right font-medium">Total TTC</th>
                    <th className="px-3 py-2.5 font-medium">Statut</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--a-border)]">
                  {invoices.map((i) => {
                    const st = isOverdue(i, t) ? (["En retard", "bad"] as const) : INV[i.status];
                    return (
                      <tr key={i.id} className="transition-colors hover:bg-[var(--a-panel-2)]">
                        <td className="px-5 py-2.5"><Link href={`/admin/facturation/${i.id}`} className="font-medium hover:text-[var(--a-blue)]">{i.number || "Brouillon"}</Link></td>
                        <td className="max-w-[200px] truncate px-3 py-2.5">{cName(i.clientId)}</td>
                        <td className="px-3 py-2.5 text-[var(--a-text-2)]">{fmtDay(i.issueDate)}</td>
                        <td className="px-3 py-2.5 text-[var(--a-text-2)]">{fmtDay(i.dueDate)}</td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums">{euro(invoiceTotals(i).ttc)}</td>
                        <td className="px-3 py-2.5"><Badge tone={st[1]}>{st[0]}</Badge></td>
                        <td className="pr-4"><Link href={`/admin/facturation/${i.id}`} aria-label="Ouvrir"><ChevronRight size={16} className="text-[var(--a-text-3)]" /></Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Receipt} title={view === "impayes" ? "Aucun impayé" : "Aucune facture"} text={view === "impayes" ? "Toutes les factures envoyées sont dans les délais." : "Crée un brouillon, vérifie-le, puis émets-le : le numéro est attribué à l'émission."} action={view === "impayes" ? undefined : <InvoiceButton clients={clients} defaultVat={db.settings.defaultVatRate} today={t} />} />
          )}
        </Card>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Inbox,
  Receipt,
  Wallet,
} from "lucide-react";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { Badge, Card, EmptyState, PageHeader, Stat, StoreMissing, TONE } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { type Db, emptyDb, invoiceTotals, isOverdue, loadDb, monthlyRecurringCents, today } from "@/lib/admin/db";
import { euro, fmtDateTime, fmtDay, fmtTime, relDays } from "@/lib/admin/format";
import { checkAll } from "@/lib/admin/monitor";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Vue d'ensemble" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Alert = { tone: "bad" | "warn"; title: string; detail: string; href: string };

export default async function Overview() {
  const storeOk = isStoreConfigured();
  const [statuses, db] = await Promise.all([
    checkAll(CLIENT_SITES),
    storeOk ? loadDb().catch(() => null) : Promise.resolve(null),
  ]);
  const data: Db = db ?? emptyDb();
  const t = today();
  const nameOf = (slug: string) => CLIENT_SITES.find((c) => c.slug === slug)?.name ?? slug;
  const clientName = (id: string) => data.clients.find((c) => c.id === id)?.name ?? "—";

  const alerts: Alert[] = [];
  for (const s of statuses) {
    const n = nameOf(s.slug);
    if (!s.uptime.ok || !s.uptime.data.up)
      alerts.push({ tone: "bad", title: `${n} : site injoignable`, detail: s.uptime.ok ? `Code HTTP ${s.uptime.data.status}` : s.uptime.error, href: "/admin/sites" });
    else if (s.uptime.data.ms > 2500)
      alerts.push({ tone: "warn", title: `${n} : site lent`, detail: `${s.uptime.data.ms} ms pour la page d'accueil`, href: "/admin/sites" });
    if (s.domain.ok && s.domain.data.daysLeft <= 60)
      alerts.push({ tone: s.domain.data.daysLeft <= 21 ? "bad" : "warn", title: `${n} : domaine à renouveler`, detail: `Échéance ${relDays(s.domain.data.daysLeft)}`, href: "/admin/domaines" });
    if (s.ssl.ok && s.ssl.data.daysLeft <= 14)
      alerts.push({ tone: s.ssl.data.daysLeft <= 3 ? "bad" : "warn", title: `${n} : certificat SSL proche de l'expiration`, detail: `${s.ssl.data.daysLeft} j restants`, href: "/admin/domaines" });
    if (s.deploy.ok && s.deploy.data.state === "ERROR")
      alerts.push({ tone: "bad", title: `${n} : dernier déploiement en erreur`, detail: fmtDateTime(s.deploy.data.createdAt), href: "/admin/sites" });
  }
  const overdue = data.invoices.filter((i) => isOverdue(i, t));
  const overdueCents = overdue.reduce((a, i) => a + invoiceTotals(i).ttc, 0);
  if (overdue.length)
    alerts.push({ tone: "bad", title: `${overdue.length} facture(s) impayée(s)`, detail: `${euro(overdueCents)} TTC en retard de paiement`, href: "/admin/facturation" });
  const openTasks = data.tasks.filter((x) => x.status !== "fait");
  const lateTasks = openTasks.filter((x) => x.dueDate && x.dueDate < t);
  const todayTasks = openTasks.filter((x) => x.dueDate === t);
  if (lateTasks.length) alerts.push({ tone: "bad", title: `${lateTasks.length} tâche(s) en retard`, detail: lateTasks.slice(0, 2).map((x) => x.title).join(" · "), href: "/admin/taches" });
  if (todayTasks.length) alerts.push({ tone: "warn", title: `${todayTasks.length} tâche(s) pour aujourd'hui`, detail: todayTasks.slice(0, 2).map((x) => x.title).join(" · "), href: "/admin/taches" });
  const newReq = data.requests.filter((r) => r.status === "nouvelle");
  if (newReq.length) alerts.push({ tone: "warn", title: `${newReq.length} demande(s) non traitée(s)`, detail: newReq.slice(0, 2).map((r) => r.subject).join(" · "), href: "/admin/demandes" });
  alerts.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "bad" ? -1 : 1));

  const up = statuses.filter((s) => s.uptime.ok && s.uptime.data.up).length;
  const month = t.slice(0, 7);
  const paidMonth = data.invoices.filter((i) => i.status === "payee" && i.paidAt.startsWith(month)).reduce((a, i) => a + invoiceTotals(i).ttc, 0);
  const mrr = monthlyRecurringCents(data.subscriptions);
  const nextTasks = [...openTasks].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")).slice(0, 5);

  return (
    <div>
      <PageHeader
        eyebrow="Pilotage"
        title="Vue d'ensemble"
        intro={<>Alertes et priorités du jour · sites vérifiés à {fmtTime(statuses[0]?.checkedAt ?? new Date().toISOString())}</>}
        actions={<RefreshButton />}
      />

      <section aria-label="Indicateurs" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat icon={Activity} label="Sites en ligne" value={`${up}/${statuses.length}`} hint={up === statuses.length ? "Tous répondent" : "Au moins un site ne répond pas"} tone={up === statuses.length ? "ok" : "bad"} />
        <Stat icon={Receipt} label="Impayés" value={euro(overdueCents)} hint={overdue.length ? `${overdue.length} facture(s) en retard` : "Aucun retard"} tone={overdue.length ? "bad" : "ok"} delay={50} />
        <Stat icon={CheckSquare} label="Tâches ouvertes" value={String(openTasks.length)} hint={lateTasks.length ? `${lateTasks.length} en retard` : "Aucune en retard"} tone={lateTasks.length ? "bad" : "muted"} delay={100} />
        <Stat icon={Wallet} label="Encaissé ce mois" value={euro(paidMonth)} hint={mrr ? `Récurrent : ${euro(mrr)} HT / mois` : "Aucun abonnement actif"} tone="blue" delay={150} />
      </section>

      {!storeOk ? (
        <div className="mb-6">
          <StoreMissing />
        </div>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-5 lg:gap-5">
        <Card title="Alertes" className="lg:col-span-3" pad={false} action={<Badge tone={alerts.length ? "bad" : "ok"}>{alerts.length || "RAS"}</Badge>}>
          {alerts.length ? (
            <ul className="divide-y divide-[var(--a-border)]">
              {alerts.map((a, i) => (
                <li key={i}>
                  <Link href={a.href} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--a-panel-2)] sm:px-5">
                    <span className="mt-0.5 shrink-0" style={{ color: TONE[a.tone].fg }}>
                      <AlertTriangle size={16} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium">{a.title}</span>
                      <span className="block truncate text-[12.5px] text-[var(--a-text-3)]">{a.detail}</span>
                    </span>
                    <ArrowRight size={15} className="mt-0.5 shrink-0 text-[var(--a-text-3)]" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckCircle2} title="Rien à signaler" text="Sites en ligne, aucun domaine proche de l'échéance, aucun impayé ni retard." />
          )}
        </Card>

        <Card title="Prochaines tâches" className="lg:col-span-2" pad={false} action={<Link href="/admin/taches" className="text-[12.5px] font-medium text-[var(--a-blue)]">Tout voir</Link>}>
          {nextTasks.length ? (
            <ul className="divide-y divide-[var(--a-border)]">
              {nextTasks.map((x) => (
                <li key={x.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px]">{x.title}</span>
                    <span className="block truncate text-[12px] text-[var(--a-text-3)]">
                      {x.clientId ? clientName(x.clientId) : x.siteSlug ? nameOf(x.siteSlug) : x.kind === "intervention" ? "Intervention" : "Tâche"}
                    </span>
                  </span>
                  {x.dueDate ? <Badge tone={x.dueDate < t ? "bad" : x.dueDate === t ? "warn" : "muted"}>{fmtDay(x.dueDate)}</Badge> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckSquare} title="Aucune tâche ouverte" action={<Link href="/admin/taches" className="text-[13px] font-medium text-[var(--a-blue)]">Ajouter une tâche</Link>} />
          )}
        </Card>

        <Card title="Dernières demandes" className="lg:col-span-3" pad={false} action={<Link href="/admin/demandes" className="text-[12.5px] font-medium text-[var(--a-blue)]">Tout voir</Link>}>
          {data.requests.length ? (
            <ul className="divide-y divide-[var(--a-border)]">
              {[...data.requests].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)).slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px]">{r.subject}</span>
                    <span className="block truncate text-[12px] text-[var(--a-text-3)]">{r.name} · {fmtDay(r.receivedAt)}</span>
                  </span>
                  {r.status === "nouvelle" ? <Badge tone="blue">Nouvelle</Badge> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Inbox} title="Aucune demande enregistrée" />
          )}
        </Card>

        <Card title="Activité récente" className="lg:col-span-2" pad={false}>
          {data.audit.length ? (
            <ul className="divide-y divide-[var(--a-border)]">
              {data.audit.slice(0, 6).map((e, i) => (
                <li key={i} className="px-4 py-2.5 sm:px-5">
                  <span className="block truncate text-[13px]">{e.detail}</span>
                  <span className="block text-[11.5px] text-[var(--a-text-3)]">{fmtDateTime(e.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Activity} title="Pas encore d'activité" />
          )}
        </Card>
      </div>
    </div>
  );
}

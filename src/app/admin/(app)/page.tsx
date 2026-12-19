import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Inbox,
  Repeat,
  Scale,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { CashflowChart, type MonthPoint } from "@/components/admin/charts";
import { btn } from "@/components/admin/kit/styles";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { Badge, Card, EmptyState, PageHeader, Stat, StoreMissing, TONE } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { type Db, type ExpenseCategory, emptyDb, invoiceTotals, isOverdue, loadDb, monthlyRecurringCents, today } from "@/lib/admin/db";
import { euro, fmtDateTime, fmtDay, fmtTime, relDays } from "@/lib/admin/format";
import { checkAll } from "@/lib/admin/monitor";
import { isStoreConfigured } from "@/lib/admin/store";
import { CATEGORY_LABEL, MONTHS_FR, MONTHS_SHORT, monthFlows, monthlyRecurringExpenses, rangeFlows, shiftMonth, totals, ym } from "@/lib/admin/treasury";

const usdFmt = (c: number) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "USD" });
/** Ordre catégoriel fixe (palette validée, clair/sombre lisibles) */
const CAT_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#6a4ce2", "#8a94a6"];

export const metadata: Metadata = { title: "Tableau de bord" };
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
  const mrr = monthlyRecurringCents(data.subscriptions);
  const nextTasks = [...openTasks].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")).slice(0, 5);

  // ── Finances ──
  const cy = Number(t.slice(0, 4));
  const cm = Number(t.slice(5, 7));
  const window12 = rangeFlows(data, shiftMonth(cy, cm, -9), 12, t);
  const cur = window12.find((w) => w.y === cy && w.m === cm)!;
  const curIn = cur.flows.filter((f) => f.kind === "in" && f.currency === "EUR");
  const cashedMonth = curIn.filter((f) => f.status === "realise").reduce((a, f) => a + f.cents, 0);
  const ytdFlows = rangeFlows(data, { y: cy, m: 1 }, cm, t).flatMap((w) => w.flows).filter((f) => f.date <= t);
  const ytd = totals(ytdFlows);
  const recOut = monthlyRecurringExpenses(data.expenses, t);
  const chart: MonthPoint[] = window12.map((w) => ({
    key: ym(w.y, w.m),
    label: MONTHS_SHORT[w.m - 1],
    full: `${MONTHS_FR[w.m - 1]} ${w.y}`,
    inEur: w.totals.inEur,
    outEur: w.totals.outEur,
    current: w.y === cy && w.m === cm,
    future: w.y * 12 + w.m > cy * 12 + cm,
  }));
  const byCat = new Map<ExpenseCategory, number>();
  for (const w of window12) for (const f of w.flows) if (f.kind === "out" && f.category && f.currency === "EUR") byCat.set(f.category, (byCat.get(f.category) ?? 0) + f.cents);
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const catTotal = cats.reduce((a, c) => a + c[1], 0);
  const horizon = new Date(`${t}T12:00:00Z`);
  horizon.setUTCDate(horizon.getUTCDate() + 31);
  const h = horizon.toISOString().slice(0, 10);
  const nxt = shiftMonth(cy, cm, 1);
  const upcoming = [...cur.flows, ...monthFlows(data, nxt.y, nxt.m, t)].filter((f) => f.date >= t && f.date <= h).slice(0, 8);
  const monthName = MONTHS_FR[cm - 1];

  return (
    <div>
      <PageHeader
        eyebrow="Pilotage"
        title="Tableau de bord"
        intro={<><span className="capitalize">{monthName}</span> {cy} · sites vérifiés à {fmtTime(statuses[0]?.checkedAt ?? new Date().toISOString())}</>}
        actions={<><Link href="/admin/calendrier" className={btn.ghost}><CalendarDays size={14} aria-hidden />Calendrier</Link><RefreshButton /></>}
      />

      <section aria-label="Indicateurs financiers" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        <Stat icon={ArrowDownLeft} label={`Revenus ${monthName}`} value={euro(cur.totals.inEur)} hint={cashedMonth === cur.totals.inEur ? "Tout est encaissé" : `dont ${euro(cashedMonth)} encaissé`} tone="ok" />
        <Stat icon={ArrowUpRight} label={`Dépenses ${monthName}`} value={euro(cur.totals.outEur)} hint={cur.totals.outUsd ? `+ ${usdFmt(cur.totals.outUsd)}` : `${cur.flows.filter((f) => f.kind === "out").length} sortie(s)`} tone="bad" delay={40} />
        <Stat icon={Scale} label="Marge du mois" value={euro(cur.totals.net)} hint={cur.totals.inEur ? `${Math.round((cur.totals.net / cur.totals.inEur) * 100)} % des revenus` : "Revenus − dépenses"} tone={cur.totals.net >= 0 ? "ok" : "bad"} delay={80} />
        <Stat icon={TrendingUp} label={`Cumul ${cy}`} value={euro(ytd.net)} hint={`${euro(ytd.inEur)} − ${euro(ytd.outEur)}`} tone={ytd.net >= 0 ? "blue" : "bad"} delay={120} />
        <div className="col-span-2 lg:col-span-1">
          <Stat icon={Repeat} label="Récurrent mensuel" value={euro(mrr - recOut.eur)} hint={`${euro(mrr)} entrant · ${euro(recOut.eur)} fixe`} tone="blue" delay={160} />
        </div>
      </section>

      {!storeOk ? (
        <div className="mb-6">
          <StoreMissing />
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-5 lg:gap-5">
        <Card title="Revenus et dépenses · 12 mois" className="lg:col-span-3" action={<Link href="/admin/calendrier" className="text-[12.5px] font-medium text-[var(--a-blue)]">Détail</Link>}>
          <CashflowChart data={chart} />
        </Card>

        <Card title="Répartition des dépenses" className="lg:col-span-2" action={<span className="text-[12px] text-[var(--a-text-3)]">12 mois · {euro(catTotal)}</span>}>
          {cats.length ? (
            <ul className="space-y-3.5">
              {cats.map(([c, v], i) => (
                <li key={c}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} />{CATEGORY_LABEL[c]}</span>
                    <span className="tabular-nums"><span className="font-medium">{euro(v)}</span> <span className="text-[var(--a-text-3)]">· {Math.round((v / catTotal) * 100)} %</span></span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--a-panel-2)]">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(2, (v / catTotal) * 100)}%`, background: CAT_COLORS[i % CAT_COLORS.length] }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Wallet} title="Aucune dépense enregistrée" action={<Link href="/admin/calendrier?vue=depenses" className="text-[13px] font-medium text-[var(--a-blue)]">Ajouter mes dépenses</Link>} />
          )}
        </Card>

        <Card title="Prochaines entrées et sorties" className="lg:col-span-3" pad={false} action={<span className="text-[12px] text-[var(--a-text-3)]">31 prochains jours</span>}>
          {upcoming.length ? (
            <ul className="divide-y divide-[var(--a-border)]">
              {upcoming.map((f) => (
                <li key={f.key}>
                  <Link href={f.href} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--a-panel-2)] sm:px-5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ color: f.kind === "in" ? "var(--a-green)" : "var(--a-red)", background: f.kind === "in" ? "var(--a-green-soft)" : "var(--a-red-soft)" }}>
                      {f.kind === "in" ? <ArrowDownLeft size={15} aria-hidden /> : <ArrowUpRight size={15} aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium">{f.label}</span>
                      <span className="block truncate text-[12px] text-[var(--a-text-3)]">{fmtDay(f.date)} · {f.detail}</span>
                    </span>
                    <span className="shrink-0 text-[13.5px] font-semibold tabular-nums" style={{ color: f.kind === "in" ? "var(--a-green)" : "var(--a-red)" }}>
                      {f.kind === "in" ? "+" : "−"}{f.currency === "USD" ? usdFmt(f.cents) : euro(f.cents)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarDays} title="Rien de prévu sur 31 jours" />
          )}
        </Card>

        <Card title="Alertes" className="lg:col-span-2" pad={false} action={<Badge tone={alerts.length ? "bad" : "ok"}>{alerts.length || "RAS"}</Badge>}>
          <div className="grid grid-cols-3 divide-x divide-[var(--a-border)] border-b border-[var(--a-border)] text-center">
            <Link href="/admin/sites" className="px-2 py-2.5 hover:bg-[var(--a-panel-2)]">
              <span className="block text-[15px] font-semibold tabular-nums" style={{ color: up === statuses.length ? "var(--a-green)" : "var(--a-red)" }}>{up}/{statuses.length}</span>
              <span className="block text-[11.5px] text-[var(--a-text-3)]">Sites en ligne</span>
            </Link>
            <Link href="/admin/facturation?vue=impayes" className="px-2 py-2.5 hover:bg-[var(--a-panel-2)]">
              <span className="block text-[15px] font-semibold tabular-nums" style={{ color: overdue.length ? "var(--a-red)" : "var(--a-text)" }}>{euro(overdueCents)}</span>
              <span className="block text-[11.5px] text-[var(--a-text-3)]">Impayés</span>
            </Link>
            <Link href="/admin/taches" className="px-2 py-2.5 hover:bg-[var(--a-panel-2)]">
              <span className="block text-[15px] font-semibold tabular-nums" style={{ color: lateTasks.length ? "var(--a-red)" : "var(--a-text)" }}>{openTasks.length}</span>
              <span className="block text-[11.5px] text-[var(--a-text-3)]">Tâches ouvertes</span>
            </Link>
          </div>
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

      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:mt-5 lg:grid-cols-3 lg:gap-5">
        <Card title="Prochaines tâches" pad={false} action={<Link href="/admin/taches" className="text-[12.5px] font-medium text-[var(--a-blue)]">Tout voir</Link>}>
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

        <Card title="Dernières demandes" pad={false} action={<Link href="/admin/demandes" className="text-[12.5px] font-medium text-[var(--a-blue)]">Tout voir</Link>}>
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

        <Card title="Activité récente" pad={false}>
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

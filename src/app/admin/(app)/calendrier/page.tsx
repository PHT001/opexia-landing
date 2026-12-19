import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, FileCheck2, Receipt, Scale, Wallet } from "lucide-react";
import { ExpenseButton, ExpenseDelete } from "@/components/admin/forms/ExpenseForms";
import { Badge, Card, EmptyState, PageHeader, Stat, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { btn } from "@/components/admin/kit/styles";
import { VendorAvatar, VendorMark } from "@/components/admin/VendorAvatar";
import { type Expense, loadDb, today } from "@/lib/admin/db";
import { euro, fmtDay } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";
import {
  CATEGORY_LABEL,
  type Flow,
  MONTHS_FR,
  daysInMonth,
  monthFlows,
  monthlyRecurringExpenses,
  parseMonth,
  shiftMonth,
  totals,
  ym,
  ymd,
} from "@/lib/admin/treasury";

export const metadata: Metadata = { title: "Calendrier" };
export const dynamic = "force-dynamic";

const usd = (c: number) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "USD" });
const money = (f: { cents: number; currency: "EUR" | "USD" }) => (f.currency === "USD" ? usd(f.cents) : euro(f.cents));
const WEEK = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const STATUS_LABEL: Record<Flow["status"], string> = { realise: "", attendu: "attendu", prevu: "prévu" };

function whenLabel(e: Expense): string {
  if (e.frequency === "ponctuel") return `le ${fmtDay(e.date)}`;
  const day = e.day >= 29 ? `le ${e.day} (ou fin de mois)` : `le ${e.day}`;
  const until = e.endDate ? ` jusqu'au ${fmtDay(e.endDate)}` : "";
  if (e.frequency === "mensuel") return `${day} de chaque mois${until}`;
  return `chaque ${e.day} ${MONTHS_FR[e.month - 1]}${e.day > daysInMonth(2025, e.month) ? " (ou fin de mois)" : ""}${until}`;
}

function FlowChip({ f }: { f: Flow }) {
  const isIn = f.kind === "in";
  return (
    <Link
      href={f.href}
      title={`${f.label} · ${f.detail} · ${money(f)}`}
      className={`block truncate rounded-md px-1.5 py-[3px] text-[11.5px] font-medium leading-tight tabular-nums transition hover:brightness-95 ${f.status !== "realise" ? "border border-dashed" : ""}`}
      style={{
        color: isIn ? "var(--a-green)" : "var(--a-red)",
        background: isIn ? "var(--a-green-soft)" : "var(--a-red-soft)",
        borderColor: isIn ? "var(--a-green)" : "var(--a-red)",
      }}
    >
      <VendorMark name={f.label} />{isIn ? "+" : "−"}{money(f)} <span className="font-normal opacity-80">{f.label}</span>
    </Link>
  );
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ mois?: string; vue?: string }> }) {
  if (!isStoreConfigured()) return (<><PageHeader eyebrow="Pilotage" title="Calendrier" /><StoreMissing /></>);
  const db = await loadDb();
  const sp = await searchParams;
  const t = today();
  const view = sp.vue === "depenses" ? "depenses" : "calendrier";
  const { y, m } = parseMonth(sp.mois, t);
  const prev = shiftMonth(y, m, -1);
  const next = shiftMonth(y, m, 1);
  const flows = monthFlows(db, y, m, t);
  const tot = totals(flows);
  const nDays = daysInMonth(y, m);
  const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // lundi = 0
  const monthLabel = `${MONTHS_FR[m - 1]} ${y}`;
  const isCurrent = ym(y, m) === t.slice(0, 7);

  // solde cumulé du mois, jour par jour (euros)
  const byDay = new Map<number, Flow[]>();
  for (const f of flows) {
    const d = Number(f.date.slice(8, 10));
    byDay.set(d, [...(byDay.get(d) ?? []), f]);
  }
  const cumul: number[] = [];
  let run = 0;
  for (let d = 1; d <= nDays; d++) {
    for (const f of byDay.get(d) ?? []) if (f.currency === "EUR") run += f.kind === "in" ? f.cents : -f.cents;
    cumul[d] = run;
  }
  const rec = monthlyRecurringExpenses(db.expenses, t);
  const monthQ = (p: { y: number; m: number }) => `/admin/calendrier?mois=${ym(p.y, p.m)}`;

  const expenses = [...db.expenses].sort((a, b) => a.frequency.localeCompare(b.frequency) || a.day - b.day);

  return (
    <div>
      <PageHeader
        eyebrow="Pilotage"
        title="Calendrier de trésorerie"
        intro="Chaque entrée (vert) et chaque sortie (rouge) au bon jour, avec le solde cumulé du mois. Les dépenses récurrentes se répètent toutes seules."
        actions={<ExpenseButton today={t} />}
      />
      <Tabs
        active={view === "depenses" ? "/admin/calendrier?vue=depenses" : "/admin/calendrier"}
        items={[
          { href: "/admin/calendrier", label: "Calendrier" },
          { href: "/admin/calendrier?vue=depenses", label: "Dépenses", count: db.expenses.length },
        ]}
      />

      {view === "calendrier" ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <Link href={monthQ(prev)} className={btn.ghost} aria-label="Mois précédent"><ChevronLeft size={16} aria-hidden /></Link>
              <h2 className="min-w-[150px] text-center text-[18px] font-semibold capitalize tracking-tight">{monthLabel}</h2>
              <Link href={monthQ(next)} className={btn.ghost} aria-label="Mois suivant"><ChevronRight size={16} aria-hidden /></Link>
            </div>
            {!isCurrent ? <Link href="/admin/calendrier" className={btn.subtle}>Revenir au mois en cours</Link> : null}
          </div>

          <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <Stat icon={ArrowDownLeft} label="Entrées du mois" value={euro(tot.inEur)} hint={`${flows.filter((f) => f.kind === "in").length} mouvement(s)`} tone="ok" />
            <Stat icon={ArrowUpRight} label="Sorties du mois" value={euro(tot.outEur)} hint={tot.outUsd ? `+ ${usd(tot.outUsd)} en dollars` : `${flows.filter((f) => f.kind === "out").length} mouvement(s)`} tone="bad" delay={50} />
            <Stat icon={Scale} label="Solde du mois" value={euro(tot.net)} hint={tot.net >= 0 ? "Entrées − sorties" : "Plus de sorties que d'entrées"} tone={tot.net >= 0 ? "ok" : "bad"} delay={100} />
            <Stat icon={Wallet} label="Dépenses fixes / mois" value={euro(rec.eur)} hint={rec.usd ? `+ ${usd(rec.usd)} · moyenne` : "Moyenne, annuel ÷ 12"} delay={150} />
          </section>

          {/* Grille (tablette / ordinateur) */}
          <Card pad={false} className="mb-5 hidden md:block">
            <div className="grid grid-cols-7 border-b border-[var(--a-border)] text-[11.5px] font-medium uppercase tracking-[0.06em] text-[var(--a-text-3)]">
              {WEEK.map((w) => <div key={w} className="px-2.5 py-2">{w}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: firstDow }).map((_, i) => (
                <div key={`b${i}`} className="min-h-[112px] border-b border-r border-[var(--a-border)] bg-[var(--a-panel-2)]/40" />
              ))}
              {Array.from({ length: nDays }).map((_, i) => {
                const d = i + 1;
                const date = ymd(y, m, d);
                const list = byDay.get(d) ?? [];
                const isToday = date === t;
                const past = date < t;
                return (
                  <div key={d} className={`flex min-h-[112px] flex-col border-b border-r border-[var(--a-border)] p-1.5 ${(firstDow + i) % 7 === 6 ? "border-r-0" : ""}`}>
                    <div className="mb-1 flex items-center justify-between px-0.5">
                      <span
                        className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12.5px] tabular-nums ${isToday ? "bg-[var(--a-blue)] font-semibold text-white" : past ? "text-[var(--a-text-3)]" : "font-medium"}`}
                      >
                        {d}
                      </span>
                    </div>
                    <div className="flex-1 space-y-1">
                      {list.slice(0, 3).map((f) => <FlowChip key={f.key} f={f} />)}
                      {list.length > 3 ? <p className="px-1 text-[11px] text-[var(--a-text-3)]">+{list.length - 3} autre(s)</p> : null}
                    </div>
                    <p
                      className="mt-1 px-0.5 text-right text-[11px] tabular-nums"
                      style={{ color: cumul[d] < 0 ? "var(--a-red)" : cumul[d] > 0 ? "var(--a-text-2)" : "var(--a-text-3)" }}
                      title="Solde cumulé du mois à cette date"
                    >
                      {euro(cumul[d])}
                    </p>
                  </div>
                );
              })}
              {Array.from({ length: (7 - ((firstDow + nDays) % 7)) % 7 }).map((_, i) => (
                <div key={`a${i}`} className="min-h-[112px] border-b border-r border-[var(--a-border)] bg-[var(--a-panel-2)]/40 last:border-r-0" />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-[11.5px] text-[var(--a-text-3)]">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--a-green)]" />Entrée</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--a-red)]" />Sortie</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] border border-dashed border-[var(--a-text-3)]" />Prévu / attendu</span>
              <span>Chiffre en bas de case : solde cumulé du mois</span>
            </div>
          </Card>

          {/* Détail jour par jour (toutes tailles, seule vue sur mobile) */}
          <Card title="Jour par jour" pad={false} action={<span className="text-[12px] text-[var(--a-text-3)]">Solde cumulé</span>}>
            {flows.length ? (
              <ul className="divide-y divide-[var(--a-border)]">
                {[...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([d, list]) => {
                  const date = ymd(y, m, d);
                  return (
                    <li key={d} className="flex gap-3 px-4 py-3 sm:px-5">
                      <div className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl ${date === t ? "bg-[var(--a-blue)] text-white" : "bg-[var(--a-panel-2)]"}`}>
                        <span className="text-[15px] font-semibold leading-none tabular-nums">{d}</span>
                        <span className={`mt-0.5 text-[10px] uppercase ${date === t ? "text-white/80" : "text-[var(--a-text-3)]"}`}>{WEEK[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7]}</span>
                      </div>
                      <ul className="min-w-0 flex-1 space-y-1.5">
                        {list.map((f) => (
                          <li key={f.key} className="flex items-center gap-2.5">
                            <VendorAvatar name={f.label} kind={f.kind} />
                            <span className="min-w-0 flex-1">
                              <Link href={f.href} className="block truncate text-[13.5px] font-medium hover:underline">{f.label}</Link>
                              <span className="block truncate text-[12px] text-[var(--a-text-3)]">{f.detail}</span>
                            </span>
                            {STATUS_LABEL[f.status] ? <Badge tone="muted">{STATUS_LABEL[f.status]}</Badge> : null}
                            <span className="shrink-0 text-[13.5px] font-semibold tabular-nums" style={{ color: f.kind === "in" ? "var(--a-green)" : "var(--a-red)" }}>
                              {f.kind === "in" ? "+" : "−"}{money(f)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <span className="w-[84px] shrink-0 self-center text-right text-[13px] font-medium tabular-nums" style={{ color: cumul[d] < 0 ? "var(--a-red)" : "var(--a-text)" }}>
                        {euro(cumul[d])}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState icon={CalendarDays} title="Aucun mouvement ce mois-ci" text="Ajoute tes dépenses récurrentes : elles apparaîtront automatiquement chaque mois." action={<ExpenseButton today={t} label="Ajouter une dépense" />} />
            )}
          </Card>
          {tot.outUsd ? <p className="mt-3 text-[12px] text-[var(--a-text-3)]">Les montants en dollars sont affichés tels quels et ne sont pas comptés dans les soldes en euros (pas de taux inventé).</p> : null}
        </>
      ) : (
        <>
          <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
            <Stat icon={Wallet} label="Coût fixe mensuel" value={euro(rec.eur)} hint={rec.usd ? `+ ${usd(rec.usd)}` : "Mensuel + annuel ÷ 12"} tone="bad" />
            <Stat icon={Receipt} label="Coût fixe annuel" value={euro(rec.eur * 12)} hint="Projection sur 12 mois" delay={50} />
            <div className="col-span-2 lg:col-span-1"><Stat icon={FileCheck2} label="Avec preuve" value={`${db.expenses.filter((e) => e.source).length}/${db.expenses.length}`} hint="Facture ou reçu renseigné" tone={db.expenses.every((e) => e.source) ? "ok" : "warn"} delay={100} /></div>
          </section>
          <Card pad={false}>
            {expenses.length ? (
              <ul className="divide-y divide-[var(--a-border)]">
                {expenses.map((e) => {
                  const ended = e.endDate && e.endDate < t;
                  return (
                    <li key={e.id} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 gap-y-1 px-4 py-3 sm:flex sm:px-5">
                      <VendorAvatar name={e.label} kind="out" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="min-w-0 max-w-full break-words text-[14px] font-medium sm:truncate">{e.label}</span>
                          <Badge tone="muted">{CATEGORY_LABEL[e.category]}</Badge>
                          {ended ? <Badge tone="muted">Terminée</Badge> : null}
                        </span>
                        <span className="block truncate text-[12.5px] text-[var(--a-text-3)]">
                          {whenLabel(e)}{e.source ? ` · ${e.source}` : " · preuve non renseignée"}
                        </span>
                      </span>
                      <span className="text-[14px] font-semibold tabular-nums text-[var(--a-red)]">−{money({ cents: e.amountCents, currency: e.currency })}</span>
                      <span className="text-[12px] text-[var(--a-text-3)]">{e.frequency === "mensuel" ? "/ mois" : e.frequency === "annuel" ? "/ an" : "une fois"}</span>
                      <span className="col-span-4 flex items-center justify-end gap-1 sm:col-span-1">
                        <ExpenseButton expense={e} today={t} />
                        <ExpenseDelete id={e.id} label={e.label} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState icon={Receipt} title="Aucune dépense enregistrée" text="Montant, jour, fréquence et catégorie : la dépense se place toute seule dans le calendrier." action={<ExpenseButton today={t} label="Ajouter une dépense" />} />
            )}
          </Card>
        </>
      )}
    </div>
  );
}

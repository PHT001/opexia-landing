import type { Db, Expense, ExpenseCategory, Subscription } from "./db";

/**
 * Trésorerie : entrées (factures payées / attendues, abonnements à venir) et
 * sorties (dépenses récurrentes ou ponctuelles), jour par jour.
 * Fonctions pures, sans accès au stockage. Rien n'est inventé : une
 * entrée « prévue » ne vient que d'un abonnement actif non encore facturé.
 */

export type FlowStatus = "realise" | "attendu" | "prevu";
export type Flow = {
  key: string;
  date: string; // AAAA-MM-JJ
  kind: "in" | "out";
  label: string;
  detail: string;
  cents: number; // toujours positif
  currency: "EUR" | "USD";
  status: FlowStatus;
  category?: ExpenseCategory;
  href: string;
};

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  hebergement: "Hébergement",
  domaine: "Domaines",
  email: "E-mails",
  logiciel: "Logiciels",
  paiement: "Frais de paiement",
  marketing: "Marketing",
  autre: "Autre",
};

export const FREQ_LABEL = { mensuel: "Mensuel", annuel: "Annuel", ponctuel: "Ponctuel" } as const;

export const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const ym = (y: number, m: number) => `${y}-${pad(m)}`;

/** Jour d'échéance ramené au dernier jour du mois (29, 30, 31 → fin de mois). */
export function clampDay(y: number, m: number, d: number): string {
  return ymd(y, m, Math.min(Math.max(1, d), daysInMonth(y, m)));
}

export function parseMonth(v: string | undefined, fallback: string): { y: number; m: number } {
  const s = v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : fallback.slice(0, 7);
  return { y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) };
}

export function shiftMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const i = y * 12 + (m - 1) + delta;
  return { y: Math.floor(i / 12), m: (i % 12) + 1 };
}

/** Date de l'échéance d'une dépense pour un mois donné, ou null. */
export function expenseDateIn(e: Expense, y: number, m: number): string | null {
  let d: string | null = null;
  if (e.frequency === "ponctuel") d = e.date && e.date.startsWith(ym(y, m)) ? e.date : null;
  else if (e.frequency === "mensuel") d = clampDay(y, m, e.day);
  else if (e.frequency === "annuel") d = e.month === m ? clampDay(y, m, e.day) : null;
  if (!d) return null;
  if (e.frequency !== "ponctuel") {
    if (e.startDate && d < e.startDate) return null;
    if (e.endDate && d > e.endDate) return null;
  }
  return d;
}

function subDateIn(s: Subscription, y: number, m: number): string | null {
  if (!s.startDate) return null;
  const sm = Number(s.startDate.slice(5, 7));
  const sd = Number(s.startDate.slice(8, 10));
  if (s.period === "annuel" && m !== sm) return null;
  const d = clampDay(y, m, sd);
  if (d < s.startDate) return null;
  // seulement les périodes pas encore facturées (les autres sont des factures)
  const period = s.period === "annuel" ? String(y) : ym(y, m);
  if (s.lastInvoicedPeriod && period <= s.lastInvoicedPeriod) return null;
  return d;
}

/** Toutes les entrées / sorties d'un mois, triées par date. */
export function monthFlows(db: Db, y: number, m: number, t: string): Flow[] {
  const prefix = ym(y, m);
  const flows: Flow[] = [];
  const cName = (id: string) => db.clients.find((c) => c.id === id)?.name ?? "Client";
  const ttc = (i: Db["invoices"][number]) => {
    const ht = i.lines.reduce((s, l) => s + Math.round(l.qty * l.unitCents), 0);
    return ht + Math.round((ht * i.vatRate) / 100);
  };

  for (const i of db.invoices) {
    if (i.status === "payee" && i.paidAt.startsWith(prefix))
      flows.push({ key: `inv-${i.id}`, date: i.paidAt.slice(0, 10), kind: "in", label: cName(i.clientId), detail: `Facture ${i.number} · encaissée`, cents: ttc(i), currency: "EUR", status: "realise", href: `/admin/facturation/${i.id}` });
    else if (i.status === "envoyee" && i.dueDate.startsWith(prefix))
      flows.push({ key: `inv-${i.id}`, date: i.dueDate, kind: "in", label: cName(i.clientId), detail: `Facture ${i.number} · ${i.dueDate < t ? "en retard" : "attendue"}`, cents: ttc(i), currency: "EUR", status: "attendu", href: `/admin/facturation/${i.id}` });
  }
  for (const s of db.subscriptions) {
    if (s.status !== "actif") continue;
    const d = subDateIn(s, y, m);
    if (d) flows.push({ key: `sub-${s.id}-${prefix}`, date: d, kind: "in", label: cName(s.clientId), detail: `${s.label} · prévu`, cents: s.amountCents, currency: "EUR", status: "prevu", href: "/admin/facturation?vue=abonnements" });
  }
  for (const e of db.expenses ?? []) {
    const d = expenseDateIn(e, y, m);
    if (d)
      flows.push({ key: `exp-${e.id}-${prefix}`, date: d, kind: "out", label: e.label, detail: `${CATEGORY_LABEL[e.category]} · ${FREQ_LABEL[e.frequency].toLowerCase()}`, cents: e.amountCents, currency: e.currency, status: d <= t ? "realise" : "prevu", category: e.category, href: "/admin/calendrier?vue=depenses" });
  }
  return flows.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? 0 : a.kind === "in" ? -1 : 1));
}

export type Totals = { inEur: number; outEur: number; outUsd: number; net: number };
export function totals(flows: Flow[]): Totals {
  let inEur = 0, outEur = 0, outUsd = 0;
  for (const f of flows) {
    if (f.currency === "USD") {
      if (f.kind === "out") outUsd += f.cents;
      continue;
    }
    if (f.kind === "in") inEur += f.cents;
    else outEur += f.cents;
  }
  return { inEur, outEur, outUsd, net: inEur - outEur };
}

/** Flux des mois [from, to] inclus. */
export function rangeFlows(db: Db, from: { y: number; m: number }, count: number, t: string) {
  const out: { y: number; m: number; flows: Flow[]; totals: Totals }[] = [];
  for (let k = 0; k < count; k++) {
    const { y, m } = shiftMonth(from.y, from.m, k);
    const flows = monthFlows(db, y, m, t);
    out.push({ y, m, flows, totals: totals(flows) });
  }
  return out;
}

/** Coût mensuel moyen des dépenses récurrentes actives (EUR seulement). */
export function monthlyRecurringExpenses(expenses: Expense[], t: string): { eur: number; usd: number } {
  let eur = 0, usd = 0;
  for (const e of expenses) {
    if (e.frequency === "ponctuel") continue;
    if (e.endDate && e.endDate < t) continue;
    const v = e.frequency === "mensuel" ? e.amountCents : Math.round(e.amountCents / 12);
    if (e.currency === "USD") usd += v;
    else eur += v;
  }
  return { eur, usd };
}

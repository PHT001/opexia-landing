import "server-only";
import { cache } from "react";
import { readJson, updateJson } from "./store";

/**
 * Base de données de l'admin : un seul document JSON privé (petit volume,
 * une seule lecture par page). Aucune donnée n'est inventée : tout part vide.
 */

export type ClientStatus = "actif" | "prospect" | "ancien";
export type Contact = { id: string; name: string; role: string; email: string; phone: string };
export type Note = { id: string; text: string; createdAt: string };
export type Client = {
  id: string;
  name: string;
  company: string;
  siteSlug: string; // "" si aucun site
  status: ClientStatus;
  email: string;
  phone: string;
  address: string;
  siret: string;
  contacts: Contact[];
  notes: Note[];
  createdAt: string;
  updatedAt: string;
};

export type InvoiceStatus = "brouillon" | "envoyee" | "payee" | "annulee";
export type InvoiceLine = { label: string; qty: number; unitCents: number };
export type Invoice = {
  id: string;
  number: string;
  clientId: string;
  subscriptionId: string;
  lines: InvoiceLine[];
  vatRate: number; // en %, 0 si franchise
  issueDate: string; // AAAA-MM-JJ
  dueDate: string;
  status: InvoiceStatus;
  paidAt: string;
  notes: string;
  createdAt: string;
};

export type SubscriptionStatus = "actif" | "suspendu" | "termine";
export type Subscription = {
  id: string;
  clientId: string;
  label: string;
  amountCents: number; // HT
  period: "mensuel" | "annuel";
  startDate: string;
  status: SubscriptionStatus;
  lastInvoicedPeriod: string; // "2026-12" ou "2026"
  createdAt: string;
};

export type TaskStatus = "a_faire" | "en_cours" | "fait";
export type Task = {
  id: string;
  title: string;
  kind: "tache" | "intervention";
  clientId: string;
  siteSlug: string;
  status: TaskStatus;
  priority: "basse" | "normale" | "haute";
  dueDate: string;
  durationMin: number;
  details: string;
  createdAt: string;
  doneAt: string;
};

export type RequestStatus = "nouvelle" | "en_cours" | "traitee" | "archivee";
export type InboundRequest = {
  id: string;
  receivedAt: string; // AAAA-MM-JJ
  source: "email" | "telephone" | "formulaire" | "whatsapp" | "autre";
  siteSlug: string;
  name: string;
  contact: string;
  subject: string;
  message: string;
  status: RequestStatus;
  clientId: string;
  createdAt: string;
};

export type DomainInfo = {
  autoRenew: "oui" | "non" | "inconnu";
  mailboxes: string[];
  notes: string;
  updatedAt: string;
};

export type ContentDraft = {
  /** id de champ → nouvelle valeur (texte) */
  texts: Record<string, string>;
  /** id de champ → clé du fichier envoyé dans le stockage privé */
  images: Record<string, { key: string; mime: string; size: number; uploadedAt: string }>;
  updatedAt: string;
  lastPreview: null | { url: string; deploymentId: string; createdAt: string; fields: number };
};

export type ExpenseFrequency = "mensuel" | "annuel" | "ponctuel";
export type ExpenseCategory = "hebergement" | "domaine" | "email" | "logiciel" | "paiement" | "marketing" | "autre";
export type Expense = {
  id: string;
  label: string;
  category: ExpenseCategory;
  amountCents: number; // TTC, dans la devise indiquée
  currency: "EUR" | "USD";
  frequency: ExpenseFrequency;
  day: number; // 1-31 (ramené au dernier jour des mois plus courts)
  month: number; // 1-12, pour « annuel »
  date: string; // AAAA-MM-JJ, pour « ponctuel »
  startDate: string; // première échéance (récurrent)
  endDate: string; // "" = sans fin
  source: string; // preuve (facture, relevé…)
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type AuditEntry = { at: string; kind: string; detail: string };

export type Issuer = {
  legalName: string;
  address: string;
  siret: string;
  vatNumber: string;
  email: string;
  iban: string;
  vatMention: string;
};

export type Settings = {
  issuer: Issuer;
  invoicePrefix: string;
  defaultVatRate: number;
  paymentTermsDays: number;
  sessionsRevokedBefore: number; // epoch secondes
};

export type Db = {
  v: 1;
  seq: { invoice: Record<string, number> };
  clients: Client[];
  invoices: Invoice[];
  subscriptions: Subscription[];
  expenses: Expense[];
  tasks: Task[];
  requests: InboundRequest[];
  domains: Record<string, DomainInfo>;
  content: Record<string, ContentDraft>;
  settings: Settings;
  audit: AuditEntry[];
};

export const DB_KEY = "data/db.json";

export function emptyDb(): Db {
  return {
    v: 1,
    seq: { invoice: {} },
    clients: [],
    invoices: [],
    subscriptions: [],
    expenses: [],
    tasks: [],
    requests: [],
    domains: {},
    content: {},
    settings: {
      issuer: { legalName: "", address: "", siret: "", vatNumber: "", email: "", iban: "", vatMention: "" },
      invoicePrefix: "OPX",
      defaultVatRate: 20,
      paymentTermsDays: 30,
      sessionsRevokedBefore: 0,
    },
    audit: [],
  };
}

function normalize(d: Partial<Db> | null): Db {
  const base = emptyDb();
  if (!d) return base;
  return {
    ...base,
    ...d,
    seq: { invoice: { ...(d.seq?.invoice ?? {}) } },
    settings: { ...base.settings, ...(d.settings ?? {}), issuer: { ...base.settings.issuer, ...(d.settings?.issuer ?? {}) } },
  } as Db;
}

/** Lecture dédupliquée sur la durée d'une requête. */
export const loadDb = cache(async (): Promise<Db> => {
  const { data } = await readJson<Db>(DB_KEY);
  return normalize(data);
});

export async function mutateDb(fn: (db: Db) => void | Promise<void>): Promise<Db> {
  return updateJson<Db>(DB_KEY, emptyDb, async (raw) => {
    const db = normalize(raw);
    Object.assign(raw, db);
    await fn(raw);
  });
}

export function audit(db: Db, kind: string, detail: string) {
  db.audit.unshift({ at: new Date().toISOString(), kind, detail: detail.slice(0, 200) });
  if (db.audit.length > 300) db.audit.length = 300;
}

export function newId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

export function today(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
}

/* ───── Calculs dérivés ───── */

export function invoiceTotals(inv: Pick<Invoice, "lines" | "vatRate">) {
  const ht = inv.lines.reduce((s, l) => s + Math.round(l.qty * l.unitCents), 0);
  const tva = Math.round((ht * inv.vatRate) / 100);
  return { ht, tva, ttc: ht + tva };
}

export function isOverdue(inv: Invoice, ref = today()): boolean {
  return inv.status === "envoyee" && inv.dueDate !== "" && inv.dueDate < ref;
}

export function monthlyRecurringCents(subs: Subscription[]): number {
  return subs
    .filter((s) => s.status === "actif")
    .reduce((t, s) => t + (s.period === "mensuel" ? s.amountCents : Math.round(s.amountCents / 12)), 0);
}

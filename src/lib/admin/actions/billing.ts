"use server";

import { type ActionResult, runAction } from "../action-kit";
import { type Db, type Invoice, type InvoiceLine, audit, mutateDb, newId, today } from "../db";
import { InputError, date, euros, id, int, oneOf, str } from "../validate";

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function nextNumber(db: Db, issueDate: string): string {
  const year = issueDate.slice(0, 4);
  const n = (db.seq.invoice[year] ?? 0) + 1;
  db.seq.invoice[year] = n;
  return `${db.settings.invoicePrefix}-${year}-${String(n).padStart(3, "0")}`;
}

function readLines(fd: FormData): InvoiceLine[] {
  const lines: InvoiceLine[] = [];
  for (let i = 0; i < 10; i++) {
    const label = str(fd, `line${i}_label`, { max: 200, label: `Ligne ${i + 1}` });
    if (!label) continue;
    const qty = int(fd, `line${i}_qty`, { min: 0, max: 10_000, label: `Quantité ligne ${i + 1}` }) || 1;
    const unitCents = euros(fd, `line${i}_unit`, { label: `Prix ligne ${i + 1}` });
    lines.push({ label, qty, unitCents });
  }
  if (!lines.length) throw new InputError("Ajoute au moins une ligne.");
  return lines;
}

export async function saveInvoice(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const existing = fd.get("id") ? id(fd) : "";
    const clientId = id(fd, "clientId");
    const lines = readLines(fd);
    const vatRate = int(fd, "vatRate", { min: 0, max: 30, label: "TVA" });
    const issueDate = date(fd, "issueDate", { label: "Date d'émission" }) || today();
    const dueInput = date(fd, "dueDate", { label: "Échéance" });
    const notes = str(fd, "notes", { max: 600, label: "Mentions", multiline: true });
    await mutateDb((db) => {
      if (!db.clients.some((c) => c.id === clientId)) throw new InputError("Client introuvable.");
      const dueDate = dueInput || addDays(issueDate, db.settings.paymentTermsDays);
      if (dueDate < issueDate) throw new InputError("L'échéance doit suivre la date d'émission.");
      if (existing) {
        const inv = db.invoices.find((x) => x.id === existing);
        if (!inv) throw new InputError("Facture introuvable.");
        if (inv.status !== "brouillon") throw new InputError("Seul un brouillon peut être modifié.");
        Object.assign(inv, { clientId, lines, vatRate, issueDate, dueDate, notes });
      } else {
        const inv: Invoice = {
          id: newId(),
          number: "",
          clientId,
          subscriptionId: "",
          lines,
          vatRate,
          issueDate,
          dueDate,
          status: "brouillon",
          paidAt: "",
          notes,
          createdAt: new Date().toISOString(),
        };
        db.invoices.push(inv);
        audit(db, "facture", "Brouillon de facture créé");
      }
    });
  });
}

/** Cycle : brouillon → envoyée (numéro attribué) → payée ; annulation possible. */
export async function setInvoiceStatus(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const iid = id(fd);
    const status = oneOf(fd, "status", ["brouillon", "envoyee", "payee", "annulee"] as const);
    await mutateDb((db) => {
      const inv = db.invoices.find((x) => x.id === iid);
      if (!inv) throw new InputError("Facture introuvable.");
      if (status === "envoyee" && inv.status === "brouillon") {
        inv.number = nextNumber(db, inv.issueDate);
      } else if (status === "payee" && inv.status === "brouillon") {
        throw new InputError("Émets la facture avant de la marquer payée.");
      } else if (status === "brouillon") {
        throw new InputError("Une facture émise ne repasse pas en brouillon (annule-la).");
      }
      inv.status = status;
      inv.paidAt = status === "payee" ? today() : "";
      audit(db, "facture", `Facture ${inv.number || "brouillon"} : ${{ brouillon: "brouillon", envoyee: "émise", payee: "payée", annulee: "annulée" }[status]}`);
    });
  });
}

export async function deleteInvoice(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const iid = id(fd);
    await mutateDb((db) => {
      const inv = db.invoices.find((x) => x.id === iid);
      if (!inv) throw new InputError("Facture introuvable.");
      if (inv.status !== "brouillon") throw new InputError("Une facture émise se conserve : annule-la plutôt.");
      db.invoices = db.invoices.filter((x) => x.id !== iid);
    });
  });
}

export async function saveSubscription(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const existing = fd.get("id") ? id(fd) : "";
    const data = {
      clientId: id(fd, "clientId"),
      label: str(fd, "label", { required: true, max: 160, label: "Intitulé" }),
      amountCents: euros(fd, "amount", { required: true, label: "Montant", min: 1 }),
      period: oneOf(fd, "period", ["mensuel", "annuel"] as const, "mensuel"),
      startDate: date(fd, "startDate", { label: "Début" }) || today(),
      status: oneOf(fd, "status", ["actif", "suspendu", "termine"] as const, "actif"),
    };
    await mutateDb((db) => {
      if (!db.clients.some((c) => c.id === data.clientId)) throw new InputError("Client introuvable.");
      if (existing) {
        const s = db.subscriptions.find((x) => x.id === existing);
        if (!s) throw new InputError("Abonnement introuvable.");
        Object.assign(s, data);
      } else {
        db.subscriptions.push({ id: newId(), ...data, lastInvoicedPeriod: "", createdAt: new Date().toISOString() });
        audit(db, "abonnement", `Abonnement créé : ${data.label}`);
      }
    });
  });
}

export async function deleteSubscription(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const sid = id(fd);
    await mutateDb((db) => {
      db.subscriptions = db.subscriptions.filter((x) => x.id !== sid);
    });
  });
}

/** Crée le brouillon de facture de la période en cours pour un abonnement. */
export async function invoiceSubscription(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const sid = id(fd);
    let msg = "";
    await mutateDb((db) => {
      const s = db.subscriptions.find((x) => x.id === sid);
      if (!s) throw new InputError("Abonnement introuvable.");
      if (s.status !== "actif") throw new InputError("Abonnement inactif.");
      const t = today();
      const period = s.period === "mensuel" ? t.slice(0, 7) : t.slice(0, 4);
      if (s.lastInvoicedPeriod === period) throw new InputError("La période en cours est déjà facturée.");
      const label =
        s.period === "mensuel"
          ? `${s.label} — ${new Date(`${t}T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`
          : `${s.label} — année ${period}`;
      db.invoices.push({
        id: newId(),
        number: "",
        clientId: s.clientId,
        subscriptionId: s.id,
        lines: [{ label, qty: 1, unitCents: s.amountCents }],
        vatRate: db.settings.defaultVatRate,
        issueDate: t,
        dueDate: addDays(t, db.settings.paymentTermsDays),
        status: "brouillon",
        paidAt: "",
        notes: "",
        createdAt: new Date().toISOString(),
      });
      s.lastInvoicedPeriod = period;
      msg = "Brouillon de facture créé.";
    });
    return msg;
  });
}

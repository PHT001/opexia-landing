"use server";

import { type ActionResult, runAction } from "../action-kit";
import { type Expense, audit, mutateDb, newId, today } from "../db";
import { InputError, date, euros, id, int, oneOf, str } from "../validate";

const CATEGORIES = ["hebergement", "domaine", "email", "logiciel", "paiement", "marketing", "autre"] as const;
const FREQS = ["mensuel", "annuel", "ponctuel"] as const;

function readExpense(fd: FormData) {
  const frequency = oneOf(fd, "frequency", FREQS, "mensuel");
  const amountCents = euros(fd, "amount", { required: true, label: "Montant", min: 1 });
  let day = int(fd, "day", { min: 1, max: 31, label: "Jour" });
  let month = int(fd, "month", { min: 1, max: 12, label: "Mois" });
  let d = date(fd, "date", { label: "Date" });
  let startDate = date(fd, "startDate", { label: "Début" });
  const endDate = date(fd, "endDate", { label: "Fin" });
  if (frequency === "ponctuel") {
    if (!d) throw new InputError("Date : obligatoire pour une dépense ponctuelle.");
    day = Number(d.slice(8, 10));
    month = Number(d.slice(5, 7));
    startDate = d;
  } else {
    d = "";
    if (!startDate) startDate = today();
  }
  if (endDate && startDate && endDate < startDate) throw new InputError("Fin : doit être après le début.");
  return {
    label: str(fd, "label", { required: true, max: 120, label: "Intitulé" }),
    category: oneOf(fd, "category", CATEGORIES, "autre"),
    amountCents,
    currency: oneOf(fd, "currency", ["EUR", "USD"] as const, "EUR"),
    frequency,
    day,
    month,
    date: d,
    startDate,
    endDate,
    source: str(fd, "source", { max: 300, label: "Preuve" }),
    notes: str(fd, "notes", { max: 1000, label: "Notes", multiline: true }),
  };
}

export async function saveExpense(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = readExpense(fd);
    const existing = fd.get("id") ? id(fd) : "";
    await mutateDb((db) => {
      const now = new Date().toISOString();
      if (existing) {
        const e = db.expenses.find((x) => x.id === existing);
        if (!e) throw new InputError("Dépense introuvable.");
        Object.assign(e, data, { updatedAt: now });
        audit(db, "depense", `Dépense modifiée : ${e.label}`);
      } else {
        const e: Expense = { id: newId(), ...data, createdAt: now, updatedAt: now };
        db.expenses.push(e);
        audit(db, "depense", `Dépense ajoutée : ${e.label}`);
      }
    });
    return existing ? "Dépense modifiée." : "Dépense ajoutée.";
  });
}

export async function deleteExpense(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const eid = id(fd);
    await mutateDb((db) => {
      const e = db.expenses.find((x) => x.id === eid);
      if (!e) throw new InputError("Dépense introuvable.");
      db.expenses = db.expenses.filter((x) => x.id !== eid);
      audit(db, "depense", `Dépense supprimée : ${e.label}`);
    });
  });
}

"use client";

import { useState } from "react";
import { deleteExpense, saveExpense } from "@/lib/admin/actions/expenses";
import type { Expense } from "@/lib/admin/db";
import { CATEGORY_LABEL, MONTHS_FR } from "@/lib/admin/treasury";
import { ActionForm, DialogButton, Field, FormActions, InlineAction, btn, inputCls } from "../kit/forms";

const centsInput = (c: number) => (c / 100).toFixed(2).replace(".", ",");

function ExpenseFields({ e, today }: { e?: Expense; today: string }) {
  const [freq, setFreq] = useState<Expense["frequency"]>(e?.frequency ?? "mensuel");
  return (
    <>
      <Field label="Intitulé *">
        <input name="label" required maxLength={120} defaultValue={e?.label} className={inputCls} autoFocus placeholder="Ex. Renouvellement opexia-agency.com" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Montant TTC *">
          <input name="amount" required inputMode="decimal" defaultValue={e ? centsInput(e.amountCents) : ""} className={inputCls} placeholder="0,00" />
        </Field>
        <Field label="Devise">
          <select name="currency" defaultValue={e?.currency ?? "EUR"} className={inputCls}>
            <option value="EUR">€ (euro)</option>
            <option value="USD">$ (dollar)</option>
          </select>
        </Field>
        <Field label="Catégorie">
          <select name="category" defaultValue={e?.category ?? "autre"} className={inputCls}>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Fréquence">
          <select name="frequency" value={freq} onChange={(ev) => setFreq(ev.target.value as Expense["frequency"])} className={inputCls}>
            <option value="mensuel">Tous les mois</option>
            <option value="annuel">Tous les ans</option>
            <option value="ponctuel">Une seule fois</option>
          </select>
        </Field>
        {freq === "ponctuel" ? (
          <Field label="Date *" className="sm:col-span-2">
            <input type="date" name="date" required defaultValue={e?.date || today} className={inputCls} />
          </Field>
        ) : (
          <>
            <Field label="Jour du mois" hint="29, 30, 31 : dernier jour des mois plus courts">
              <input name="day" type="number" min={1} max={31} required defaultValue={e?.day ?? Number(today.slice(8, 10))} className={inputCls} />
            </Field>
            {freq === "annuel" ? (
              <Field label="Mois">
                <select name="month" defaultValue={e?.month ?? Number(today.slice(5, 7))} className={inputCls}>
                  {MONTHS_FR.map((m, i) => (
                    <option key={m} value={i + 1}>{m}</option>
                  ))}
                </select>
              </Field>
            ) : (
              <input type="hidden" name="month" value={e?.month ?? 1} />
            )}
          </>
        )}
      </div>
      {freq !== "ponctuel" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Depuis le" hint="Première échéance">
            <input type="date" name="startDate" defaultValue={e?.startDate || today} className={inputCls} />
          </Field>
          <Field label="Jusqu'au" hint="Vide = sans fin">
            <input type="date" name="endDate" defaultValue={e?.endDate} className={inputCls} />
          </Field>
        </div>
      ) : null}
      <Field label="Preuve" hint="Facture, reçu ou relevé qui justifie le montant">
        <input name="source" maxLength={300} defaultValue={e?.source} className={inputCls} placeholder="Ex. Facture OVH n° … du 12/03/2026" />
      </Field>
      <Field label="Notes">
        <textarea name="notes" rows={2} maxLength={1000} defaultValue={e?.notes} className={inputCls} />
      </Field>
    </>
  );
}

export function ExpenseButton({ expense, today, label }: { expense?: Expense; today: string; label?: string }) {
  return (
    <DialogButton
      label={label ?? (expense ? "Modifier" : "Nouvelle dépense")}
      title={expense ? "Modifier la dépense" : "Nouvelle dépense"}
      icon={expense ? "none" : "plus"}
      triggerClass={expense ? btn.subtle : btn.primary}
      wide
    >
      {(close) => (
        <ActionForm action={saveExpense} onSuccess={close}>
          {expense ? <input type="hidden" name="id" value={expense.id} /> : null}
          <ExpenseFields e={expense} today={today} />
          <FormActions onCancel={close} submit={expense ? "Enregistrer" : "Ajouter"} />
        </ActionForm>
      )}
    </DialogButton>
  );
}

export function ExpenseDelete({ id, label }: { id: string; label: string }) {
  return <InlineAction action={deleteExpense} fields={{ id }} icon="trash" title="Supprimer" className={btn.danger} confirm={`Supprimer « ${label} » ?`} />;
}

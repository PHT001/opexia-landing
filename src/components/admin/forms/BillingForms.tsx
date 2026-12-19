"use client";

import { Plus, Printer, X } from "lucide-react";
import { useState } from "react";
import {
  deleteInvoice,
  deleteSubscription,
  invoiceSubscription,
  saveInvoice,
  saveSubscription,
  setInvoiceStatus,
} from "@/lib/admin/actions/billing";
import type { Invoice, Subscription } from "@/lib/admin/db";
import { centsInput } from "@/lib/admin/format";
import { ActionForm, DialogButton, Field, FormActions, InlineAction, btn, inputCls } from "../kit/forms";

type Opt = { id: string; name: string };
type Line = { label: string; qty: string; unit: string };

function NoClients() {
  return <p className="text-[13.5px] text-[var(--a-text-2)]">Crée d&apos;abord une fiche client (rubrique Clients).</p>;
}

function Lines({ initial }: { initial: Line[] }) {
  const [lines, setLines] = useState<Line[]>(initial.length ? initial : [{ label: "", qty: "1", unit: "" }]);
  const total = lines.reduce((a, l) => a + (parseFloat(l.qty.replace(",", ".")) || 0) * (parseFloat(l.unit.replace(",", ".")) || 0), 0);
  return (
    <div>
      <div className="mb-1 grid grid-cols-[1fr_64px_96px_28px] gap-2 text-[12px] font-medium text-[var(--a-text-2)]">
        <span>Désignation</span>
        <span>Qté</span>
        <span>Prix HT (€)</span>
        <span />
      </div>
      <div className="space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_64px_96px_28px] gap-2">
            <input name={`line${i}_label`} value={l.label} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} maxLength={200} className={inputCls} placeholder="Ex. Maintenance du site" />
            <input name={`line${i}_qty`} value={l.qty} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} inputMode="decimal" className={inputCls} />
            <input name={`line${i}_unit`} value={l.unit} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} inputMode="decimal" className={inputCls} placeholder="0,00" />
            <button type="button" className={btn.subtle} aria-label="Retirer la ligne" onClick={() => setLines(lines.length > 1 ? lines.filter((_, j) => j !== i) : lines)}>
              <X size={14} aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between">
        {lines.length < 10 ? (
          <button type="button" className={btn.subtle} onClick={() => setLines([...lines, { label: "", qty: "1", unit: "" }])}>
            <Plus size={13} aria-hidden /> Ligne
          </button>
        ) : <span />}
        <span className="text-[13px] text-[var(--a-text-2)]">
          Total HT : <strong className="tabular-nums text-[var(--a-text)]">{total.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</strong>
        </span>
      </div>
    </div>
  );
}

export function InvoiceButton({ inv, clients, defaultVat, today }: { inv?: Invoice; clients: Opt[]; defaultVat: number; today: string }) {
  return (
    <DialogButton label={inv ? "Modifier" : "Nouvelle facture"} title={inv ? "Modifier le brouillon" : "Nouvelle facture (brouillon)"} icon={inv ? "none" : "plus"} triggerClass={inv ? btn.ghost : btn.primary} wide>
      {(close) =>
        clients.length ? (
          <ActionForm action={saveInvoice} onSuccess={close}>
            {inv ? <input type="hidden" name="id" value={inv.id} /> : null}
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Client *" className="sm:col-span-2">
                <select name="clientId" required defaultValue={inv?.clientId ?? ""} className={inputCls}>
                  <option value="" disabled>Choisir…</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Émise le">
                <input type="date" name="issueDate" defaultValue={inv?.issueDate ?? today} className={inputCls} />
              </Field>
              <Field label="Échéance" hint="Vide = délai par défaut">
                <input type="date" name="dueDate" defaultValue={inv?.dueDate} className={inputCls} />
              </Field>
            </div>
            <Lines initial={(inv?.lines ?? []).map((l) => ({ label: l.label, qty: String(l.qty), unit: centsInput(l.unitCents) }))} />
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="TVA (%)">
                <input name="vatRate" inputMode="numeric" defaultValue={String(inv?.vatRate ?? defaultVat)} className={inputCls} />
              </Field>
              <Field label="Mentions (optionnel)" className="sm:col-span-3">
                <input name="notes" maxLength={600} defaultValue={inv?.notes} className={inputCls} placeholder="Ex. Référence de commande" />
              </Field>
            </div>
            <FormActions onCancel={close} submit={inv ? "Enregistrer" : "Créer le brouillon"} />
          </ActionForm>
        ) : (
          <NoClients />
        )
      }
    </DialogButton>
  );
}

export function InvoiceStatusButton({ id, status, label, confirm, primary }: { id: string; status: string; label: string; confirm?: string; primary?: boolean }) {
  return <InlineAction action={setInvoiceStatus} fields={{ id, status }} label={label} confirm={confirm} className={primary ? btn.primary : btn.ghost} />;
}

export function InvoiceDelete({ id }: { id: string }) {
  return <InlineAction action={deleteInvoice} fields={{ id }} label="Supprimer" icon="trash" className={btn.danger} confirm="Supprimer ce brouillon ?" />;
}

export function PrintButton() {
  return (
    <button type="button" className={btn.ghost} onClick={() => window.print()}>
      <Printer size={14} aria-hidden /> Imprimer / PDF
    </button>
  );
}

export function SubscriptionButton({ sub, clients, today }: { sub?: Subscription; clients: Opt[]; today: string }) {
  return (
    <DialogButton label={sub ? "Modifier" : "Nouvel abonnement"} title={sub ? "Modifier l'abonnement" : "Nouvel abonnement"} icon={sub ? "none" : "plus"} triggerClass={sub ? btn.subtle : btn.primary}>
      {(close) =>
        clients.length ? (
          <ActionForm action={saveSubscription} onSuccess={close}>
            {sub ? <input type="hidden" name="id" value={sub.id} /> : null}
            <Field label="Client *">
              <select name="clientId" required defaultValue={sub?.clientId ?? ""} className={inputCls}>
                <option value="" disabled>Choisir…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Intitulé *">
              <input name="label" required maxLength={160} defaultValue={sub?.label} className={inputCls} placeholder="Ex. Hébergement + maintenance du site" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Montant HT (€) *">
                <input name="amount" required inputMode="decimal" defaultValue={sub ? centsInput(sub.amountCents) : ""} className={inputCls} />
              </Field>
              <Field label="Périodicité">
                <select name="period" defaultValue={sub?.period ?? "mensuel"} className={inputCls}>
                  <option value="mensuel">Mensuel</option>
                  <option value="annuel">Annuel</option>
                </select>
              </Field>
              <Field label="Début">
                <input type="date" name="startDate" defaultValue={sub?.startDate ?? today} className={inputCls} />
              </Field>
              <Field label="Statut">
                <select name="status" defaultValue={sub?.status ?? "actif"} className={inputCls}>
                  <option value="actif">Actif</option>
                  <option value="suspendu">Suspendu</option>
                  <option value="termine">Terminé</option>
                </select>
              </Field>
            </div>
            <FormActions onCancel={close} submit={sub ? "Enregistrer" : "Créer"} />
          </ActionForm>
        ) : (
          <NoClients />
        )
      }
    </DialogButton>
  );
}

export function SubscriptionInvoice({ id }: { id: string }) {
  return <InlineAction action={invoiceSubscription} fields={{ id }} label="Facturer la période" className={btn.subtle} />;
}

export function SubscriptionDelete({ id }: { id: string }) {
  return <InlineAction action={deleteSubscription} fields={{ id }} icon="trash" title="Supprimer" className={btn.danger} confirm="Supprimer cet abonnement ? Les factures déjà créées sont conservées." />;
}

"use client";

import { LogOut } from "lucide-react";
import { clearAudit, revokeAllSessions, saveIssuer } from "@/lib/admin/actions/settings";
import type { Settings } from "@/lib/admin/db";
import { ActionForm, Field, InlineAction, SubmitButton, btn, inputCls } from "../kit/forms";

export function IssuerForm({ settings }: { settings: Settings }) {
  const i = settings.issuer;
  return (
    <ActionForm action={saveIssuer} showSuccess>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Raison sociale">
          <input name="legalName" maxLength={120} defaultValue={i.legalName} className={inputCls} />
        </Field>
        <Field label="E-mail de facturation">
          <input name="email" type="email" maxLength={160} defaultValue={i.email} className={inputCls} />
        </Field>
        <Field label="Adresse" className="sm:col-span-2">
          <textarea name="address" rows={2} maxLength={300} defaultValue={i.address} className={inputCls} />
        </Field>
        <Field label="SIRET" hint="14 chiffres">
          <input name="siret" inputMode="numeric" maxLength={20} defaultValue={i.siret} className={inputCls} />
        </Field>
        <Field label="N° de TVA intracommunautaire">
          <input name="vatNumber" maxLength={20} defaultValue={i.vatNumber} className={inputCls} />
        </Field>
        <Field label="IBAN (affiché sur les factures)" className="sm:col-span-2">
          <input name="iban" maxLength={42} defaultValue={i.iban} className={inputCls} />
        </Field>
        <Field label="Mention si TVA à 0 %" className="sm:col-span-2" hint="Ex. « TVA non applicable, art. 293 B du CGI »">
          <input name="vatMention" maxLength={200} defaultValue={i.vatMention} className={inputCls} />
        </Field>
        <Field label="Préfixe des numéros">
          <input name="invoicePrefix" maxLength={8} defaultValue={settings.invoicePrefix} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="TVA par défaut (%)">
            <input name="defaultVatRate" inputMode="numeric" defaultValue={String(settings.defaultVatRate)} className={inputCls} />
          </Field>
          <Field label="Délai (jours)">
            <input name="paymentTermsDays" inputMode="numeric" defaultValue={String(settings.paymentTermsDays)} className={inputCls} />
          </Field>
        </div>
      </div>
      <div className="flex justify-end">
        <SubmitButton>Enregistrer</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function RevokeSessionsButton() {
  return (
    <ActionForm action={revokeAllSessions} className="inline">
      <SubmitButton className={btn.ghost} pendingLabel="Déconnexion…">
        <LogOut size={14} aria-hidden /> Déconnecter toutes les sessions
      </SubmitButton>
    </ActionForm>
  );
}

export function ClearAuditButton() {
  return <InlineAction action={clearAudit} fields={{}} label="Vider" className={btn.subtle} confirm="Vider le journal d'activité ?" />;
}

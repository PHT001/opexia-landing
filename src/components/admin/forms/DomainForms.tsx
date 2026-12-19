"use client";

import { saveDomainInfo } from "@/lib/admin/actions/domains";
import type { DomainInfo } from "@/lib/admin/db";
import { ActionForm, DialogButton, Field, FormActions, btn, inputCls } from "../kit/forms";

export function DomainInfoButton({ slug, domain, info }: { slug: string; domain: string; info?: DomainInfo }) {
  return (
    <DialogButton label="Compléter" title={`Suivi · ${domain}`} icon="none" triggerClass={btn.ghost}>
      {(close) => (
        <ActionForm action={saveDomainInfo} onSuccess={close}>
          <input type="hidden" name="slug" value={slug} />
          <Field label="Renouvellement automatique chez le registrar">
            <select name="autoRenew" defaultValue={info?.autoRenew ?? "inconnu"} className={inputCls}>
              <option value="inconnu">Non vérifié</option>
              <option value="oui">Oui, activé</option>
              <option value="non">Non, à renouveler à la main</option>
            </select>
          </Field>
          <Field label="Boîtes mail du domaine" hint="Une adresse par ligne (adresses professionnelles uniquement, pas de mot de passe).">
            <textarea name="mailboxes" rows={4} defaultValue={info?.mailboxes.join("\n")} className={inputCls} placeholder={`contact@${domain}`} />
          </Field>
          <Field label="Notes" hint="Ex. compte registrar au nom de…, date de dernier renouvellement. Jamais d'identifiants.">
            <textarea name="notes" rows={3} maxLength={1500} defaultValue={info?.notes} className={inputCls} />
          </Field>
          <FormActions onCancel={close} />
        </ActionForm>
      )}
    </DialogButton>
  );
}

"use client";

import { deleteRequest, requestToTask, saveRequest, setRequestStatus } from "@/lib/admin/actions/requests";
import type { InboundRequest } from "@/lib/admin/db";
import { ActionForm, DialogButton, Field, FormActions, InlineAction, btn, inputCls } from "../kit/forms";

type Opt = { id: string; name: string };
export const REQUEST_SITES = [
  { slug: "cedim", name: "CEDIM" },
  { slug: "emajor", name: "E-Major" },
  { slug: "opexia", name: "OpexIA (agence)" },
];

export function RequestButton({ req, clients, today }: { req?: InboundRequest; clients: Opt[]; today: string }) {
  return (
    <DialogButton label={req ? "Modifier" : "Enregistrer une demande"} title={req ? "Modifier la demande" : "Nouvelle demande reçue"} icon={req ? "none" : "plus"} triggerClass={req ? btn.subtle : btn.primary} wide>
      {(close) => (
        <ActionForm action={saveRequest} onSuccess={close}>
          {req ? <input type="hidden" name="id" value={req.id} /> : null}
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Reçue le">
              <input type="date" name="receivedAt" defaultValue={req?.receivedAt ?? today} className={inputCls} />
            </Field>
            <Field label="Canal">
              <select name="source" defaultValue={req?.source ?? "email"} className={inputCls}>
                <option value="email">E-mail</option>
                <option value="telephone">Téléphone</option>
                <option value="formulaire">Formulaire du site</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="autre">Autre</option>
              </select>
            </Field>
            <Field label="Concerne">
              <select name="siteSlug" defaultValue={req?.siteSlug ?? ""} className={inputCls}>
                <option value="">—</option>
                {REQUEST_SITES.map((s) => (
                  <option key={s.slug} value={s.slug}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Nom / société *">
              <input name="name" required maxLength={120} defaultValue={req?.name} className={inputCls} autoFocus />
            </Field>
            <Field label="Coordonnées" className="sm:col-span-2">
              <input name="contact" maxLength={160} defaultValue={req?.contact} placeholder="E-mail ou téléphone" className={inputCls} />
            </Field>
          </div>
          <Field label="Objet *">
            <input name="subject" required maxLength={160} defaultValue={req?.subject} className={inputCls} />
          </Field>
          <Field label="Message">
            <textarea name="message" rows={4} maxLength={4000} defaultValue={req?.message} className={inputCls} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Statut">
              <select name="status" defaultValue={req?.status ?? "nouvelle"} className={inputCls}>
                <option value="nouvelle">Nouvelle</option>
                <option value="en_cours">En cours</option>
                <option value="traitee">Traitée</option>
                <option value="archivee">Archivée</option>
              </select>
            </Field>
            <Field label="Client lié">
              <select name="clientId" defaultValue={req?.clientId ?? ""} className={inputCls}>
                <option value="">—</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <p className="text-[11.5px] text-[var(--a-text-3)]">Le cabinet Congrega n&apos;apparaît pas ici volontairement : aucune donnée de patient dans l&apos;admin.</p>
          <FormActions onCancel={close} submit={req ? "Enregistrer" : "Ajouter"} />
        </ActionForm>
      )}
    </DialogButton>
  );
}

export function RequestStatus({ id, status, label }: { id: string; status: string; label: string }) {
  return <InlineAction action={setRequestStatus} fields={{ id, status }} label={label} className={btn.subtle} />;
}

export function RequestToTask({ id }: { id: string }) {
  return <InlineAction action={requestToTask} fields={{ id }} label="→ Tâche" title="Créer une tâche à partir de cette demande" className={btn.subtle} />;
}

export function RequestDelete({ id }: { id: string }) {
  return <InlineAction action={deleteRequest} fields={{ id }} icon="trash" title="Supprimer" className={btn.danger} confirm="Supprimer cette demande ?" />;
}

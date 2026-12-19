"use client";

import { Pencil } from "lucide-react";
import { addContact, addNote, createClient, deleteClient, removeContact, removeNote, updateClient } from "@/lib/admin/actions/clients";
import type { Client } from "@/lib/admin/db";
import { ActionForm, DialogButton, Field, FormActions, InlineAction, SubmitButton, btn, inputCls } from "../kit/forms";

type SiteOpt = { slug: string; name: string };

function ClientFields({ c, sites }: { c?: Client; sites: SiteOpt[] }) {
  return (
    <>
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom du client *">
          <input name="name" required maxLength={120} defaultValue={c?.name} className={inputCls} autoFocus />
        </Field>
        <Field label="Société">
          <input name="company" maxLength={120} defaultValue={c?.company} className={inputCls} />
        </Field>
        <Field label="Statut">
          <select name="status" defaultValue={c?.status ?? "actif"} className={inputCls}>
            <option value="actif">Actif</option>
            <option value="prospect">Prospect</option>
            <option value="ancien">Ancien client</option>
          </select>
        </Field>
        <Field label="Site lié">
          <select name="siteSlug" defaultValue={c?.siteSlug ?? ""} className={inputCls}>
            <option value="">Aucun</option>
            {sites.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="E-mail">
          <input name="email" type="email" maxLength={160} defaultValue={c?.email} className={inputCls} />
        </Field>
        <Field label="Téléphone">
          <input name="phone" type="tel" maxLength={30} defaultValue={c?.phone} className={inputCls} />
        </Field>
        <Field label="SIRET" hint="9 ou 14 chiffres">
          <input name="siret" inputMode="numeric" maxLength={20} defaultValue={c?.siret} className={inputCls} />
        </Field>
        <Field label="Adresse" className="sm:col-span-2">
          <textarea name="address" rows={2} maxLength={240} defaultValue={c?.address} className={inputCls} />
        </Field>
      </div>
    </>
  );
}

export function NewClientButton({ sites, label = "Ajouter un client" }: { sites: SiteOpt[]; label?: string }) {
  return (
    <DialogButton label={label} title="Nouveau client" wide>
      {(close) => (
        <ActionForm action={createClient}>
          <ClientFields sites={sites} />
          <FormActions onCancel={close} submit="Créer la fiche" />
        </ActionForm>
      )}
    </DialogButton>
  );
}

export function EditClientButton({ client, sites }: { client: Client; sites: SiteOpt[] }) {
  return (
    <DialogButton label="Modifier" title={`Modifier · ${client.name}`} icon="none" triggerClass={btn.ghost} wide>
      {(close) => (
        <ActionForm action={updateClient} onSuccess={close}>
          <ClientFields c={client} sites={sites} />
          <FormActions onCancel={close} />
        </ActionForm>
      )}
    </DialogButton>
  );
}

export function DeleteClientButton({ id, name }: { id: string; name: string }) {
  return (
    <InlineAction
      action={deleteClient}
      fields={{ id }}
      label="Supprimer"
      icon="trash"
      className={btn.danger}
      confirm={`Supprimer définitivement la fiche « ${name} » (contacts, notes, brouillons de facture et abonnements) ?`}
    />
  );
}

export function AddContactButton({ clientId }: { clientId: string }) {
  return (
    <DialogButton label="Contact" title="Ajouter un contact" triggerClass={btn.subtle}>
      {(close) => (
        <ActionForm action={addContact} onSuccess={close}>
          <input type="hidden" name="clientId" value={clientId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom *">
              <input name="name" required maxLength={120} className={inputCls} autoFocus />
            </Field>
            <Field label="Rôle">
              <input name="role" maxLength={80} placeholder="Gérant, comptable…" className={inputCls} />
            </Field>
            <Field label="E-mail">
              <input name="email" type="email" maxLength={160} className={inputCls} />
            </Field>
            <Field label="Téléphone">
              <input name="phone" type="tel" maxLength={30} className={inputCls} />
            </Field>
          </div>
          <FormActions onCancel={close} submit="Ajouter" />
        </ActionForm>
      )}
    </DialogButton>
  );
}

export function RemoveContactButton({ clientId, contactId }: { clientId: string; contactId: string }) {
  return <InlineAction action={removeContact} fields={{ clientId, contactId }} icon="trash" title="Retirer ce contact" className={btn.danger} confirm="Retirer ce contact ?" />;
}

export function NoteComposer({ clientId }: { clientId: string }) {
  return (
    <ActionForm action={addNote} resetOnSuccess className="space-y-2">
      <input type="hidden" name="clientId" value={clientId} />
      <textarea name="text" rows={3} required maxLength={2000} placeholder="Ajouter une note (échange, décision, info utile…)" className={inputCls} />
      <div className="flex justify-end">
        <SubmitButton className={btn.ghost} pendingLabel="Ajout…">
          <Pencil size={13} aria-hidden /> Ajouter la note
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function RemoveNoteButton({ clientId, noteId }: { clientId: string; noteId: string }) {
  return (
    <InlineAction action={removeNote} fields={{ clientId, noteId }} title="Supprimer la note" className={btn.danger} confirm="Supprimer cette note ?" icon="trash" />
  );
}


"use client";

import { deleteTask, saveTask, setTaskStatus } from "@/lib/admin/actions/tasks";
import type { Task } from "@/lib/admin/db";
import { ActionForm, DialogButton, Field, FormActions, InlineAction, btn, inputCls } from "../kit/forms";

type Opt = { id: string; name: string };
type SiteOpt = { slug: string; name: string };

export function TaskButton({ task, clients, sites, label }: { task?: Task; clients: Opt[]; sites: SiteOpt[]; label?: string }) {
  return (
    <DialogButton
      label={label ?? (task ? "Modifier" : "Nouvelle tâche")}
      title={task ? "Modifier la tâche" : "Nouvelle tâche ou intervention"}
      icon={task ? "none" : "plus"}
      triggerClass={task ? btn.subtle : btn.primary}
      wide
    >
      {(close) => (
        <ActionForm action={saveTask} onSuccess={close}>
          {task ? <input type="hidden" name="id" value={task.id} /> : null}
          <Field label="Intitulé *">
            <input name="title" required maxLength={160} defaultValue={task?.title} className={inputCls} autoFocus placeholder="Ex. Mettre à jour les tarifs, renouveler le domaine…" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Type">
              <select name="kind" defaultValue={task?.kind ?? "tache"} className={inputCls}>
                <option value="tache">Tâche</option>
                <option value="intervention">Intervention</option>
              </select>
            </Field>
            <Field label="Priorité">
              <select name="priority" defaultValue={task?.priority ?? "normale"} className={inputCls}>
                <option value="basse">Basse</option>
                <option value="normale">Normale</option>
                <option value="haute">Haute</option>
              </select>
            </Field>
            <Field label="Statut">
              <select name="status" defaultValue={task?.status ?? "a_faire"} className={inputCls}>
                <option value="a_faire">À faire</option>
                <option value="en_cours">En cours</option>
                <option value="fait">Fait</option>
              </select>
            </Field>
            <Field label="Client">
              <select name="clientId" defaultValue={task?.clientId ?? ""} className={inputCls}>
                <option value="">—</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Site">
              <select name="siteSlug" defaultValue={task?.siteSlug ?? ""} className={inputCls}>
                <option value="">—</option>
                {sites.map((s) => (
                  <option key={s.slug} value={s.slug}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Échéance">
              <input type="date" name="dueDate" defaultValue={task?.dueDate} className={inputCls} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Temps passé (min)" hint="Pour les interventions">
              <input name="durationMin" inputMode="numeric" defaultValue={task?.durationMin || ""} className={inputCls} />
            </Field>
            <Field label="Détails" className="sm:col-span-2">
              <textarea name="details" rows={3} maxLength={3000} defaultValue={task?.details} className={inputCls} />
            </Field>
          </div>
          <FormActions onCancel={close} submit={task ? "Enregistrer" : "Créer"} />
        </ActionForm>
      )}
    </DialogButton>
  );
}

export function TaskToggle({ task }: { task: Task }) {
  const done = task.status === "fait";
  return (
    <InlineAction
      action={setTaskStatus}
      fields={{ id: task.id, status: done ? "a_faire" : "fait" }}
      title={done ? "Rouvrir" : "Marquer comme fait"}
      icon="check"
      className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border transition-colors ${done ? "border-[var(--a-green)] bg-[var(--a-green)] text-white" : "border-[var(--a-border-strong)] text-transparent hover:border-[var(--a-green)] hover:text-[var(--a-green)]"}`}
    />
  );
}

export function TaskStart({ id }: { id: string }) {
  return <InlineAction action={setTaskStatus} fields={{ id, status: "en_cours" }} label="Démarrer" className={btn.subtle} />;
}

export function TaskDelete({ id, title }: { id: string; title: string }) {
  return <InlineAction action={deleteTask} fields={{ id }} icon="trash" title="Supprimer" className={btn.danger} confirm={`Supprimer « ${title} » ?`} />;
}


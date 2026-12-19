"use server";

import { type ActionResult, runAction } from "../action-kit";
import { CLIENT_SITES } from "../clients";
import { type Task, audit, mutateDb, newId } from "../db";
import { InputError, date, id, int, oneOf, optionalId, str } from "../validate";

const SITE_SLUGS = ["", ...CLIENT_SITES.map((c) => c.slug)] as const;
const STATUSES = ["a_faire", "en_cours", "fait"] as const;

function readTask(fd: FormData) {
  return {
    title: str(fd, "title", { required: true, max: 160, label: "Titre" }),
    kind: oneOf(fd, "kind", ["tache", "intervention"] as const, "tache"),
    clientId: optionalId(fd, "clientId"),
    siteSlug: oneOf(fd, "siteSlug", SITE_SLUGS, ""),
    status: oneOf(fd, "status", STATUSES, "a_faire"),
    priority: oneOf(fd, "priority", ["basse", "normale", "haute"] as const, "normale"),
    dueDate: date(fd, "dueDate", { label: "Échéance" }),
    durationMin: int(fd, "durationMin", { min: 0, max: 10_000, label: "Durée" }),
    details: str(fd, "details", { max: 3000, label: "Détails", multiline: true }),
  };
}

export async function saveTask(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = readTask(fd);
    const existing = fd.get("id") ? id(fd) : "";
    await mutateDb((db) => {
      if (data.clientId && !db.clients.some((c) => c.id === data.clientId)) throw new InputError("Client introuvable.");
      const now = new Date().toISOString();
      if (existing) {
        const t = db.tasks.find((x) => x.id === existing);
        if (!t) throw new InputError("Tâche introuvable.");
        const wasDone = t.status === "fait";
        Object.assign(t, data);
        t.doneAt = data.status === "fait" ? (wasDone ? t.doneAt : now) : "";
      } else {
        const t: Task = { id: newId(), ...data, createdAt: now, doneAt: data.status === "fait" ? now : "" };
        db.tasks.push(t);
        audit(db, "tache", `${t.kind === "intervention" ? "Intervention" : "Tâche"} créée : ${t.title}`);
      }
    });
  });
}

export async function setTaskStatus(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const tid = id(fd);
    const status = oneOf(fd, "status", STATUSES);
    await mutateDb((db) => {
      const t = db.tasks.find((x) => x.id === tid);
      if (!t) throw new InputError("Tâche introuvable.");
      t.status = status;
      t.doneAt = status === "fait" ? new Date().toISOString() : "";
    });
  });
}

export async function deleteTask(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const tid = id(fd);
    await mutateDb((db) => {
      const t = db.tasks.find((x) => x.id === tid);
      if (!t) throw new InputError("Tâche introuvable.");
      db.tasks = db.tasks.filter((x) => x.id !== tid);
      audit(db, "tache", `Supprimée : ${t.title}`);
    });
  });
}

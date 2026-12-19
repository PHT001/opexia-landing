"use server";

import { type ActionResult, runAction } from "../action-kit";
import { type InboundRequest, audit, mutateDb, newId, today } from "../db";
import { InputError, date, id, oneOf, optionalId, str } from "../validate";

// Congrega volontairement exclu : aucune donnée de patient dans l'admin.
const SITE_SLUGS = ["", "cedim", "emajor", "opexia"] as const;
const STATUSES = ["nouvelle", "en_cours", "traitee", "archivee"] as const;

function readRequest(fd: FormData) {
  return {
    receivedAt: date(fd, "receivedAt", { label: "Date" }) || today(),
    source: oneOf(fd, "source", ["email", "telephone", "formulaire", "whatsapp", "autre"] as const, "email"),
    siteSlug: oneOf(fd, "siteSlug", SITE_SLUGS, ""),
    name: str(fd, "name", { required: true, max: 120, label: "Nom / société" }),
    contact: str(fd, "contact", { max: 160, label: "Coordonnées" }),
    subject: str(fd, "subject", { required: true, max: 160, label: "Objet" }),
    message: str(fd, "message", { max: 4000, label: "Message", multiline: true }),
    status: oneOf(fd, "status", STATUSES, "nouvelle"),
    clientId: optionalId(fd, "clientId"),
  };
}

export async function saveRequest(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const data = readRequest(fd);
    const existing = fd.get("id") ? id(fd) : "";
    await mutateDb((db) => {
      if (data.clientId && !db.clients.some((c) => c.id === data.clientId)) throw new InputError("Client introuvable.");
      if (existing) {
        const r = db.requests.find((x) => x.id === existing);
        if (!r) throw new InputError("Demande introuvable.");
        Object.assign(r, data);
      } else {
        const r: InboundRequest = { id: newId(), ...data, createdAt: new Date().toISOString() };
        db.requests.push(r);
        audit(db, "demande", `Demande enregistrée : ${r.subject}`);
      }
    });
  });
}

export async function setRequestStatus(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const rid = id(fd);
    const status = oneOf(fd, "status", STATUSES);
    await mutateDb((db) => {
      const r = db.requests.find((x) => x.id === rid);
      if (!r) throw new InputError("Demande introuvable.");
      r.status = status;
    });
  });
}

/** Transforme une demande en tâche (et la passe « en cours »). */
export async function requestToTask(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const rid = id(fd);
    await mutateDb((db) => {
      const r = db.requests.find((x) => x.id === rid);
      if (!r) throw new InputError("Demande introuvable.");
      db.tasks.push({
        id: newId(),
        title: `Répondre : ${r.subject}`.slice(0, 160),
        kind: "tache",
        clientId: r.clientId,
        siteSlug: r.siteSlug === "opexia" ? "" : r.siteSlug,
        status: "a_faire",
        priority: "normale",
        dueDate: "",
        durationMin: 0,
        details: `Demande du ${r.receivedAt} (${r.name}).`,
        createdAt: new Date().toISOString(),
        doneAt: "",
      });
      if (r.status === "nouvelle") r.status = "en_cours";
    });
    return "Tâche créée.";
  });
}

export async function deleteRequest(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const rid = id(fd);
    await mutateDb((db) => {
      db.requests = db.requests.filter((x) => x.id !== rid);
    });
  });
}

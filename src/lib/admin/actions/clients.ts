"use server";

import { redirect } from "next/navigation";
import { type ActionResult, runAction } from "../action-kit";
import { CLIENT_SITES } from "../clients";
import { type Client, audit, mutateDb, newId } from "../db";
import { InputError, email, id, oneOf, phone, str } from "../validate";

const SITE_SLUGS = ["", ...CLIENT_SITES.map((c) => c.slug)] as const;

function readClient(fd: FormData) {
  return {
    name: str(fd, "name", { required: true, max: 120, label: "Nom" }),
    company: str(fd, "company", { max: 120, label: "Société" }),
    siteSlug: oneOf(fd, "siteSlug", SITE_SLUGS, ""),
    status: oneOf(fd, "status", ["actif", "prospect", "ancien"] as const, "actif"),
    email: email(fd, "email"),
    phone: phone(fd, "phone"),
    address: str(fd, "address", { max: 240, label: "Adresse", multiline: true }),
    siret: str(fd, "siret", { max: 20, label: "SIRET" }).replace(/\s/g, ""),
  };
}

export async function createClient(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let created = "";
  const res = await runAction(async () => {
    const data = readClient(fd);
    if (data.siret && !/^\d{9}(\d{5})?$/.test(data.siret)) throw new InputError("SIRET : 9 ou 14 chiffres.");
    await mutateDb((db) => {
      const now = new Date().toISOString();
      const c: Client = { id: newId(), ...data, contacts: [], notes: [], createdAt: now, updatedAt: now };
      db.clients.push(c);
      created = c.id;
      audit(db, "client", `Client créé : ${c.name}`);
    });
  });
  if (res.ok && created) redirect(`/admin/clients/${created}`);
  return res;
}

export async function updateClient(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const cid = id(fd);
    const data = readClient(fd);
    if (data.siret && !/^\d{9}(\d{5})?$/.test(data.siret)) throw new InputError("SIRET : 9 ou 14 chiffres.");
    await mutateDb((db) => {
      const c = db.clients.find((x) => x.id === cid);
      if (!c) throw new InputError("Client introuvable.");
      Object.assign(c, data, { updatedAt: new Date().toISOString() });
      audit(db, "client", `Fiche modifiée : ${c.name}`);
    });
  });
}

export async function deleteClient(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const res = await runAction(async () => {
    const cid = id(fd);
    await mutateDb((db) => {
      const c = db.clients.find((x) => x.id === cid);
      if (!c) throw new InputError("Client introuvable.");
      if (db.invoices.some((i) => i.clientId === cid && i.status !== "brouillon"))
        throw new InputError("Ce client a des factures émises : passe-le en « ancien » plutôt que de le supprimer.");
      db.clients = db.clients.filter((x) => x.id !== cid);
      db.invoices = db.invoices.filter((i) => i.clientId !== cid);
      db.subscriptions = db.subscriptions.filter((s) => s.clientId !== cid);
      for (const t of db.tasks) if (t.clientId === cid) t.clientId = "";
      for (const r of db.requests) if (r.clientId === cid) r.clientId = "";
      audit(db, "client", `Client supprimé : ${c.name}`);
    });
  });
  if (res.ok) redirect("/admin/clients");
  return res;
}

export async function addContact(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const cid = id(fd, "clientId");
    const contact = {
      id: newId(),
      name: str(fd, "name", { required: true, max: 120, label: "Nom" }),
      role: str(fd, "role", { max: 80, label: "Rôle" }),
      email: email(fd, "email"),
      phone: phone(fd, "phone"),
    };
    await mutateDb((db) => {
      const c = db.clients.find((x) => x.id === cid);
      if (!c) throw new InputError("Client introuvable.");
      if (c.contacts.length >= 30) throw new InputError("30 contacts maximum.");
      c.contacts.push(contact);
      c.updatedAt = new Date().toISOString();
    });
  });
}

export async function removeContact(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const cid = id(fd, "clientId");
    const ctid = id(fd, "contactId");
    await mutateDb((db) => {
      const c = db.clients.find((x) => x.id === cid);
      if (!c) throw new InputError("Client introuvable.");
      c.contacts = c.contacts.filter((x) => x.id !== ctid);
    });
  });
}

export async function addNote(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const cid = id(fd, "clientId");
    const text = str(fd, "text", { required: true, max: 2000, label: "Note", multiline: true });
    await mutateDb((db) => {
      const c = db.clients.find((x) => x.id === cid);
      if (!c) throw new InputError("Client introuvable.");
      if (c.notes.length >= 200) throw new InputError("200 notes maximum.");
      c.notes.unshift({ id: newId(), text, createdAt: new Date().toISOString() });
    });
  });
}

export async function removeNote(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const cid = id(fd, "clientId");
    const nid = id(fd, "noteId");
    await mutateDb((db) => {
      const c = db.clients.find((x) => x.id === cid);
      if (!c) throw new InputError("Client introuvable.");
      c.notes = c.notes.filter((x) => x.id !== nid);
    });
  });
}

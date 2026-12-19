"use server";

import { type ActionResult, runAction } from "../action-kit";
import { CONTENT_SOURCES, IMAGE_MAX_BYTES, TEXT_MAX, createPreview, loadSchema, publishEnabled, sniffImage } from "../content";
import { type ContentDraft, audit, loadDb, mutateDb } from "../db";
import { putBinary, removeKey } from "../store";
import { InputError, oneOf } from "../validate";

const SITES = Object.keys(CONTENT_SOURCES);
const emptyDraft = (): ContentDraft => ({ texts: {}, images: {}, updatedAt: "", lastPreview: null });

async function schemaFor(site: string) {
  const schema = await loadSchema(site);
  if (!schema) throw new InputError("Champs éditables non configurés pour ce site.");
  return schema;
}

/** Enregistre les textes modifiés en brouillon (rien n'est publié). */
export async function saveTexts(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const site = oneOf(fd, "site", SITES);
    const schema = await schemaFor(site);
    const updates: Record<string, string | null> = {};
    for (const f of schema.fields) {
      if (f.kind === "image") continue;
      const raw = fd.get(`f_${f.id}`);
      if (typeof raw !== "string") continue;
      const v = raw.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
      if (!v) throw new InputError(`« ${f.label} » ne peut pas être vide.`);
      if (v.length > TEXT_MAX) throw new InputError(`« ${f.label} » : ${TEXT_MAX} caractères maximum.`);
      updates[f.id] = v === f.value ? null : v;
    }
    let n = 0;
    await mutateDb((db) => {
      const d = (db.content[site] ??= emptyDraft());
      for (const [k, v] of Object.entries(updates)) {
        if (v === null) delete d.texts[k];
        else d.texts[k] = v;
      }
      n = Object.keys(d.texts).length;
      d.updatedAt = new Date().toISOString();
      audit(db, "contenu", `Brouillon ${site} enregistré (${n} texte(s) modifié(s))`);
    });
    return `Brouillon enregistré · ${n} texte(s) modifié(s).`;
  });
}

/** Envoi d'une photo : type réel vérifié, même format que l'original, métadonnées retirées. */
export async function uploadImage(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const site = oneOf(fd, "site", SITES);
    const schema = await schemaFor(site);
    const field = schema.fields.find((f) => f.id === fd.get("field") && f.kind === "image");
    if (!field || !field.mime) throw new InputError("Champ image inconnu.");
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new InputError("Choisis une image.");
    if (file.size > IMAGE_MAX_BYTES) throw new InputError("Image trop lourde (4 Mo maximum).");
    const input = Buffer.from(await file.arrayBuffer());
    const real = sniffImage(input);
    if (!real) throw new InputError("Format refusé : JPEG, PNG ou WebP uniquement.");

    // ré-encodage : retire EXIF/GPS, limite la taille, garde le format attendu par le site
    const sharp = (await import("sharp")).default;
    let img = sharp(input, { failOn: "error", limitInputPixels: 40_000_000 }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true });
    if (field.mime === "image/png") img = img.png({ compressionLevel: 9 });
    else if (field.mime === "image/webp") img = img.webp({ quality: 82 });
    else img = img.jpeg({ quality: 82, mozjpeg: true });
    let out: Buffer;
    try {
      out = await img.toBuffer();
    } catch {
      throw new InputError("Image illisible ou corrompue.");
    }
    const key = `uploads/${site}/${field.id}-${Date.now()}.${field.mime.split("/")[1].replace("jpeg", "jpg")}`;
    await putBinary(key, out, field.mime);
    let old: string | undefined;
    await mutateDb((db) => {
      const d = (db.content[site] ??= emptyDraft());
      old = d.images[field.id]?.key;
      d.images[field.id] = { key, mime: field.mime!, size: out.length, uploadedAt: new Date().toISOString() };
      d.updatedAt = new Date().toISOString();
      audit(db, "contenu", `Photo remplacée en brouillon : ${site} · ${field.label}`);
    });
    if (old && old !== key) await removeKey(old);
    return "Photo ajoutée au brouillon.";
  });
}

export async function resetField(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const site = oneOf(fd, "site", SITES);
    const fieldId = String(fd.get("field") ?? "");
    let old: string | undefined;
    await mutateDb((db) => {
      const d = db.content[site];
      if (!d) return;
      delete d.texts[fieldId];
      old = d.images[fieldId]?.key;
      delete d.images[fieldId];
      d.updatedAt = new Date().toISOString();
    });
    if (old) await removeKey(old);
  });
}

export async function discardDraft(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const site = oneOf(fd, "site", SITES);
    let keys: string[] = [];
    await mutateDb((db) => {
      const d = db.content[site];
      if (!d) return;
      keys = Object.values(d.images).map((i) => i.key);
      db.content[site] = { ...emptyDraft(), lastPreview: d.lastPreview };
      audit(db, "contenu", `Brouillon ${site} abandonné`);
    });
    await Promise.all(keys.map(removeKey));
    return "Brouillon abandonné.";
  });
}

/** Crée un déploiement d'APERÇU (jamais la production). */
export async function buildPreview(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const site = oneOf(fd, "site", SITES);
    const schema = await schemaFor(site);
    const db = await loadDb();
    const draft = db.content[site];
    if (!draft || (!Object.keys(draft.texts).length && !Object.keys(draft.images).length)) throw new InputError("Aucune modification en brouillon.");
    const res = await createPreview(site, schema, draft);
    await mutateDb((d) => {
      const cur = (d.content[site] ??= emptyDraft());
      cur.lastPreview = { url: res.url, deploymentId: res.deploymentId, createdAt: new Date().toISOString(), fields: res.changed };
      audit(d, "contenu", `Aperçu créé pour ${site} (${res.changed} modification(s))`);
    });
    return "Aperçu en cours de construction (1 à 3 min).";
  });
}

/** Mise en ligne : verrouillée tant que Marius n'a pas validé (variable ADMIN_CONTENT_PUBLISH). */
export async function publishLive(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    oneOf(fd, "site", SITES);
    if (!publishEnabled()) throw new InputError("Mise en ligne désactivée : en attente de la validation de Marius.");
    throw new InputError("Mise en ligne non automatisée : elle se fait manuellement après validation de l'aperçu.");
  });
}

import "server-only";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { readBinaryBuffer, readJson } from "./store";
import type { ContentDraft } from "./db";

/**
 * Édition de contenus des sites clients.
 *
 * Principe (aucune écriture en production) :
 *  1. la source actuelle du site est relue (dernier déploiement de production
 *     Vercel, ou dépôt GitHub public) ;
 *  2. les champs modifiés sont remplacés à l'endroit exact du fichier source
 *     (chaque texte d'origine est unique dans son fichier) ;
 *  3. un déploiement d'APERÇU (preview, jamais production) est créé.
 * La mise en ligne reste désactivée tant qu'ADMIN_CONTENT_PUBLISH n'est pas
 * explicitement activée — et même alors elle n'est pas automatique.
 */

export type FieldCtx = "jsx" | "html" | "js-dq" | "js-sq" | "js-bt" | "attr-dq";
export type ContentField = {
  id: string;
  section: string;
  label: string;
  kind: "text" | "textarea" | "image";
  file: string;
  ctx?: FieldCtx;
  original: string | null;
  value: string | null;
  mime?: string;
};
export type ContentSchema = { site: string; fields: ContentField[] };

type SourceDef =
  | { type: "vercel"; projectId: string; projectName: string; framework: string | null }
  | { type: "github"; repo: string; ref: string; projectId: string; projectName: string; framework: string | null };

export const CONTENT_SOURCES: Record<string, SourceDef> = {
  cedim: { type: "vercel", projectId: "prj_Oj9TtZIKxlcjonYFyi2DnjNQ6zH6", projectName: "cedim-crm", framework: "nextjs" },
  emajor: { type: "github", repo: "PHT001/emajor-site", ref: "main", projectId: "prj_KuR76FhYbFLUIB4D7oqjXRmerwKk", projectName: "emajor-site", framework: "nextjs" },
  congrega: { type: "vercel", projectId: "prj_BuaKCiuAwlax91h8EaZ2uKANWjUn", projectName: "congrega-psychanalyse", framework: null },
};

export const IMAGE_MAX_BYTES = 4 * 1024 * 1024;
export const TEXT_MAX = 1200;

export function publishEnabled(): boolean {
  return process.env.ADMIN_CONTENT_PUBLISH === "on";
}

export async function loadSchema(site: string): Promise<ContentSchema | null> {
  if (!CONTENT_SOURCES[site]) return null;
  const { data } = await readJson<ContentSchema>(`content/schema/${site}.json`);
  return data;
}

/* ───── Encodage selon le contexte syntaxique ───── */

export function encodeFor(ctx: FieldCtx, value: string): string {
  const v = value.replace(/\s+/g, " ").trim();
  switch (ctx) {
    case "jsx":
      return v
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\{/g, "&#123;")
        .replace(/\}/g, "&#125;");
    case "html":
      return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    case "attr-dq":
      return v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    case "js-dq":
      return v.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    case "js-sq":
      return v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    case "js-bt":
      return v.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
  }
}

/** Détecte le vrai type d'une image par ses premiers octets (on ne croit pas l'extension). */
export function sniffImage(buf: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/* ───── API Vercel ───── */

function vercelAuth() {
  const token = process.env.ADMIN_VERCEL_TOKEN;
  const team = process.env.ADMIN_VERCEL_TEAM_ID;
  if (!token || !team) throw new Error("Jeton Vercel absent : aperçu impossible.");
  return { token, team };
}

async function vercel(path: string, init: RequestInit = {}): Promise<Response> {
  const { token, team } = vercelAuth();
  const sep = path.includes("?") ? "&" : "?";
  return fetch(`https://api.vercel.com${path}${sep}teamId=${encodeURIComponent(team)}`, {
    ...init,
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(20_000),
    headers: { authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
}

async function latestProdDeployment(projectId: string): Promise<string> {
  const r = await vercel(`/v6/deployments?projectId=${projectId}&target=production&state=READY&limit=1`);
  if (!r.ok) throw new Error(`API Vercel ${r.status}`);
  const j = (await r.json()) as { deployments?: { uid: string }[] };
  const id = j.deployments?.[0]?.uid;
  if (!id) throw new Error("Aucun déploiement de production trouvé.");
  return id;
}

type TreeNode = { name: string; type: string; uid?: string; children?: TreeNode[] };

/** Fichiers source d'un déploiement CLI/API (chemin relatif → sha1). */
async function deploymentFiles(deploymentId: string): Promise<Map<string, string>> {
  const r = await vercel(`/v6/deployments/${deploymentId}/files`);
  if (!r.ok) throw new Error(`Arbre des fichiers indisponible (${r.status}).`);
  const tree = (await r.json()) as TreeNode[];
  const out = new Map<string, string>();
  const walk = (nodes: TreeNode[], prefix: string) => {
    for (const n of nodes) {
      const p = prefix ? `${prefix}/${n.name}` : n.name;
      if (n.type === "directory") walk(n.children ?? [], p);
      else if (n.uid) out.set(p, n.uid);
    }
  };
  // l'arbre contient « src » (sources envoyées) et parfois « out » (résultat de build)
  const srcDir = tree.find((n) => n.name === "src" && n.type === "directory");
  const root = srcDir ? srcDir.children ?? [] : tree;
  walk(root, "");
  return out;
}

async function deploymentFile(deploymentId: string, uid: string): Promise<Buffer> {
  const r = await vercel(`/v7/deployments/${deploymentId}/files/${uid}`);
  if (!r.ok) throw new Error(`Lecture du fichier impossible (${r.status}).`);
  const ct = r.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const j = (await r.json()) as { data?: string };
    if (typeof j.data === "string") return Buffer.from(j.data, "base64");
  }
  return Buffer.from(await r.arrayBuffer());
}

/* ───── GitHub (dépôt public, archive tar.gz) ───── */

function parseTar(buf: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let off = 0;
  let longName: string | null = null;
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512);
    if (header.every((b) => b === 0)) break;
    const name = header.toString("utf8", 0, 100).replace(/\0.*$/s, "");
    const prefix = header.toString("utf8", 345, 500).replace(/\0.*$/s, "");
    const size = parseInt(header.toString("ascii", 124, 136).replace(/\0.*$/s, "").trim() || "0", 8);
    const type = String.fromCharCode(header[156] || 48);
    const body = buf.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (type === "L") {
      longName = body.toString("utf8").replace(/\0.*$/s, "");
      continue;
    }
    if (type === "x" || type === "g") {
      const m = /\d+ path=([^\n]+)\n/.exec(body.toString("utf8"));
      if (m && type === "x") longName = m[1];
      continue;
    }
    const full = longName ?? (prefix ? `${prefix}/${name}` : name);
    longName = null;
    if (type !== "0" && type !== "\0") continue;
    // retire le dossier racine « depot-ref/ »
    const rel = full.split("/").slice(1).join("/");
    if (rel) files.set(rel, Buffer.from(body));
  }
  return files;
}

async function githubFiles(repo: string, ref: string): Promise<Map<string, Buffer>> {
  const r = await fetch(`https://codeload.github.com/${repo}/tar.gz/refs/heads/${ref}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  if (!r.ok) throw new Error(`Source GitHub indisponible (${r.status}).`);
  return parseTar(gunzipSync(Buffer.from(await r.arrayBuffer())));
}

/* ───── Lecture de la version actuelle d'une image ───── */

export async function currentImage(site: string, file: string): Promise<{ body: Buffer; mime: string } | null> {
  const src = CONTENT_SOURCES[site];
  if (!src) return null;
  let body: Buffer;
  if (src.type === "github") {
    const r = await fetch(`https://raw.githubusercontent.com/${src.repo}/${src.ref}/${file.split("/").map(encodeURIComponent).join("/")}`, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) return null;
    body = Buffer.from(await r.arrayBuffer());
  } else {
    const dep = await latestProdDeployment(src.projectId);
    const uid = (await deploymentFiles(dep)).get(file);
    if (!uid) return null;
    body = await deploymentFile(dep, uid);
  }
  const mime = sniffImage(body);
  return mime ? { body, mime } : null;
}

/* ───── Création d'un déploiement d'aperçu ───── */

const sha1 = (b: Buffer) => createHash("sha1").update(b).digest("hex");

async function uploadFile(body: Buffer): Promise<string> {
  const sha = sha1(body);
  const r = await vercel("/v2/files", {
    method: "POST",
    headers: { "content-type": "application/octet-stream", "x-vercel-digest": sha, "content-length": String(body.length) },
    body: new Uint8Array(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`Envoi d'un fichier refusé (${r.status}).`);
  return sha;
}

export type PreviewResult = { url: string; deploymentId: string; changed: number };

export async function createPreview(site: string, schema: ContentSchema, draft: ContentDraft): Promise<PreviewResult> {
  const src = CONTENT_SOURCES[site];
  if (!src) throw new Error("Site inconnu.");

  // 1) source actuelle
  let shaOf: Map<string, string>;
  let readText: (file: string) => Promise<string>;
  const bodies = new Map<string, Buffer>(); // sha → contenu (pour envoi éventuel)
  if (src.type === "vercel") {
    const dep = await latestProdDeployment(src.projectId);
    shaOf = await deploymentFiles(dep);
    readText = async (file) => {
      const uid = shaOf.get(file);
      if (!uid) throw new Error(`Fichier introuvable dans la source : ${file}`);
      return (await deploymentFile(dep, uid)).toString("utf8");
    };
  } else {
    const all = await githubFiles(src.repo, src.ref);
    shaOf = new Map();
    for (const [p, b] of all) {
      if (p.startsWith(".git/")) continue;
      const s = sha1(b);
      shaOf.set(p, s);
      bodies.set(s, b);
    }
    readText = async (file) => {
      const s = shaOf.get(file);
      const b = s ? bodies.get(s) : undefined;
      if (!b) throw new Error(`Fichier introuvable dans la source : ${file}`);
      return b.toString("utf8");
    };
  }

  // 2) application des modifications
  const patched = new Map<string, Buffer>(); // fichier → nouveau contenu
  let changed = 0;
  const textEdits = schema.fields.filter((f) => f.kind !== "image" && draft.texts[f.id] !== undefined && draft.texts[f.id] !== f.value);
  const byFile = new Map<string, ContentField[]>();
  for (const f of textEdits) byFile.set(f.file, [...(byFile.get(f.file) ?? []), f]);
  for (const [file, fields] of byFile) {
    let text = await readText(file);
    for (const f of fields) {
      if (!f.original || !f.ctx) continue;
      const count = text.split(f.original).length - 1;
      if (count !== 1) throw new Error(`« ${f.label} » : le texte d'origine a changé sur le site (champ à revoir).`);
      text = text.replace(f.original, () => encodeFor(f.ctx!, draft.texts[f.id]));
      changed++;
    }
    patched.set(file, Buffer.from(text, "utf8"));
  }
  for (const f of schema.fields) {
    const img = draft.images[f.id];
    if (f.kind !== "image" || !img) continue;
    if (!shaOf.has(f.file)) throw new Error(`Image introuvable dans la source : ${f.file}`);
    const buf = await readBinaryBuffer(img.key);
    if (!buf) throw new Error(`Fichier envoyé introuvable pour « ${f.label} ».`);
    patched.set(f.file, buf);
    changed++;
  }
  if (!changed) throw new Error("Aucune modification à prévisualiser.");

  // 3) liste finale (sha) + envoi des fichiers modifiés
  const files: { file: string; sha: string; size?: number }[] = [];
  for (const [file, sha] of shaOf) {
    const p = patched.get(file);
    if (p) {
      const s = await uploadFile(p);
      files.push({ file, sha: s, size: p.length });
    } else {
      files.push({ file, sha, ...(bodies.has(sha) ? { size: bodies.get(sha)!.length } : {}) });
    }
  }

  const body = JSON.stringify({
    name: src.projectName,
    project: src.projectId,
    files,
    projectSettings: { framework: src.framework },
    meta: { source: "opexia-admin", kind: "content-preview" },
  });

  // 4) création (jamais target=production) ; on complète les fichiers manquants si besoin
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await vercel("/v13/deployments?skipAutoDetectionConfirmation=1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: AbortSignal.timeout(30_000),
    });
    const j = (await r.json()) as { id?: string; url?: string; error?: { code?: string; message?: string; missing?: string[] } };
    if (r.ok && j.id && j.url) return { url: `https://${j.url}`, deploymentId: j.id, changed };
    if (j.error?.code === "missing_files" && j.error.missing?.length) {
      const missing = j.error.missing;
      for (let i = 0; i < missing.length; i += 8) {
        await Promise.all(
          missing.slice(i, i + 8).map(async (sha) => {
            const b = bodies.get(sha) ?? [...patched.values()].find((x) => sha1(x) === sha);
            if (!b) throw new Error("Fichier source manquant côté Vercel.");
            await uploadFile(b);
          }),
        );
      }
      continue;
    }
    throw new Error(`Création de l'aperçu refusée : ${j.error?.message?.slice(0, 120) ?? r.status}`);
  }
  throw new Error("Création de l'aperçu impossible (fichiers manquants).");
}

export async function previewState(deploymentId: string): Promise<string> {
  try {
    const r = await vercel(`/v13/deployments/${deploymentId}`);
    if (!r.ok) return "inconnu";
    const j = (await r.json()) as { readyState?: string };
    return j.readyState ?? "inconnu";
  } catch {
    return "inconnu";
  }
}

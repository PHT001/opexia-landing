import "server-only";
import { BlobPreconditionFailedError, del, put } from "@vercel/blob";

/**
 * Stockage privé et durable de l'admin : Vercel Blob en accès « private »
 * (store dédié, jeton en variable d'environnement preview uniquement).
 * Rien n'est lisible sans le jeton : une URL de blob seule renvoie 403.
 *
 * Écritures concurrentes : contrôle optimiste par ETag (ifMatch) + nouvel essai.
 */

const TOKEN_ENV = "ADMIN_READ_WRITE_TOKEN";

export class StoreUnavailableError extends Error {
  constructor() {
    super("Stockage non configuré (jeton Blob absent).");
  }
}

function token(): string {
  const t = process.env[TOKEN_ENV];
  if (!t) throw new StoreUnavailableError();
  return t;
}

export function isStoreConfigured(): boolean {
  return Boolean(process.env[TOKEN_ENV]);
}

/**
 * Lecture directe à l'origine, sans aucun cache (ni CDN, ni mémoïsation Next.js :
 * sinon une nouvelle tentative relirait l'ancienne version et l'ETag ne
 * correspondrait jamais).
 */
async function originFetch(key: string): Promise<Response> {
  const t = token();
  const storeId = /^vercel_blob_rw_([A-Za-z0-9]+)_/.exec(t)?.[1];
  if (!storeId) throw new StoreUnavailableError();
  const url = `https://${storeId.toLowerCase()}.private.blob.vercel-storage.com/${key.split("/").map(encodeURIComponent).join("/")}?cache=0&n=${crypto.randomUUID()}`;
  return fetch(url, { cache: "no-store", headers: { authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(15_000) });
}

export async function readJson<T>(key: string): Promise<{ data: T | null; etag: string | null }> {
  const res = await originFetch(key);
  if (res.status === 404) return { data: null, etag: null };
  if (!res.ok) throw new Error(`Lecture du stockage impossible (${res.status}).`);
  const text = await res.text();
  // ETag « faible » (W/…) renvoyé quand la réponse est compressée : même valeur
  const etag = res.headers.get("etag")?.replace(/^W\//, "") ?? null;
  return { data: JSON.parse(text) as T, etag };
}

export async function writeJson(key: string, data: unknown, etag: string | null): Promise<void> {
  await put(key, JSON.stringify(data), {
    access: "private",
    token: token(),
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
    ...(etag ? { ifMatch: etag } : {}),
  });
}

/** Lecture-modification-écriture avec reprise en cas d'écriture concurrente. */
export async function updateJson<T>(
  key: string,
  fallback: () => T,
  mutate: (draft: T) => void | Promise<void>,
): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, etag } = await readJson<T>(key);
    const draft = data ?? fallback();
    await mutate(draft);
    try {
      await writeJson(key, draft, etag);
      return draft;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) continue;
      throw e;
    }
  }
  throw new Error("Conflit d'écriture, réessaie.");
}

export async function putBinary(key: string, body: Buffer, contentType: string): Promise<void> {
  await put(key, body, {
    access: "private",
    token: token(),
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType,
  });
}

export async function readBinary(key: string): Promise<{ body: ReadableStream<Uint8Array>; contentType: string } | null> {
  const res = await originFetch(key);
  if (!res.ok || !res.body) return null;
  return { body: res.body, contentType: res.headers.get("content-type") || "application/octet-stream" };
}

export async function readBinaryBuffer(key: string): Promise<Buffer | null> {
  const r = await readBinary(key);
  if (!r) return null;
  return Buffer.from(await new Response(r.body).arrayBuffer());
}

export async function removeKey(key: string): Promise<void> {
  try {
    await del(key, { token: token() });
  } catch {
    /* déjà absent */
  }
}

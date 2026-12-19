/**
 * Session admin signée (HMAC-SHA256, Web Crypto) — utilisable dans le proxy
 * comme dans les routes Node. Aucun secret ici : tout vient des variables
 * d'environnement Vercel.
 *
 * Format du jeton : base64url(payload JSON) + "." + base64url(signature)
 */

export const SESSION_COOKIE = "__Host-opx_admin";
export const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 h

export type SessionPayload = { sub: "admin"; iat: number; exp: number; v: 1 };

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function getSecret(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET;
  return s && s.length >= 32 ? s : null;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createSessionToken(): Promise<string> {
  const secret = getSecret();
  if (!secret) throw new Error("ADMIN_SESSION_SECRET manquant");
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = { sub: "admin", iat: now, exp: now + SESSION_TTL_SECONDS, v: 1 };
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
  return `${body}.${b64url(sig)}`;
}

/** Vérifie signature (comparaison à temps constant via subtle.verify) + expiration. */
export async function verifySessionToken(token: string | undefined | null): Promise<boolean> {
  return (await readSessionToken(token)) !== null;
}

/** Comme verifySessionToken, mais renvoie le contenu (pour la révocation des sessions). */
export async function readSessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || token.length > 512) return null;
  const secret = getSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  try {
    const key = await hmacKey(secret);
    const sigBytes = fromB64url(sig);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as unknown as ArrayBuffer,
      enc.encode(body),
    );
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as SessionPayload;
    if (payload.sub !== "admin" || payload.v !== 1) return null;
    const now = Math.floor(Date.now() / 1000);
    const valid = typeof payload.exp === "number" && payload.exp > now && payload.iat <= now + 60;
    return valid ? payload : null;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};

import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";

/**
 * Connexion « Continuer avec Google » (Google Identity Services).
 *
 * Variables d'environnement (jamais dans le code) :
 *  - ADMIN_GOOGLE_CLIENT_ID : ID client OAuth « Application Web » (public par nature)
 *  - ADMIN_GOOGLE_EMAIL     : la SEULE adresse autorisée (comparaison stricte)
 *  - ADMIN_SESSION_SECRET   : déjà utilisé par la session, signe aussi le nonce
 *
 * Le mot de passe + 2FA reste disponible en secours.
 */

export const NONCE_COOKIE = "__Host-opx_gnonce";
export const NONCE_TTL_SECONDS = 10 * 60;

export function googleClientId(): string | null {
  const id = process.env.ADMIN_GOOGLE_CLIENT_ID?.trim();
  return id && /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id) ? id : null;
}

function allowedEmail(): string | null {
  const e = process.env.ADMIN_GOOGLE_EMAIL?.trim().toLowerCase();
  return e && e.includes("@") ? e : null;
}

export function isGoogleConfigured(): boolean {
  return Boolean(googleClientId() && allowedEmail() && (process.env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32);
}

/* ───────── Nonce signé (cookie httpOnly, usage unique) ───────── */

function sign(data: string): string {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET as string)
    .update("gnonce:" + data)
    .digest("base64url");
}

/** Renvoie le nonce à donner à Google + la valeur du cookie qui le scelle. */
export function issueNonce(): { nonce: string; cookie: string } {
  const nonce = randomBytes(24).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + NONCE_TTL_SECONDS;
  const body = `${nonce}.${exp}`;
  return { nonce, cookie: `${body}.${sign(body)}` };
}

/** Lit le cookie et renvoie le nonce s'il est authentique et non expiré. */
export function readNonce(cookie: string | undefined): string | null {
  if (!cookie || cookie.length > 256) return null;
  const parts = cookie.split(".");
  if (parts.length !== 3) return null;
  const [nonce, expStr, sig] = parts;
  const expected = Buffer.from(sign(`${nonce}.${expStr}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const exp = Number(expStr);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) return null;
  return nonce;
}

/* ───────── Vérification du jeton d'identité ───────── */

let client: OAuth2Client | null = null;

/** Nonces déjà consommés (anti-rejeu, par instance). */
const usedNonces = new Map<string, number>();

/**
 * Vérifie le jeton Google : signature (clés publiques Google), aud, iss, exp
 * (via google-auth-library), puis email_verified, nonce et adresse autorisée.
 * Renvoie true seulement si TOUT est bon.
 */
export async function verifyGoogleCredential(credential: string, expectedNonce: string): Promise<boolean> {
  const clientId = googleClientId();
  const email = allowedEmail();
  if (!clientId || !email) return false;
  if (typeof credential !== "string" || credential.length > 4096) return false;
  client ??= new OAuth2Client();
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    const p = ticket.getPayload();
    if (!p) return false;
    if (p.aud !== clientId) return false;
    if (p.iss !== "accounts.google.com" && p.iss !== "https://accounts.google.com") return false;
    if (typeof p.exp !== "number" || p.exp * 1000 < Date.now()) return false;
    if (p.email_verified !== true) return false;
    if (typeof p.nonce !== "string") return false;
    const a = Buffer.from(p.nonce), b = Buffer.from(expectedNonce);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
    if ((p.email ?? "").toLowerCase() !== email) return false;
    const now = Date.now();
    for (const [n, exp] of usedNonces) if (exp < now) usedNonces.delete(n);
    if (usedNonces.has(expectedNonce)) return false;
    usedNonces.set(expectedNonce, now + NONCE_TTL_SECONDS * 1000);
    return true;
  } catch {
    return false;
  }
}

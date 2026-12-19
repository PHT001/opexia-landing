import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Vérification des identifiants admin (Node runtime uniquement).
 *
 * Variables d'environnement (jamais dans le code) :
 *  - ADMIN_PASSWORD_HASH : "scrypt$N$r$p$<sel b64>$<hash b64>"
 *  - ADMIN_TOTP_SECRET   : secret TOTP en base32 (RFC 6238, SHA-1, 6 chiffres, 30 s)
 */

/* ───────── Mot de passe (scrypt) ───────── */

export function verifyPassword(password: string): boolean {
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (!stored || typeof password !== "string" || password.length > 256) return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, nStr, rStr, pStr, saltB64, hashB64] = parts;
  const N = Number(nStr), r = Number(rStr), p = Number(pStr);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");
  try {
    const actual = scryptSync(password.normalize("NFKC"), salt, expected.length, {
      N, r, p, maxmem: 256 * N * r,
    });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/* ───────── TOTP (RFC 6238) ───────── */

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error("base32 invalide");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(secret: Buffer, counter: number): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", secret).update(buf).digest();
  const offset = h[h.length - 1] & 0x0f;
  const code =
    (((h[offset] & 0x7f) << 24) | (h[offset + 1] << 16) | (h[offset + 2] << 8) | h[offset + 3]) %
    1_000_000;
  return code.toString().padStart(6, "0");
}

/** Pas déjà utilisés (anti-rejeu, par instance). */
const usedSteps = new Map<number, number>();

/** Vérifie le code (fenêtre ±1 pas de 30 s), refuse un code déjà utilisé. */
export function verifyTotp(code: string): boolean {
  const secretB32 = process.env.ADMIN_TOTP_SECRET;
  if (!secretB32 || typeof code !== "string" || !/^\d{6}$/.test(code)) return false;
  let secret: Buffer;
  try {
    secret = base32Decode(secretB32);
  } catch {
    return false;
  }
  const step = Math.floor(Date.now() / 1000 / 30);
  const now = Date.now();
  for (const [s, exp] of usedSteps) if (exp < now) usedSteps.delete(s);
  let matched: number | null = null;
  for (const w of [-1, 0, 1]) {
    const expected = Buffer.from(hotp(secret, step + w));
    const given = Buffer.from(code);
    // pas de court-circuit : on parcourt toujours les 3 fenêtres
    if (timingSafeEqual(expected, given) && matched === null) matched = step + w;
  }
  if (matched === null || usedSteps.has(matched)) return false;
  usedSteps.set(matched, now + 2 * 60_000);
  return true;
}

/* ───────── Limite de tentatives ───────── */

const WINDOW_MS = 15 * 60_000;
const MAX_PER_IP = 5;
const MAX_GLOBAL = 20;
const attempts = new Map<string, { count: number; resetAt: number }>();

function bump(key: string, max: number): boolean {
  const now = Date.now();
  if (attempts.size > 5_000) {
    for (const [k, v] of attempts) if (v.resetAt < now) attempts.delete(k);
  }
  const e = attempts.get(key);
  if (!e || e.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  e.count += 1;
  return e.count <= max;
}

/** true = tentative autorisée. Limite par IP + plafond global (par instance). */
export function allowAttempt(ip: string): boolean {
  const okIp = bump(`ip:${ip}`, MAX_PER_IP);
  const okGlobal = bump("global", MAX_GLOBAL);
  return okIp && okGlobal;
}

export function resetAttempts(ip: string): void {
  attempts.delete(`ip:${ip}`);
}

export function isAdminConfigured(): boolean {
  return Boolean(
    process.env.ADMIN_PASSWORD_HASH &&
      process.env.ADMIN_TOTP_SECRET &&
      (process.env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32,
  );
}

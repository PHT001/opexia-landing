import "server-only";

/** Petits validateurs d'entrée (FormData) — tout est borné et nettoyé. */

export class InputError extends Error {}

const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function str(fd: FormData, name: string, opts: { max?: number; required?: boolean; label?: string; multiline?: boolean } = {}): string {
  const { max = 200, required = false, label = name, multiline = false } = opts;
  const raw = fd.get(name);
  let v = typeof raw === "string" ? raw.replace(CTRL, "") : "";
  v = multiline ? v.replace(/\r\n/g, "\n").trim() : v.replace(/\s+/g, " ").trim();
  if (required && !v) throw new InputError(`${label} : champ obligatoire.`);
  if (v.length > max) throw new InputError(`${label} : ${max} caractères maximum.`);
  return v;
}

export function oneOf<T extends string>(fd: FormData, name: string, values: readonly T[], fallback?: T): T {
  const v = fd.get(name);
  if (typeof v === "string" && (values as readonly string[]).includes(v)) return v as T;
  if (fallback !== undefined) return fallback;
  throw new InputError(`Valeur invalide (${name}).`);
}

export function email(fd: FormData, name: string, label = "E-mail"): string {
  const v = str(fd, name, { max: 160, label });
  if (v && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v)) throw new InputError(`${label} : adresse invalide.`);
  return v.toLowerCase();
}

export function phone(fd: FormData, name: string, label = "Téléphone"): string {
  const v = str(fd, name, { max: 30, label });
  if (v && !/^[+0-9 ().-]{6,30}$/.test(v)) throw new InputError(`${label} : numéro invalide.`);
  return v;
}

export function date(fd: FormData, name: string, opts: { required?: boolean; label?: string } = {}): string {
  const v = str(fd, name, { max: 10, ...opts });
  if (v && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) throw new InputError(`${opts.label ?? name} : date invalide.`);
  return v;
}

/** Montant en euros (« 49,90 ») → centimes. */
export function euros(fd: FormData, name: string, opts: { required?: boolean; label?: string; min?: number } = {}): number {
  const v = str(fd, name, { max: 16, ...opts }).replace(/\s/g, "").replace(",", ".");
  if (!v) return 0;
  if (!/^-?\d+(\.\d{1,2})?$/.test(v)) throw new InputError(`${opts.label ?? name} : montant invalide.`);
  const c = Math.round(parseFloat(v) * 100);
  if (c < (opts.min ?? 0) || c > 100_000_000) throw new InputError(`${opts.label ?? name} : montant hors limites.`);
  return c;
}

export function int(fd: FormData, name: string, opts: { min?: number; max?: number; label?: string } = {}): number {
  const { min = 0, max = 1_000_000, label = name } = opts;
  const v = str(fd, name, { max: 12, label }).replace(",", ".");
  if (!v) return min;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new InputError(`${label} : nombre invalide.`);
  return n;
}

export function id(fd: FormData, name = "id"): string {
  const v = fd.get(name);
  if (typeof v !== "string" || !/^[a-z0-9]{6,32}$/.test(v)) throw new InputError("Identifiant invalide.");
  return v;
}

export function optionalId(fd: FormData, name: string): string {
  const v = fd.get(name);
  if (v === null || v === "") return "";
  if (typeof v !== "string" || !/^[a-z0-9]{6,32}$/.test(v)) throw new InputError("Identifiant invalide.");
  return v;
}

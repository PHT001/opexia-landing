const TZ = "Europe/Paris";

export function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ }).format(new Date(iso));
}

export function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ,
  }).format(new Date(iso));
}

export function fmtTime(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: TZ }).format(new Date(iso));
}

export function relDays(days: number): string {
  if (days < 0) return `expiré depuis ${-days} j`;
  if (days === 0) return "aujourd'hui";
  if (days < 60) return `dans ${days} j`;
  const months = Math.round(days / 30.4);
  if (months < 24) return `dans ${months} mois`;
  return `dans ${Math.round(days / 365)} ans`;
}

export function relAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return "il y a moins d'1 h";
  if (h < 48) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 60) return `il y a ${d} j`;
  return `il y a ${Math.round(d / 30.4)} mois`;
}

export type Tone = "ok" | "warn" | "bad" | "muted";

export function toneForDays(days: number, warn = 30, bad = 7): Tone {
  if (days <= bad) return "bad";
  if (days <= warn) return "warn";
  return "ok";
}

export function toneForMs(ms: number): Tone {
  if (ms > 2500) return "bad";
  if (ms > 1000) return "warn";
  return "ok";
}

export function euro(cents: number): string {
  return (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

/** Centimes → saisie « 49,90 » */
export function centsInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function fmtDay(iso: string): string {
  if (!iso) return "—";
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

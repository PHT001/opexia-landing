import "server-only";
import tls from "node:tls";
import { promises as dns } from "node:dns";
import type { ClientSite } from "./clients";

/**
 * Contrôles en direct, tous en lecture seule :
 *  - disponibilité + temps de réponse (requête HTTPS GET sur la page d'accueil)
 *  - certificat SSL (poignée de main TLS, lecture du certificat)
 *  - échéance du domaine (RDAP public de l'AFNIC pour les .fr)
 *  - dernier déploiement de production (API Vercel, jeton en variable d'env)
 *  - DNS (fournisseur e-mail via MX, simple lecture)
 */

export type Check<T> = { ok: true; data: T } | { ok: false; error: string };

export type UptimeData = { status: number; ms: number; up: boolean; finalUrl: string };
export type SslData = { issuer: string; validTo: string; daysLeft: number; subject: string };
export type DomainData = { expiresAt: string; daysLeft: number; registrar: string | null };
export type DeployData = {
  state: string;
  createdAt: string;
  url: string;
  source: string;
  commit: string | null;
};
export type DnsData = { mx: string[]; mailProvider: string | null };

export type SiteStatus = {
  slug: string;
  checkedAt: string;
  uptime: Check<UptimeData>;
  ssl: Check<SslData>;
  domain: Check<DomainData>;
  deploy: Check<DeployData>;
  dns: Check<DnsData>;
};

const DAY = 86_400_000;
const TIMEOUT = 8_000;

async function wrap<T>(fn: () => Promise<T>): Promise<Check<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 160) : "erreur" };
  }
}

async function checkUptime(domain: string): Promise<UptimeData> {
  const t0 = performance.now();
  const res = await fetch(`https://${domain}/`, {
    method: "GET",
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
    headers: { "user-agent": "OpexIA-Monitor/1.0 (+https://opexia-agency.com)" },
  });
  // on lit le corps pour mesurer une vraie réponse complète
  await res.arrayBuffer();
  const ms = Math.round(performance.now() - t0);
  return { status: res.status, ms, up: res.status >= 200 && res.status < 400, finalUrl: res.url };
}

function checkSsl(domain: string): Promise<SslData> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      { host: domain, port: 443, servername: domain, timeout: TIMEOUT },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        if (!cert || !cert.valid_to) return reject(new Error("certificat illisible"));
        const validTo = new Date(cert.valid_to);
        const issuer = (cert.issuer as Record<string, string> | undefined)?.O ||
          (cert.issuer as Record<string, string> | undefined)?.CN || "inconnu";
        const subject = (cert.subject as Record<string, string> | undefined)?.CN || domain;
        resolve({
          issuer,
          subject,
          validTo: validTo.toISOString(),
          daysLeft: Math.floor((validTo.getTime() - Date.now()) / DAY),
        });
      },
    );
    socket.on("timeout", () => {
      socket.destroy();
      reject(new Error("délai TLS dépassé"));
    });
    socket.on("error", (e) => reject(e));
  });
}

async function checkDomain(domain: string): Promise<DomainData> {
  const tld = domain.split(".").pop();
  const base = tld === "fr" ? "https://rdap.nic.fr" : "https://rdap.org";
  const res = await fetch(`${base}/domain/${domain}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
    headers: { accept: "application/rdap+json" },
  });
  if (!res.ok) throw new Error(`RDAP ${res.status}`);
  const j = (await res.json()) as {
    events?: { eventAction: string; eventDate: string }[];
    entities?: { roles?: string[]; vcardArray?: [string, [string, unknown, string, string][]] }[];
  };
  const exp = j.events?.find((e) => e.eventAction === "expiration")?.eventDate;
  if (!exp) throw new Error("échéance absente du RDAP");
  const reg = j.entities?.find((e) => e.roles?.includes("registrar"));
  const fn = reg?.vcardArray?.[1]?.find((v) => v[0] === "fn")?.[3] ?? null;
  return {
    expiresAt: new Date(exp).toISOString(),
    daysLeft: Math.floor((new Date(exp).getTime() - Date.now()) / DAY),
    registrar: typeof fn === "string" ? fn : null,
  };
}

async function checkDeploy(project: string): Promise<DeployData> {
  const token = process.env.ADMIN_VERCEL_TOKEN;
  const team = process.env.ADMIN_VERCEL_TEAM_ID;
  if (!token || !team) throw new Error("non branché (jeton Vercel absent)");
  const res = await fetch(
    `https://api.vercel.com/v6/deployments?teamId=${encodeURIComponent(team)}&app=${encodeURIComponent(project)}&target=production&limit=1`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { authorization: `Bearer ${token}` },
    },
  );
  if (!res.ok) throw new Error(`API Vercel ${res.status}`);
  const j = (await res.json()) as {
    deployments?: {
      state?: string;
      readyState?: string;
      created: number;
      url: string;
      source?: string;
      meta?: Record<string, string>;
    }[];
  };
  const d = j.deployments?.[0];
  if (!d) throw new Error("aucun déploiement de production");
  const msg = d.meta?.githubCommitMessage?.split("\n")[0] ?? null;
  return {
    state: d.state || d.readyState || "?",
    createdAt: new Date(d.created).toISOString(),
    url: d.url,
    source: d.meta?.githubCommitRef ? `git · ${d.meta.githubCommitRef}` : d.source || "cli / api",
    commit: msg ? msg.slice(0, 90) : null,
  };
}

function mailProviderFromMx(mx: string[]): string | null {
  const s = mx.join(" ").toLowerCase();
  if (s.includes("google") || s.includes("googlemail")) return "Google Workspace";
  if (s.includes("infomaniak")) return "Infomaniak";
  if (s.includes("ovh")) return "OVH";
  if (s.includes("outlook") || s.includes("protection.outlook")) return "Microsoft 365";
  if (s.includes("zoho")) return "Zoho";
  if (!mx.length) return null;
  // fournisseur inconnu : on affiche le domaine du serveur MX (ex. arobiz.pro)
  return mx[0].split(".").slice(-2).join(".");
}

async function checkDns(domain: string): Promise<DnsData> {
  const mx = await Promise.race([
    dns.resolveMx(domain),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error("délai DNS dépassé")), TIMEOUT)),
  ]);
  const hosts = mx.sort((a, b) => a.priority - b.priority).map((m) => m.exchange);
  return { mx: hosts, mailProvider: mailProviderFromMx(hosts) };
}

export async function checkSite(site: ClientSite): Promise<SiteStatus> {
  const [uptime, ssl, domain, deploy, dnsRes] = await Promise.all([
    wrap(() => checkUptime(site.domain)),
    wrap(() => checkSsl(site.domain)),
    wrap(() => checkDomain(site.domain)),
    wrap(() => checkDeploy(site.vercelProject)),
    wrap(() => checkDns(site.domain)),
  ]);
  return {
    slug: site.slug,
    checkedAt: new Date().toISOString(),
    uptime,
    ssl,
    domain,
    deploy,
    dns: dnsRes,
  };
}

export async function checkAll(sites: ClientSite[]): Promise<SiteStatus[]> {
  return Promise.all(sites.map(checkSite));
}

/* ───── Authentification des e-mails (lecture DNS seule) ───── */

export type MailAuthData = { spf: string | null; dmarc: string | null; dmarcPolicy: string | null };

async function txt(name: string): Promise<string[]> {
  try {
    const rec = await Promise.race([
      dns.resolveTxt(name),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("délai DNS dépassé")), TIMEOUT)),
    ]);
    return rec.map((r) => r.join(""));
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ENODATA" || code === "ENOTFOUND") return [];
    throw e;
  }
}

export async function checkMailAuth(domain: string): Promise<Check<MailAuthData>> {
  return wrap(async () => {
    const [root, dm] = await Promise.all([txt(domain), txt(`_dmarc.${domain}`)]);
    const spf = root.find((r) => r.toLowerCase().startsWith("v=spf1")) ?? null;
    const dmarc = dm.find((r) => r.toLowerCase().startsWith("v=dmarc1")) ?? null;
    const policy = dmarc ? /;\s*p=([a-z]+)/i.exec(dmarc)?.[1]?.toLowerCase() ?? null : null;
    return { spf, dmarc, dmarcPolicy: policy };
  });
}

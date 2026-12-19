/* eslint-disable @next/next/no-img-element -- petits fichiers locaux, pas d'optimisation utile */
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

/**
 * Logo du fournisseur ou du client d'une opération, depuis /admin/logos (fichiers locaux).
 * Marques : SVG Simple Icons (CC0) ; Shine : icône officielle shine.fr.
 * Le premier motif qui correspond gagne : les fournisseurs passent avant les clients
 * (« Frais Stripe · paiement carte E-Major » → Stripe).
 */
type Brand = { match: RegExp; file: string; bg?: string; fit?: string };

const BRANDS: Brand[] = [
  { match: /\bstripe\b/i, file: "stripe.svg" },
  { match: /\bvercel\b/i, file: "vercel.svg" },
  { match: /\bapple\b/i, file: "apple.svg" },
  { match: /\bresend\b/i, file: "resend.svg" },
  { match: /\bshine\b/i, file: "shine.png", fit: "h-full w-full object-cover" },
  { match: /\bovh(cloud)?\b/i, file: "ovh.svg" },
  { match: /\binfomaniak\b/i, file: "infomaniak.svg" },
  { match: /\bgithub\b/i, file: "github.svg" },
  { match: /\bgoogle\b/i, file: "google.svg" },
  { match: /\bcloudflare\b/i, file: "cloudflare.svg" },
  { match: /\bsupabase\b/i, file: "supabase.svg" },
  { match: /\b(anthropic|claude)\b/i, file: "anthropic.svg" },
  { match: /\be-?major\b/i, file: "emajor.png", bg: "#0f0f0f", fit: "h-full w-full object-cover" },
  { match: /\bcedim\b/i, file: "cedim.png", fit: "w-[84%] object-contain" },
  { match: /\bcongrega\b/i, file: "congrega.svg", bg: "#0f1814", fit: "h-full w-full object-cover" },
];

const brandOf = (name: string) => BRANDS.find((b) => b.match.test(name));

const initials = (name: string) =>
  name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

export function VendorAvatar({ name, kind }: { name: string; kind: "in" | "out" }) {
  const b = brandOf(name);
  const Arrow = kind === "in" ? ArrowDownLeft : ArrowUpRight;
  return (
    <span className="relative h-8 w-8 shrink-0">
      <span
        className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-[var(--a-border-strong)] text-[11.5px] font-semibold text-[var(--a-text-2)]"
        style={{ background: b ? (b.bg ?? "#ffffff") : "var(--a-panel-2)" }}
        aria-hidden
      >
        {b ? <img src={`/admin/logos/${b.file}`} alt="" className={b.fit ?? "h-[18px] w-[18px]"} /> : initials(name)}
      </span>
      <span
        role="img"
        aria-label={kind === "in" ? "Entrée" : "Sortie"}
        className="absolute -bottom-1 -right-1 flex h-[15px] w-[15px] items-center justify-center rounded-full border border-[var(--a-border)] bg-[var(--a-panel)]"
        style={{ color: kind === "in" ? "var(--a-green)" : "var(--a-red)" }}
      >
        <Arrow size={10} strokeWidth={2.6} aria-hidden />
      </span>
    </span>
  );
}

/** Version miniature pour les pastilles du calendrier (rien si la marque est inconnue). */
export function VendorMark({ name }: { name: string }) {
  const b = brandOf(name);
  if (!b) return null;
  return (
    <span className="mr-1 inline-flex h-[13px] w-[13px] items-center justify-center overflow-hidden rounded-[3px] align-[-2px]" style={{ background: b.bg ?? "#ffffff" }} aria-hidden>
      <img src={`/admin/logos/${b.file}`} alt="" className={b.fit ?? "h-[10px] w-[10px]"} />
    </span>
  );
}

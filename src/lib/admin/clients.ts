/**
 * Registre des sites clients gérés par OpexIA.
 * Uniquement des informations publiques (domaines, noms de projets Vercel).
 * Aucune donnée client/patient, aucun secret.
 *
 * Structure prévue pour la suite :
 *  - étape 2 : `content` (édition textes / photos, par site)
 *  - étape 3 : `billing` (abonnement, factures, notes)
 */

export type SourceState = "branche" | "non_branche" | "exclu";

export type DataSource = {
  state: SourceState;
  /** Explication courte affichée dans l'admin */
  note: string;
};

export type ClientSite = {
  slug: string;
  name: string;
  tagline: string;
  domain: string;
  logo: string;
  logoBg: string;
  vercelProject: string;
  registrar: string;
  /** Vide si l'accès au compte du registrar n'est pas connu */
  registrarUrl: string;
  /** Sources de données (on n'affiche jamais de chiffre inventé) */
  sources: {
    visits: DataSource;
    contacts: DataSource;
  };
  links: { label: string; href: string }[];
  /** Étape 2 — prévu, non construit */
  content: { enabled: false; plannedSections: string[] };
  /** Étape 3 — prévu, non construit */
  billing: { enabled: false };
};

const VERCEL_TEAM_SLUG = "pht001s-projects";
const vercel = (p: string) => `https://vercel.com/${VERCEL_TEAM_SLUG}/${p}`;

export const CLIENT_SITES: ClientSite[] = [
  {
    slug: "cedim",
    name: "CEDIM",
    tagline: "Diagnostics immobiliers",
    domain: "cedim-diag.fr",
    logo: "/admin/logos/cedim.png",
    logoBg: "#ffffff",
    vercelProject: "cedim-crm",
    registrar: "OVH",
    registrarUrl: "https://www.ovh.com/manager/",
    sources: {
      visits: {
        state: "non_branche",
        note: "Aucun outil de mesure d'audience actif sur le site.",
      },
      contacts: {
        state: "non_branche",
        note: "Les demandes de devis partent uniquement par e-mail (plus de base de données).",
      },
    },
    links: [
      { label: "Site", href: "https://cedim-diag.fr" },
      { label: "Vercel", href: vercel("cedim-crm") },
      { label: "OVH", href: "https://www.ovh.com/manager/" },
    ],
    content: { enabled: false, plannedSections: ["Accueil", "Diagnostics", "À propos"] },
    billing: { enabled: false },
  },
  {
    slug: "emajor",
    name: "E-Major",
    tagline: "Électricité & plomberie",
    domain: "emajor.fr",
    logo: "/admin/logos/emajor.png",
    logoBg: "#0f0f0f",
    vercelProject: "emajor-site",
    registrar: "EPAG Domainservices",
    registrarUrl: "",
    sources: {
      visits: {
        state: "non_branche",
        note: "Aucun outil de mesure d'audience actif sur le site.",
      },
      contacts: {
        state: "non_branche",
        note: "Pas de formulaire enregistré : contacts par téléphone / WhatsApp / e-mail.",
      },
    },
    links: [
      { label: "Site", href: "https://emajor.fr" },
      { label: "Vercel", href: vercel("emajor-site") },
      { label: "GitHub", href: "https://github.com/PHT001/emajor-site" },
    ],
    content: { enabled: false, plannedSections: ["Accueil", "Installations", "Galerie", "Tarifs"] },
    billing: { enabled: false },
  },
  {
    slug: "congrega",
    name: "Quentin Congrega",
    tagline: "Psychanalyste · Périgny",
    domain: "congrega-psychanalyse.fr",
    logo: "/admin/logos/congrega.svg",
    logoBg: "#0F1814",
    vercelProject: "congrega-psychanalyse",
    registrar: "Infomaniak",
    registrarUrl: "https://manager.infomaniak.com/",
    sources: {
      visits: {
        state: "non_branche",
        note: "Aucun outil de mesure d'audience actif sur le site.",
      },
      contacts: {
        state: "exclu",
        note: "Volontairement non affiché : confidentialité des patients (RDV via Cal.com).",
      },
    },
    links: [
      { label: "Site", href: "https://congrega-psychanalyse.fr" },
      { label: "Vercel", href: vercel("congrega-psychanalyse") },
      { label: "Infomaniak", href: "https://manager.infomaniak.com/" },
    ],
    content: { enabled: false, plannedSections: ["Accueil", "Approche", "Tarifs", "FAQ"] },
    billing: { enabled: false },
  },
];

export function getClient(slug: string): ClientSite | undefined {
  return CLIENT_SITES.find((c) => c.slug === slug);
}

/** Sites proposés pour les demandes reçues (Congrega exclu : confidentialité des patients). */
export const REQUEST_SITES = [
  { slug: "cedim", name: "CEDIM" },
  { slug: "emajor", name: "E-Major" },
  { slug: "opexia", name: "OpexIA (agence)" },
];

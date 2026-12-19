import type { Metadata } from "next";
import { ExternalLink, FileText } from "lucide-react";
import { ContentEditor, ContentToolbar, type EditorField } from "@/components/admin/forms/ContentEditor";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { Badge, Card, EmptyState, Notice, PageHeader, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { loadSchema, previewState, publishEnabled } from "@/lib/admin/content";
import { loadDb } from "@/lib/admin/db";
import { fmtDateTime } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Contenus" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const STATE: Record<string, [string, "ok" | "warn" | "bad" | "muted"]> = {
  READY: ["Prêt", "ok"],
  BUILDING: ["Construction…", "warn"],
  INITIALIZING: ["Construction…", "warn"],
  QUEUED: ["En file d'attente", "warn"],
  ERROR: ["Erreur de construction", "bad"],
  CANCELED: ["Annulé", "muted"],
};

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ site?: string }> }) {
  if (!isStoreConfigured()) return (<><PageHeader eyebrow="Sites" title="Contenus" /><StoreMissing /></>);
  const { site: q } = await searchParams;
  const site = CLIENT_SITES.find((s) => s.slug === q) ?? CLIENT_SITES[0];
  const [schema, db] = await Promise.all([loadSchema(site.slug), loadDb()]);
  const draft = db.content[site.slug];
  const changes = draft ? Object.keys(draft.texts).length + Object.keys(draft.images).length : 0;
  const preview = draft?.lastPreview ?? null;
  const pState = preview ? await previewState(preview.deploymentId) : null;
  const counts = Object.fromEntries(CLIENT_SITES.map((s) => {
    const d = db.content[s.slug];
    return [s.slug, d ? Object.keys(d.texts).length + Object.keys(d.images).length : 0];
  }));

  const fields: EditorField[] = (schema?.fields ?? []).map((f) => ({
    id: f.id,
    section: f.section,
    label: f.label,
    kind: f.kind,
    value: f.value,
    draft: draft?.texts[f.id] ?? null,
    hasDraftImage: Boolean(draft?.images[f.id]),
    mime: f.mime,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Sites"
        title="Contenus"
        intro="Modifie les textes et les photos des sites. Chaque changement est d'abord vérifié sur un aperçu privé ; la mise en ligne reste verrouillée."
        actions={<ContentToolbar site={site.slug} changes={changes} publishOn={publishEnabled()} />}
      />
      <Tabs active={`/admin/contenus?site=${site.slug}`} items={CLIENT_SITES.map((s) => ({ href: `/admin/contenus?site=${s.slug}`, label: s.name, count: counts[s.slug] || undefined }))} />

      {preview ? (
        <Card className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[13.5px] font-medium">
                Dernier aperçu
                {pState ? <Badge tone={(STATE[pState] ?? ["", "muted"])[1]}>{(STATE[pState] ?? [pState])[0]}</Badge> : null}
              </p>
              <p className="truncate text-[12.5px] text-[var(--a-text-3)]">
                {fmtDateTime(preview.createdAt)} · {preview.fields} modification(s) · accès réservé au compte Vercel
              </p>
            </div>
            <div className="flex items-center gap-2">
              <RefreshButton />
              <a href={preview.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--a-blue-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--a-blue)]">
                Ouvrir l&apos;aperçu <ExternalLink size={13} aria-hidden />
              </a>
            </div>
          </div>
        </Card>
      ) : null}

      {fields.length ? (
        <ContentEditor key={`${site.slug}-${draft?.updatedAt ?? ""}`} site={site.slug} fields={fields} />
      ) : (
        <Card>
          <EmptyState icon={FileText} title="Champs éditables non configurés" text="La liste des textes et photos modifiables de ce site n'est pas encore chargée dans le stockage." />
        </Card>
      )}

      <div className="mt-5">
        <Notice>
          Fonctionnement : la source actuelle du site est relue, les textes et photos modifiés sont remplacés, puis un déploiement d&apos;aperçu est créé sur Vercel (jamais la production). Si un texte a changé entre-temps sur le site, l&apos;aperçu est refusé pour ce champ.
        </Notice>
      </div>
    </div>
  );
}

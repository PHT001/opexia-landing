"use client";

import { ImageUp, Lock, Save, Sparkles } from "lucide-react";
import { useState } from "react";
import { buildPreview, discardDraft, publishLive, resetField, saveTexts, uploadImage } from "@/lib/admin/actions/content";
import { ActionForm, InlineAction, SubmitButton, btn, inputCls } from "../kit/forms";

export type EditorField = {
  id: string;
  section: string;
  label: string;
  kind: "text" | "textarea" | "image";
  value: string | null;
  draft: string | null;
  hasDraftImage: boolean;
  mime?: string;
};

export function ContentToolbar({ site, changes, publishOn }: { site: string; changes: number; publishOn: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {changes ? (
        <InlineAction action={discardDraft} fields={{ site }} label="Abandonner le brouillon" className={btn.subtle} confirm="Abandonner toutes les modifications en brouillon de ce site ?" />
      ) : null}
      <ActionForm action={buildPreview} className="inline-flex items-center gap-2" showSuccess>
        <input type="hidden" name="site" value={site} />
        <SubmitButton className={changes ? btn.primary : `${btn.primary} pointer-events-none opacity-50`} pendingLabel="Construction de l'aperçu…">
          <Sparkles size={14} aria-hidden /> Créer l&apos;aperçu
        </SubmitButton>
      </ActionForm>
      <ActionForm action={publishLive} className="inline-flex items-center gap-2">
        <input type="hidden" name="site" value={site} />
        <button
          type={publishOn ? "submit" : "button"}
          disabled={!publishOn}
          title={publishOn ? "Mettre en ligne" : "Verrouillé : en attente de la validation de Marius"}
          className={`${btn.ghost} cursor-not-allowed`}
        >
          <Lock size={14} aria-hidden /> Mettre en ligne
        </button>
      </ActionForm>
    </div>
  );
}

export function ContentEditor({ site, fields }: { site: string; fields: EditorField[] }) {
  const formId = `content-${site}`;
  const sections = [...new Set(fields.map((f) => f.section))];
  const [dirty, setDirty] = useState(false);
  return (
    <div className="space-y-4">
      <ActionForm id={formId} action={saveTexts} onSuccess={() => setDirty(false)} showSuccess className="admin-rise sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)]/95 px-4 py-2.5 shadow-[var(--a-shadow)] backdrop-blur">
        <input type="hidden" name="site" value={site} />
        <p className="text-[13px] text-[var(--a-text-2)]">{dirty ? "Modifications non enregistrées" : "Les textes sont enregistrés en brouillon, jamais publiés directement."}</p>
        <SubmitButton pendingLabel="Enregistrement…">
          <Save size={14} aria-hidden /> Enregistrer le brouillon
        </SubmitButton>
      </ActionForm>

      {sections.map((sec) => (
        <section key={sec} className="admin-rise rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] shadow-[var(--a-shadow)]">
          <h2 className="border-b border-[var(--a-border)] px-4 py-3 text-[14px] font-semibold sm:px-5">{sec}</h2>
          <div className="divide-y divide-[var(--a-border)]">
            {fields
              .filter((f) => f.section === sec)
              .map((f) =>
                f.kind === "image" ? (
                  <ImageField key={f.id} site={site} f={f} />
                ) : (
                  <div key={f.id} className="px-4 py-3.5 sm:px-5">
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <label htmlFor={`${formId}-${f.id}`} className="text-[12.5px] font-medium text-[var(--a-text-2)]">
                        {f.label}
                        {f.draft !== null ? <span className="ml-2 rounded-full bg-[var(--a-amber-soft)] px-1.5 py-px text-[10.5px] font-semibold text-[var(--a-amber)]">modifié</span> : null}
                      </label>
                      {f.draft !== null ? <InlineAction action={resetField} fields={{ site, field: f.id }} label="Rétablir" className={btn.subtle} /> : null}
                    </div>
                    {f.kind === "textarea" ? (
                      <textarea id={`${formId}-${f.id}`} form={formId} name={`f_${f.id}`} defaultValue={f.draft ?? f.value ?? ""} rows={3} maxLength={1200} onChange={() => setDirty(true)} className={inputCls} />
                    ) : (
                      <input id={`${formId}-${f.id}`} form={formId} name={`f_${f.id}`} defaultValue={f.draft ?? f.value ?? ""} maxLength={1200} onChange={() => setDirty(true)} className={inputCls} />
                    )}
                    {f.draft !== null ? <p className="mt-1 line-clamp-2 text-[11.5px] text-[var(--a-text-3)]">En ligne : {f.value}</p> : null}
                  </div>
                ),
              )}
          </div>
        </section>
      ))}
    </div>
  );
}

function ImageField({ site, f }: { site: string; f: EditorField }) {
  const q = (v: string) => `/api/admin/content/image?site=${encodeURIComponent(site)}&field=${encodeURIComponent(f.id)}&v=${v}`;
  const accept = f.mime ?? "image/jpeg";
  const fmt = accept.split("/")[1].toUpperCase().replace("JPEG", "JPG");
  return (
    <div className="px-4 py-3.5 sm:px-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-medium text-[var(--a-text-2)]">
          {f.label}
          {f.hasDraftImage ? <span className="ml-2 rounded-full bg-[var(--a-amber-soft)] px-1.5 py-px text-[10.5px] font-semibold text-[var(--a-amber)]">nouvelle photo</span> : null}
        </p>
        {f.hasDraftImage ? <InlineAction action={resetField} fields={{ site, field: f.id }} label="Rétablir" className={btn.subtle} /> : null}
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <figure className="w-[180px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={q("current")} alt={`Actuelle : ${f.label}`} loading="lazy" className="aspect-[4/3] w-full rounded-lg border border-[var(--a-border)] bg-[var(--a-panel-2)] object-cover" />
          <figcaption className="mt-1 text-[11.5px] text-[var(--a-text-3)]">En ligne</figcaption>
        </figure>
        {f.hasDraftImage ? (
          <figure className="w-[180px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${q("draft")}&t=${Date.now()}`} alt={`Nouvelle : ${f.label}`} className="aspect-[4/3] w-full rounded-lg border-2 border-[var(--a-amber)] object-cover" />
            <figcaption className="mt-1 text-[11.5px] text-[var(--a-amber)]">Brouillon</figcaption>
          </figure>
        ) : null}
        <ActionForm action={uploadImage} resetOnSuccess className="min-w-[220px] flex-1 space-y-2">
          <input type="hidden" name="site" value={site} />
          <input type="hidden" name="field" value={f.id} />
          <input
            type="file"
            name="file"
            required
            accept="image/jpeg,image/png,image/webp"
            className="block w-full text-[12.5px] text-[var(--a-text-2)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--a-panel-2)] file:px-3 file:py-1.5 file:text-[12.5px] file:font-medium file:text-[var(--a-text)]"
          />
          <p className="text-[11.5px] text-[var(--a-text-3)]">JPEG, PNG ou WebP · 4 Mo max · convertie en {fmt}, métadonnées (GPS…) retirées.</p>
          <SubmitButton className={btn.ghost} pendingLabel="Envoi…">
            <ImageUp size={14} aria-hidden /> Remplacer la photo
          </SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}


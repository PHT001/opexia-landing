import Image from "next/image";
import type { ClientSite } from "@/lib/admin/clients";

export function PlannedHeader({ step, title, intro }: { step: number; title: string; intro: string }) {
  return (
    <div className="admin-rise mb-7">
      <p className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-[var(--a-blue)]">Étape {step} · prévue</p>
      <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.02em] sm:text-[30px]">{title}</h1>
      <p className="mt-1 max-w-2xl text-[13.5px] text-[var(--a-text-2)]">{intro}</p>
    </div>
  );
}

export function ClientChip({ site }: { site: ClientSite }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--a-border)]"
        style={{ background: site.logoBg }}
      >
        <Image
          src={site.logo}
          alt=""
          width={36}
          height={36}
          className={site.slug === "cedim" ? "h-auto w-7 object-contain" : "h-9 w-9 object-cover"}
        />
      </div>
      <div className="min-w-0">
        <div className="truncate text-[14px] font-semibold">{site.name}</div>
        <div className="truncate text-[12px] text-[var(--a-text-3)]">{site.domain}</div>
      </div>
    </div>
  );
}

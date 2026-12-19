import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/AdminNav";
import { BrandMark } from "@/components/admin/BrandMark";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { ThemeToggle } from "@/components/admin/ThemeToggle";
import { isAuthenticated } from "@/lib/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminAppLayout({ children }: { children: React.ReactNode }) {
  // défense en profondeur : le proxy filtre déjà, on revérifie côté serveur
  if (!(await isAuthenticated())) redirect("/admin/login");

  return (
    <div className="flex min-h-dvh">
      {/* Barre latérale (desktop) */}
      <aside className="hidden w-[236px] shrink-0 border-r border-[var(--a-border)] bg-[var(--a-panel)] lg:block">
        <div className="sticky top-0 flex h-dvh flex-col px-3 py-5">
        <div className="mb-7 px-2.5">
          <BrandMark size={21} />
          <p className="mt-1 text-[11.5px] uppercase tracking-[0.08em] text-[var(--a-text-3)]">Agency · admin</p>
        </div>
        <AdminNav />
        <div className="mt-auto space-y-0.5 border-t border-[var(--a-border)] pt-3">
          <ThemeToggle />
          <LogoutButton />
        </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* En-tête (mobile / tablette) */}
        <header className="sticky top-0 z-20 border-b border-[var(--a-border)] bg-[var(--a-panel)]/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 pt-3">
            <BrandMark size={19} />
            <div className="flex items-center">
              <ThemeToggle compact />
              <LogoutButton compact />
            </div>
          </div>
          <div className="px-3 pb-2 pt-2">
            <AdminNav orientation="horizontal" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}

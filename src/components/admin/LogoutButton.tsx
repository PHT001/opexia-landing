"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/admin/logout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
      credentials: "same-origin",
    }).catch(() => null);
    router.replace("/admin/login");
    router.refresh();
  }
  return (
    <button
      type="button"
      onClick={logout}
      aria-label="Se déconnecter"
      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[var(--a-text-2)] transition-colors hover:bg-[var(--a-red-soft)] hover:text-[var(--a-red)]"
    >
      <LogOut size={16} aria-hidden />
      {!compact && <span>Déconnexion</span>}
    </button>
  );
}

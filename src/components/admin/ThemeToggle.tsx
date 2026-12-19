"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    const t = document.documentElement.dataset.adminTheme;
    setTheme(t === "dark" ? "dark" : "light");
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.adminTheme = next;
    try {
      localStorage.setItem("opx-admin-theme", next);
    } catch {}
    setTheme(next);
  }

  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[var(--a-text-2)] transition-colors hover:bg-[var(--a-panel-2)] hover:text-[var(--a-text)]"
    >
      <Icon size={16} aria-hidden />
      {!compact && <span>{theme === "dark" ? "Mode clair" : "Mode sombre"}</span>}
    </button>
  );
}

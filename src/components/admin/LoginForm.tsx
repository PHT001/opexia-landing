"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, LockKeyhole, ShieldCheck } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, code }),
        credentials: "same-origin",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Connexion impossible.");
        setCode("");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Réseau indisponible. Réessaie.");
    } finally {
      setLoading(false);
    }
  }

  const field =
    "w-full rounded-xl border px-3.5 py-2.5 text-[15px] outline-none transition-colors " +
    "bg-[var(--a-panel-2)] border-[var(--a-border)] text-[var(--a-text)] placeholder:text-[var(--a-text-3)] " +
    "focus:border-[var(--a-blue)] focus:bg-[var(--a-panel)]";

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <label className="block">
        <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[var(--a-text-2)]">
          <LockKeyhole size={14} aria-hidden /> Mot de passe
        </span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={field}
          autoFocus
        />
      </label>
      <label className="block">
        <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[var(--a-text-2)]">
          <ShieldCheck size={14} aria-hidden /> Code de l&apos;application (2FA)
        </span>
        <input
          type="text"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          placeholder="123 456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className={`${field} font-mono tracking-[0.35em]`}
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-lg px-3 py-2 text-[13px] bg-[var(--a-red-soft)] text-[var(--a-red)]"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || !password || code.length !== 6}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--a-blue)] px-4 py-2.5 text-[15px] font-semibold text-white transition-[opacity,transform] hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
      >
        {loading && <Loader2 size={16} className="admin-spin" aria-hidden />}
        Se connecter
      </button>
    </form>
  );
}

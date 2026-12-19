"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type GsiCredential = { credential?: string };
type Gsi = {
  accounts: {
    id: {
      initialize: (cfg: Record<string, unknown>) => void;
      renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
    };
  };
};

const GSI_SRC = "https://accounts.google.com/gsi/client";

function loadGsi(): Promise<Gsi> {
  const w = window as unknown as { google?: Gsi };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  return new Promise((resolve, reject) => {
    let s = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = GSI_SRC;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", () => (w.google ? resolve(w.google) : reject(new Error("gsi"))));
    s.addEventListener("error", () => reject(new Error("gsi")));
  });
}

/** Bouton « Continuer avec Google » (Google Identity Services, jeton vérifié côté serveur). */
export function GoogleLoginButton({ clientId }: { clientId: string }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/admin/google", { credentials: "same-origin", cache: "no-store" });
        if (!r.ok) throw new Error("nonce");
        const { nonce } = (await r.json()) as { nonce: string };
        const google = await loadGsi();
        if (cancelled || !box.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          nonce,
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
          use_fedcm_for_button: true,
          callback: async ({ credential }: GsiCredential) => {
            setError(null);
            try {
              const res = await fetch("/api/admin/google", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ credential }),
                credentials: "same-origin",
              });
              const data = (await res.json().catch(() => ({}))) as { error?: string };
              if (!res.ok) {
                setError(data.error || "Connexion Google refusée.");
                return;
              }
              router.replace("/admin");
              router.refresh();
            } catch {
              setError("Réseau indisponible. Réessaie.");
            }
          },
        });
        google.accounts.id.renderButton(box.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          logo_alignment: "left",
          width: 330,
          locale: "fr",
        });
      } catch {
        if (!cancelled) setError("Connexion Google indisponible pour le moment.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, router]);

  return (
    <div className="space-y-3">
      <div ref={box} className="flex min-h-[44px] justify-center" />
      {error && (
        <p role="alert" className="rounded-lg px-3 py-2 text-[13px] bg-[var(--a-red-soft)] text-[var(--a-red)]">
          {error}
        </p>
      )}
    </div>
  );
}

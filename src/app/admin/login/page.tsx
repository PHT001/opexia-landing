import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/admin/BrandMark";
import { GoogleLoginButton } from "@/components/admin/GoogleLoginButton";
import { LoginForm } from "@/components/admin/LoginForm";
import { googleClientId, isGoogleConfigured } from "@/lib/admin/google";
import { isAuthenticated } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAuthenticated()) redirect("/admin");
  const clientId = isGoogleConfigured() ? googleClientId() : null;
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-[-30%] mx-auto h-[520px] max-w-3xl rounded-full opacity-60 blur-3xl"
        style={{ background: "radial-gradient(closest-side, var(--a-blue-soft), transparent)" }}
      />
      <div className="admin-rise relative w-full max-w-[380px]">
        <div className="mb-7 text-center">
          <BrandMark size={28} />
          <p className="mt-2 text-[13px] text-[var(--a-text-3)]">Espace privé · Agency</p>
        </div>
        <div className="rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] p-6 shadow-[var(--a-shadow)]">
          <h1 className="mb-1 text-[17px] font-semibold tracking-tight">Connexion</h1>
          {clientId ? (
            <>
              <p className="mb-5 text-[13px] text-[var(--a-text-2)]">
                Avec ton compte Google autorisé, ou en secours avec le mot de passe et le code 2FA.
              </p>
              <GoogleLoginButton clientId={clientId} />
              <div className="my-5 flex items-center gap-3 text-[12px] text-[var(--a-text-3)]">
                <span className="h-px flex-1 bg-[var(--a-border)]" />
                ou en secours
                <span className="h-px flex-1 bg-[var(--a-border)]" />
              </div>
            </>
          ) : (
            <p className="mb-5 text-[13px] text-[var(--a-text-2)]">
              Mot de passe et code à 6 chiffres de ton application d&apos;authentification.
            </p>
          )}
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-[12px] text-[var(--a-text-3)]">
          Accès réservé. Tentatives limitées et journalisées.
        </p>
      </div>
    </main>
  );
}

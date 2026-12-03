import type { Metadata } from "next";
import { CheckIcon } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { LoginShowcase } from "@/components/auth/login-showcase";
import { SmokeBackground } from "@/components/auth/smoke-background";

export const metadata: Metadata = { title: "Sign in" };

const gradientText =
  "bg-linear-to-r from-sky-400 via-violet-500 to-fuchsia-500 bg-clip-text text-transparent";
const eyebrow = "font-mono text-[11px] tracking-[0.22em] uppercase";

/**
 * Two-column sign-in page. Left: the form (follows the app theme, dark by
 * default). Right: an always-dark panel with animated smoke and a product preview.
 */
export default function LoginPage() {
  return (
    <main className="grid min-h-dvh bg-background text-foreground lg:grid-cols-2">
      <section className="flex flex-col px-6 py-6 sm:px-14">
        <span className={`w-fit text-[24px] font-semibold tracking-tight ${gradientText}`}>
          GraphX
        </span>

        <div className="flex flex-1 items-center">
          <div className="w-full max-w-[470px] py-12 lg:ml-[12%]">
            <h1 className="text-[40px] leading-tight font-medium tracking-tight">Hi there 👋</h1>
            <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground">
              One account for local business search, lists and lookups. New or returning, just
              continue.
            </p>
            <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
              <CheckIcon className="size-4 text-emerald-500" />
              Free to start · No credit card needed
            </p>
            <div className="mt-7">
              <LoginForm />
            </div>
          </div>
        </div>

        <p className={`${eyebrow} text-muted-foreground`}>GraphX · Local business data</p>
      </section>

      <aside className="relative hidden overflow-hidden border-l border-white/10 bg-[#08080b] text-white lg:flex lg:flex-col">
        {/* Shown if WebGL is unavailable; the smoke canvas paints over it. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_30%,rgba(139,92,246,0.35),transparent),radial-gradient(50%_40%_at_20%_80%,rgba(56,189,248,0.22),transparent)]"
        />
        <SmokeBackground className="absolute inset-0 size-full" />
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-b from-black/30 via-black/10 to-black/35"
        />

        <div className="relative flex flex-1 flex-col px-14 py-6">
          <p className={`${eyebrow} text-white/85 [text-shadow:0_1px_8px_rgb(0_0_0/0.7)]`}>
            Local business data
          </p>
          <div className="flex flex-1 items-center">
            <LoginShowcase />
          </div>
        </div>
      </aside>
    </main>
  );
}

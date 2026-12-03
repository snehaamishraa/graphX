"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, LoaderCircleIcon } from "lucide-react";
import { collectDeviceInfo } from "@/lib/device";
import { hardNavigate } from "@/lib/navigation";
import { CAP_API_ENDPOINT, SEND_OTP, VERIFY_OTP, subspaceRequest } from "@/lib/subspace";

const COUNTRIES = [
  { code: "IN", dial: "91", name: "India" },
  { code: "US", dial: "1", name: "United States" },
  { code: "GB", dial: "44", name: "United Kingdom" },
  { code: "AE", dial: "971", name: "United Arab Emirates" },
  { code: "SG", dial: "65", name: "Singapore" },
  { code: "AU", dial: "61", name: "Australia" },
  { code: "CA", dial: "1", name: "Canada" },
];

const flag = (iso: string) =>
  String.fromCodePoint(...[...iso].map((c) => 127397 + c.charCodeAt(0)));

type CapWidget = HTMLElement & { solve?: () => unknown; reset?: () => unknown };

const errorText = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong. Try again.";

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data;
}

const fieldClass =
  "flex h-12 items-stretch border border-input bg-input/20 transition-colors focus-within:border-foreground/60";
const primaryButtonClass =
  "mt-3 flex h-12 w-full items-center justify-center gap-2 bg-foreground text-[16px] font-medium text-background transition-colors hover:bg-foreground/90 disabled:opacity-60";

/** Phone + OTP login against Subspace's auth, with its invisible Cap captcha. */
export function LoginForm() {
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [country, setCountry] = useState("IN");
  const [local, setLocal] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const capRef = useRef<CapWidget | null>(null);

  const selected = COUNTRIES.find((c) => c.code === country) ?? COUNTRIES[0];
  const phone = `+${selected.dial}${local}`;

  // The Cap widget touches `navigator` on load, so it is only loaded in the browser.
  useEffect(() => {
    let widget: CapWidget | null = null;
    let cancelled = false;
    import("@cap.js/widget").then(() => {
      if (cancelled) return;
      widget = document.createElement("cap-widget") as CapWidget;
      widget.setAttribute("data-cap-api-endpoint", CAP_API_ENDPOINT);
      widget.style.display = "none";
      document.body.appendChild(widget);
      capRef.current = widget;
    });
    return () => {
      cancelled = true;
      widget?.remove();
      capRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  function solveCaptcha(): Promise<string> {
    const cap = capRef.current;
    const solve = cap?.solve;
    if (!cap || typeof solve !== "function") {
      return Promise.reject(new Error("Captcha is still loading. Try again in a moment."));
    }
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        cap.removeEventListener("solve", onSolve);
        cap.removeEventListener("error", onError);
      };
      const onSolve = (e: Event) => {
        cleanup();
        const token = (e as CustomEvent<{ token?: string }>).detail?.token;
        if (token) resolve(token);
        else reject(new Error("Captcha check failed. Try again."));
      };
      const onError = () => {
        cleanup();
        reject(new Error("Captcha check failed. Try again."));
      };
      cap.addEventListener("solve", onSolve);
      cap.addEventListener("error", onError);
      Promise.resolve(solve.call(cap)).catch(onError);
    });
  }

  async function sendCode() {
    if (local.length < 6) {
      setError("Enter your phone number.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const captchaToken = await solveCaptcha();
      // Sent from the browser, like Subspace's own apps (see lib/subspace.ts).
      await subspaceRequest(SEND_OTP, { phone, recaptcha_token: captchaToken });
      setStep("otp");
      setOtp("");
      setResendIn(30);
    } catch (err) {
      setError(errorText(err));
      try {
        await capRef.current?.reset?.();
      } catch {}
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode() {
    if (otp.length < 4) {
      setError("Enter the code you received.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const device = await collectDeviceInfo();
      const data = await subspaceRequest<{
        authVerifyOtp: { auth_token?: string | null; id?: string | null } | null;
      }>(VERIFY_OTP, { phone, otp, ...device });
      const token = data.authVerifyOtp?.auth_token;
      if (!token) throw new Error("Verification failed. Request a new code and try again.");
      // The server checks the token with Subspace before starting a session.
      await postJson("/api/auth/session", { token, id: data.authVerifyOtp?.id, phone });
      hardNavigate("/data/local");
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void (step === "phone" ? sendCode() : verifyCode());
      }}
    >
      {step === "phone" ? (
        <>
          <div className={fieldClass}>
            <div className="relative flex shrink-0 items-center gap-1.5 border-r border-input pr-2.5 pl-3.5 text-[16px]">
              <span aria-hidden>{flag(selected.code)}</span>
              <span>+{selected.dial}</span>
              <ChevronDownIcon className="size-3.5 text-muted-foreground" />
              <select
                aria-label="Country code"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {flag(c.code)} {c.name} (+{c.dial})
                  </option>
                ))}
              </select>
            </div>
            <input
              aria-label="Phone number"
              inputMode="tel"
              autoComplete="tel-national"
              autoFocus
              placeholder="Phone number"
              value={local}
              onChange={(e) => setLocal(e.target.value.replace(/\D/g, "").slice(0, 12))}
              className="min-w-0 flex-1 bg-transparent px-4 text-[16px] outline-none placeholder:text-muted-foreground"
            />
          </div>
          <button type="submit" disabled={busy} className={primaryButtonClass}>
            {busy ? <LoaderCircleIcon className="size-4 animate-spin" /> : null}
            Continue
            <ArrowRightIcon className="size-4" />
          </button>
        </>
      ) : (
        <>
          <p className="mb-2 text-[15px] text-muted-foreground">
            Enter the code we sent to <span className="font-medium text-foreground">{phone}</span>
          </p>
          <div className={fieldClass}>
            <input
              aria-label="One-time code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              placeholder="••••••"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
              className="min-w-0 flex-1 bg-transparent px-4 text-center font-mono text-xl tracking-[0.45em] outline-none placeholder:text-muted-foreground/40"
            />
          </div>
          <button type="submit" disabled={busy} className={primaryButtonClass}>
            {busy ? <LoaderCircleIcon className="size-4 animate-spin" /> : null}
            Verify and continue
            <ArrowRightIcon className="size-4" />
          </button>
          <div className="mt-3 flex items-center justify-between text-sm text-muted-foreground">
            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 hover:text-foreground"
            >
              <ArrowLeftIcon className="size-4" />
              Change number
            </button>
            <button
              type="button"
              disabled={busy || resendIn > 0}
              onClick={() => void sendCode()}
              className="hover:text-foreground disabled:pointer-events-none disabled:opacity-60"
            >
              {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
            </button>
          </div>
        </>
      )}

      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

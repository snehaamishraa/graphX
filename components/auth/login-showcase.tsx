"use client";

import { useEffect, useState } from "react";
import { CheckIcon, LayoutGridIcon, MapPinIcon, SparklesIcon, StarIcon } from "lucide-react";

/**
 * Right side of the sign-in page: headline plus a looping product preview
 * (a Live lookup ticking its checks while results appear), EazyReach-style.
 */

const ROWS = [
  { initials: "SP", name: "Summit Plumbing Co.", place: "Austin, TX 78704", rating: "4.9" },
  { initials: "LS", name: "Lone Star Rooter", place: "Austin, TX 78745", rating: "4.8" },
  { initials: "BP", name: "Bright Pipe Pros", place: "Austin, TX 78758", rating: "4.7" },
];

const CHECKS = ["Google Maps listings", "Phone + website", "Rating 4.5 and up"];

/** 0 = idle, 1–3 = checks tick, 2–4 = rows appear, then a short hold before looping. */
const STEPS = 8;

const gradientText =
  "bg-linear-to-r from-sky-400 via-violet-500 to-fuchsia-500 bg-clip-text text-transparent";

/** Dark halo behind text so it stays readable over the bright smoke. */
const shadow = "[text-shadow:0_2px_18px_rgb(0_0_0/0.75),0_1px_3px_rgb(0_0_0/0.6)]";

// Elements fade in when data-on="true"; with reduced motion they are simply shown.
const reveal =
  "transition-all duration-500 data-[on=false]:translate-y-1 data-[on=false]:opacity-0 motion-reduce:translate-y-0! motion-reduce:opacity-100!";

export function LoginShowcase() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setStep((s) => (s + 1) % STEPS), 850);
    return () => clearInterval(timer);
  }, []);

  const checksDone = Math.min(step, CHECKS.length);
  const rowsShown = Math.max(0, Math.min(step - 1, ROWS.length));
  const progress = Math.min(step / 4, 1) * 100;

  return (
    <div className="w-full max-w-[600px] py-10">
      <h2 className={`text-[46px] leading-[1.05] font-semibold tracking-tight text-white ${shadow}`}>
        Every local business,
        <br />
        one search{" "}
        <span className="relative inline-block font-serif font-normal italic">
          away
          <svg
            viewBox="0 0 120 14"
            preserveAspectRatio="none"
            aria-hidden
            className="absolute -bottom-2 left-0 h-3 w-full"
          >
            <defs>
              <linearGradient id="gx-underline" x1="0" x2="1">
                <stop offset="0" stopColor="#38bdf8" />
                <stop offset="0.5" stopColor="#8b5cf6" />
                <stop offset="1" stopColor="#d946ef" />
              </linearGradient>
            </defs>
            <path
              d="M3 9 C 32 3, 74 2, 117 7"
              fill="none"
              stroke="url(#gx-underline)"
              strokeWidth="3.5"
              strokeLinecap="round"
              pathLength={1}
              className="gx-draw"
            />
          </svg>
        </span>
        .
      </h2>
      <p className={`mt-5 max-w-[480px] text-[16px] leading-relaxed text-white/90 ${shadow}`}>
        Live Google Maps data for any category in any US city, with phones, websites and ratings
        ready to save.
      </p>

      <div className="relative mt-10 h-[290px]">
        <div className="absolute top-0 left-0 w-[430px] overflow-hidden rounded-xl border border-white/10 bg-black/55 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3 border-b border-white/10 px-3.5 py-2.5">
            <div className="flex gap-1.5" aria-hidden>
              <span className="size-2.5 rounded-full bg-[#ff5f57]" />
              <span className="size-2.5 rounded-full bg-[#febc2e]" />
              <span className="size-2.5 rounded-full bg-[#28c840]" />
            </div>
            <div className="min-w-0 flex-1 truncate rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-white/70">
              graphx.app/data/local?category=plumber&amp;in=austin-tx
            </div>
          </div>
          <ul className="space-y-1 p-3">
            {ROWS.map((row, i) => (
              <li
                key={row.name}
                data-on={i < rowsShown}
                className={`flex items-center gap-3 rounded-lg px-2 py-2 ${reveal}`}
              >
                <span className="grid size-8 place-items-center rounded-md bg-white/85 text-[11px] font-semibold text-black">
                  {row.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-white">{row.name}</p>
                  <p className="truncate text-[11px] text-white/55">Plumber · {row.place}</p>
                </div>
                <span className="flex items-center gap-1 text-[12px] text-white/80">
                  <StarIcon className="size-3.5" />
                  {row.rating}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="absolute top-[105px] right-0 w-[285px] rounded-xl border border-white/10 bg-[#0c0c10]/85 p-3.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className={`text-[13px] font-semibold ${gradientText}`}>GraphX</span>
            <span className="text-[11px] text-white/55">96 credits</span>
          </div>
          <p className="mt-3 text-[11.5px] text-white/55">
            {step < 4 ? "Live lookup · searching Google Maps…" : "Live lookup · 20 businesses found"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {CHECKS.map((label, i) => (
              <li
                key={label}
                className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[12px] text-white/85"
              >
                {label}
                <span
                  data-on={i < checksDone}
                  className="grid size-4 place-items-center rounded-full bg-linear-to-br from-brand to-brand-2 transition-all duration-300 data-[on=false]:scale-50 data-[on=false]:opacity-0 motion-reduce:scale-100! motion-reduce:opacity-100!"
                >
                  <CheckIcon className="size-2.5 text-white" strokeWidth={3} />
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-linear-to-r from-sky-400 via-violet-500 to-fuchsia-500 transition-[width] duration-700 motion-reduce:w-full!"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <div className={`mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-white/90 ${shadow}`}>
        <span className="flex items-center gap-2">
          <LayoutGridIcon className="size-4 text-violet-300" />
          200+ categories
        </span>
        <span className="flex items-center gap-2">
          <MapPinIcon className="size-4 text-sky-300" />
          Every US city &amp; ZIP
        </span>
        <span className="flex items-center gap-2">
          <SparklesIcon className="size-4 text-fuchsia-300" />
          Free to start, no card
        </span>
      </div>
    </div>
  );
}

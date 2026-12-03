import type { Business } from "./types";

/** "0 Gravity Wellness" → "0G", "0 & 0 & 01 Hour" → "00". */
export function initials(name: string): string {
  const words = name
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  return (
    words
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("") || "?"
  );
}

/** "https://www.orthocarolina.com/x" → "orthocarolina.com". */
export function hostname(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function formatLocation(b: Business): string | null {
  const stateZip = [b.state, b.zip].filter(Boolean).join(" ");
  const text = [b.city, stateZip].filter(Boolean).join(", ");
  return text || b.address;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function plural(n: number, unit: string) {
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}

/** graph8-style relative time: "8 days ago", "1 month ago", "2 months ago". */
export function timeAgo(iso: string | null, now: number): string {
  if (!iso) return "Just now";
  const diff = Math.max(0, now - Date.parse(iso));
  if (diff < MINUTE) return "Just now";
  if (diff < HOUR) return plural(Math.floor(diff / MINUTE), "minute");
  if (diff < DAY) return plural(Math.floor(diff / HOUR), "hour");
  const days = Math.floor(diff / DAY);
  if (days < 30) return plural(days, "day");
  if (days < 365) return plural(Math.floor(days / 30), "month");
  return plural(Math.floor(days / 365), "year");
}

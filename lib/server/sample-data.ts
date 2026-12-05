import type { ZipCode } from "zipcodes";
import type { Business, BusinessStatus, SearchRequest, SearchResponse } from "@/lib/types";
import { topCitiesInState, zipByCode, zipsForCity, zipsNear } from "./us-locations";

/**
 * Made-up businesses shown when no Google key is configured, so the page works
 * on day one. Results are deterministic: the same filters give the same rows.
 * Phone numbers use the fictional 555-01xx range and websites use the reserved
 * .example domain.
 */

const PAGE_SIZE = 20;
const PAGES = 3; // Google returns at most 60 results (3 pages of 20).

const SAMPLE_CATEGORIES = [
  "Mechanic", "Delivery Restaurant", "Physical therapy clinic", "Mobile caterer",
  "Pool cleaning service", "Aviation consultant", "Janitorial service",
  "Lawn mower repair service", "Mortgage lender", "Car dealer", "Plumber",
  "Wellness center", "Car detailing service", "Dentist", "Hair salon",
  "Roofing contractor", "Real estate agency", "Insurance agency", "Electrician",
  "Coffee shop",
];
const SECONDARY = [
  "Service establishment", "Contractor", "Consultant", "Store",
  "Occupational therapist", "Caterer",
];
const PREFIXES = [
  "Summit", "Lone Star", "Bayou", "Northside", "Prime", "Elite", "Family",
  "Express", "Golden", "Liberty", "Metro", "Blue Ribbon", "Red Oak", "Riverside",
  "Sunrise", "Pioneer", "Evergreen", "Cornerstone", "Main Street", "Harbor",
  "Westside", "Allied", "Pinnacle", "Heritage", "Union", "Silverline", "Bright",
  "Lakeside", "Keystone", "Atlas",
];
const SUFFIXES = ["Co.", "LLC", "& Sons", "Group", "Pros", "Services", "Center", "Studio", "Partners"];
const AREA_CODES: Record<string, string> = {
  TX: "713", NY: "212", CA: "213", FL: "305", IL: "312", PA: "215", WA: "206",
  GA: "404", AZ: "602", CO: "303", MA: "617", NC: "704", OH: "513", OK: "918",
  NJ: "973", MI: "313", TN: "615", NV: "702", OR: "503", MN: "612",
};

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const titleCase = (s: string) =>
  s.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1));

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

function candidateZips(req: SearchRequest): ZipCode[] {
  const loc = req.location;
  if (loc.country === "IN") {
    // No ZIP data for India: use the city itself, or the state's biggest cities.
    const places =
      loc.mode === "state"
        ? topCitiesInState(loc.state, 12)
        : [{ city: loc.city ?? loc.label, stateName: loc.stateName ?? "", lat: loc.lat, lng: loc.lng }];
    return places.map((p) => ({
      zip: loc.mode === "zip" ? (loc.zip ?? "") : "",
      latitude: p.lat,
      longitude: p.lng,
      city: p.city,
      state: p.stateName,
      country: "IN",
    }));
  }
  if (req.withinMiles != null && loc.mode !== "state") {
    return zipsNear(loc.lat, loc.lng, req.withinMiles);
  }
  if (loc.mode === "zip" && loc.zip) {
    const z = zipByCode(loc.zip);
    return z ? [z] : [];
  }
  if (loc.mode === "city" && loc.city) return zipsForCity(loc.city, loc.state);
  return topCitiesInState(loc.state, 12).flatMap((c) => c.zips.slice(0, 3));
}

export function sampleSearch(req: SearchRequest, maxPages = PAGES): SearchResponse {
  const page = req.pageToken?.startsWith("sample:")
    ? Math.min(maxPages, Math.max(1, Number(req.pageToken.slice(7)) || 1))
    : 1;
  const seed = hash(JSON.stringify({ ...req, pageToken: null }));
  const zips = candidateZips(req);
  const fallbackZip: ZipCode = {
    zip: req.location.zip ?? "",
    latitude: req.location.lat,
    longitude: req.location.lng,
    city: req.location.city ?? req.location.label,
    state: req.location.state,
    country: "US",
  };

  // Two chains with several locations each, so "Hide chains" has something to hide.
  const chainSlots = new Map<number, number>([
    [3, 0], [17, 0], [31, 0],
    [8, 1], [26, 1], [44, 1],
  ]);

  const rows: Business[] = [];
  for (let i = (page - 1) * PAGE_SIZE; i < page * PAGE_SIZE; i++) {
    const r = rng(seed + i * 7919);
    const pick = <T,>(items: T[]) => items[Math.floor(r() * items.length)];

    const chain = chainSlots.get(i);
    const chainRng = chain === undefined ? null : rng(seed + 104729 * (chain + 1));
    const label = req.category?.label ?? pick(SAMPLE_CATEGORIES);
    const base = req.keyword.trim() ? titleCase(req.keyword.trim()) : titleCase(label);

    let name: string;
    let website: string | null;
    if (chainRng) {
      const brand = PREFIXES[Math.floor(chainRng() * PREFIXES.length)];
      name = `${brand} ${base}`;
      website = `https://www.${slug(name)}.example`;
    } else {
      name = `${pick(PREFIXES)} ${base}${r() < 0.55 ? ` ${pick(SUFFIXES)}` : ""}`;
      website = r() < 0.6 ? `https://${slug(name)}.example` : null;
    }

    const z = zips.length ? pick(zips) : fallbackZip;
    const minRating = req.minRating ?? 3.2;
    const rating = Math.round((minRating + r() * (5 - minRating)) * 10) / 10;
    const statusRoll = r();
    const status: BusinessStatus =
      statusRoll < 0.06 ? "CLOSED_PERMANENTLY" : statusRoll < 0.1 ? "CLOSED_TEMPORARILY" : "OPERATIONAL";
    const daysAgo = 1 + Math.floor(r() * 75);

    rows.push({
      id: `sample_${seed.toString(36)}_${i}`,
      name,
      categories: r() < 0.3 ? [label, pick(SECONDARY)] : [label],
      city: z.city,
      state: z.state,
      zip: z.zip || null,
      address: null,
      phone:
        r() < 0.75
          ? `(${AREA_CODES[z.state] ?? "555"}) 555-01${String(Math.floor(r() * 100)).padStart(2, "0")}`
          : null,
      website,
      rating,
      reviews: 3 + Math.floor(r() * 900),
      status,
      lat: z.latitude + (r() - 0.5) * 0.02,
      lng: z.longitude + (r() - 0.5) * 0.02,
      lastSeen: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    });
  }

  return {
    rows,
    nextPageToken: page < maxPages ? `sample:${page + 1}` : null,
    source: "sample",
    ratingAvailable: true,
  };
}

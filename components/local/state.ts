import { hostname } from "@/lib/format";
import type {
  Business,
  CategorySel,
  Country,
  LocationMode,
  LocationSel,
  SearchQuery,
} from "@/lib/types";

export type WithinKey = "exact" | "5" | "10" | "25" | "50";
export type RatingKey = "any" | "3" | "4" | "4.5";
export type SortKey = "rating" | "reviews" | "name" | "lastSeen";
export type ColumnKey = "location" | "phone" | "website" | "rating" | "lastSeen" | "inList";

/** Filters that need a new Google search when they change. */
export type QueryState = {
  category: CategorySel | null;
  country: Country;
  locationMode: LocationMode;
  location: LocationSel | null;
  within: WithinKey;
  keyword: string;
  rating: RatingKey;
};

/** Filters applied instantly to the rows already loaded (no extra API calls). */
export type ClientFilters = {
  website: boolean;
  phone: boolean;
  open: boolean;
  hideChains: boolean;
};

export const COUNTRY_OPTIONS: { value: Country; label: string }[] = [
  { value: "IN", label: "India" },
  { value: "US", label: "United States" },
];

/** "City | Zip | State"; India calls its postal codes PIN codes. */
export function locationModes(country: Country): { value: LocationMode; label: string }[] {
  return [
    { value: "city", label: "City" },
    { value: "zip", label: country === "IN" ? "PIN" : "Zip" },
    { value: "state", label: "State" },
  ];
}

export const WITHIN_OPTIONS: { value: WithinKey; label: string }[] = [
  { value: "exact", label: "Exact location" },
  { value: "5", label: "5 miles" },
  { value: "10", label: "10 miles" },
  { value: "25", label: "25 miles" },
  { value: "50", label: "50 miles" },
];

export const RATING_OPTIONS: { value: RatingKey; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "3", label: "3+" },
  { value: "4", label: "4+" },
  { value: "4.5", label: "4.5+" },
];

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "rating", label: "Rating" },
  { value: "reviews", label: "Reviews" },
  { value: "name", label: "Name" },
  { value: "lastSeen", label: "Last seen" },
];

export const COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "location", label: "Location" },
  { key: "phone", label: "Phone" },
  { key: "website", label: "Website" },
  { key: "rating", label: "Rating" },
  { key: "lastSeen", label: "Last Seen" },
  { key: "inList", label: "In GraphX" },
];

export const ALL_COLUMNS_ON = Object.fromEntries(
  COLUMNS.map((c) => [c.key, true]),
) as Record<ColumnKey, boolean>;

export const NO_CLIENT_FILTERS: ClientFilters = {
  website: false,
  phone: false,
  open: false,
  hideChains: false,
};

export const EMPTY_QUERY: QueryState = {
  category: null,
  country: "IN",
  locationMode: "city",
  location: null,
  within: "exact",
  keyword: "",
  rating: "any",
};

export const SAMPLE_START_LOCATION: LocationSel = {
  mode: "city",
  label: "Houston, TX",
  city: "Houston",
  state: "TX",
  stateName: "Texas",
  country: "US",
  lat: 29.7604,
  lng: -95.3698,
};

export function toSearchQuery(q: QueryState): SearchQuery | null {
  if (!q.location) return null;
  return {
    category: q.category,
    location: q.location,
    withinMiles:
      q.within === "exact" || q.location.mode === "state" ? null : Number(q.within),
    keyword: q.keyword.trim(),
    minRating: q.rating === "any" ? null : Number(q.rating),
  };
}

/** Shared hosts that many unrelated businesses use, so they don't signal a chain. */
const SHARED_HOSTS = new Set([
  "facebook.com", "m.facebook.com", "instagram.com", "linktr.ee", "yelp.com",
  "google.com", "maps.google.com", "linkedin.com", "x.com", "twitter.com",
  "tiktok.com", "youtube.com",
]);

const NON_WORD = /[^a-z0-9]+/g;

function chainKeys(b: Business): string[] {
  const keys = [`name:${b.name.toLowerCase().replace(NON_WORD, " ").trim()}`];
  const host = hostname(b.website);
  if (host && !SHARED_HOSTS.has(host)) keys.push(`site:${host}`);
  return keys;
}

/** A business is a chain if its name or website appears more than once in the results. */
export function chainIds(rows: Business[]): Set<string> {
  const counts = new Map<string, number>();
  for (const b of rows) {
    for (const k of chainKeys(b)) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const ids = new Set<string>();
  for (const b of rows) {
    if (chainKeys(b).some((k) => (counts.get(k) ?? 0) > 1)) ids.add(b.id);
  }
  return ids;
}

export function applyFilters(rows: Business[], f: ClientFilters): Business[] {
  const chains = f.hideChains ? chainIds(rows) : null;
  return rows.filter(
    (b) =>
      (!f.website || b.website) &&
      (!f.phone || b.phone) &&
      (!f.open || (b.status !== "CLOSED_PERMANENTLY" && b.status !== "CLOSED_TEMPORARILY")) &&
      (!chains || !chains.has(b.id)),
  );
}

const byName = (a: Business, b: Business) => a.name.localeCompare(b.name);
const seenAt = (b: Business) =>
  b.lastSeen ? Date.parse(b.lastSeen) : Number.POSITIVE_INFINITY;

export function sortRows(rows: Business[], sort: SortKey): Business[] {
  switch (sort) {
    case "rating":
      return rows.toSorted((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || byName(a, b));
    case "reviews":
      return rows.toSorted((a, b) => (b.reviews ?? -1) - (a.reviews ?? -1) || byName(a, b));
    case "lastSeen":
      return rows.toSorted((a, b) => seenAt(b) - seenAt(a) || byName(a, b));
    default:
      return rows.toSorted(byName);
  }
}

export function countActiveFilters(q: QueryState, f: ClientFilters): number {
  return (
    (q.category ? 1 : 0) +
    (q.keyword.trim() ? 1 : 0) +
    (q.rating !== "any" ? 1 : 0) +
    (q.within !== "exact" ? 1 : 0) +
    Object.values(f).filter(Boolean).length
  );
}

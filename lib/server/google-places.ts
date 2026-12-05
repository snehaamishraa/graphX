import { boundingBox, milesBetween } from "@/lib/geo";
import { LOOKUP_MAX_CALLS, type LookupInput } from "@/lib/lookup";
import type {
  Business,
  BusinessStatus,
  LocationSel,
  SearchRequest,
} from "@/lib/types";
import { locationForPlace, zipsForPlace } from "./us-locations";

/**
 * Google Places API (New) — Text Search.
 * Docs: https://developers.google.com/maps/documentation/places/web-service/text-search
 *
 * Works with a free Maps Demo Key (no card): https://developers.google.com/maps/demo-key
 * Google's terms allow storing only the place_id, so nothing else from the
 * response is written to disk.
 */

const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";

const BASE_FIELDS = [
  "places.id",
  "places.displayName",
  "places.primaryTypeDisplayName",
  "places.formattedAddress",
  "places.addressComponents",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.businessStatus",
  "places.location",
  "nextPageToken",
];

/** Fields a demo key might refuse. Dropped (once per server run) if Google rejects them. */
const OPTIONAL_FIELDS = [
  "places.googleMapsTypeLabel",
  "places.rating",
  "places.userRatingCount",
];

const blockedFields = new Set<string>();
const invalidTypes = new Set<string>();

export class PlacesError extends Error {
  constructor(
    public code: "quota" | "denied" | "google",
    message: string,
  ) {
    super(message);
  }
}

type GooglePlace = {
  id: string;
  displayName?: { text: string };
  googleMapsTypeLabel?: { text: string };
  primaryTypeDisplayName?: { text: string };
  formattedAddress?: string;
  addressComponents?: { longText?: string; shortText?: string; types?: string[] }[];
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: BusinessStatus;
  location?: { latitude: number; longitude: number };
};

const ratingAvailable = () => !blockedFields.has("places.rating");

function placeText(loc: LocationSel): string {
  if (loc.country === "IN") {
    if (loc.mode === "state") return `${loc.stateName ?? loc.label}, India`;
    if (loc.mode === "zip") return `${loc.zip}, ${loc.city}, ${loc.stateName}, India`;
    return `${loc.city}, ${loc.stateName}, India`;
  }
  if (loc.mode === "zip") return `${loc.city}, ${loc.state} ${loc.zip}`;
  if (loc.mode === "city") return `${loc.city}, ${loc.state}`;
  return loc.stateName ?? loc.label;
}

function whatText(req: SearchRequest, includedType: string | null): string {
  const keyword = req.keyword.trim();
  const label = req.category?.label.trim();
  if (keyword && label && !includedType) return `${keyword} ${label}`;
  return keyword || label || "local businesses";
}

const usesRadius = (req: SearchRequest) =>
  req.withinMiles != null && req.location.mode !== "state";

function buildBody(req: SearchRequest, includedType: string | null) {
  const what = whatText(req, includedType);
  const body: Record<string, unknown> = {
    textQuery: usesRadius(req) ? what : `${what} in ${placeText(req.location)}`,
    pageSize: 20,
    languageCode: "en",
    regionCode: req.location.country ?? "US",
  };
  if (includedType) {
    body.includedType = includedType;
    body.strictTypeFiltering = true;
  }
  if (req.minRating) body.minRating = req.minRating;
  if (usesRadius(req)) {
    body.locationRestriction = {
      rectangle: boundingBox(req.location.lat, req.location.lng, req.withinMiles!),
    };
  }
  if (req.pageToken) body.pageToken = req.pageToken;
  return body;
}

function toBusiness(p: GooglePlace): Business {
  const part = (type: string, short = false) => {
    // Some components (often in India) come back without `types`.
    const c = p.addressComponents?.find((c) => c.types?.includes(type));
    return (short ? c?.shortText : c?.longText) ?? null;
  };
  const labels = [p.googleMapsTypeLabel?.text, p.primaryTypeDisplayName?.text].filter(
    (l): l is string => Boolean(l),
  );
  const categories = labels.filter(
    (l, i) => labels.findIndex((x) => x.toLowerCase() === l.toLowerCase()) === i,
  );

  return {
    id: p.id,
    name: p.displayName?.text ?? "Unnamed business",
    categories,
    city: part("locality") ?? part("sublocality_level_1") ?? part("postal_town"),
    state: part("administrative_area_level_1", true),
    stateName: part("administrative_area_level_1"),
    zip: part("postal_code"),
    address: p.formattedAddress ?? null,
    phone: p.nationalPhoneNumber ?? null,
    website: p.websiteUri ?? null,
    rating: p.rating ?? null,
    reviews: p.userRatingCount ?? null,
    status: p.businessStatus ?? null,
    lat: p.location?.latitude ?? null,
    lng: p.location?.longitude ?? null,
    lastSeen: null,
  };
}

/** "Exact location" keeps only businesses whose address is in the chosen place. */
function inChosenArea(b: Business, req: SearchRequest): boolean {
  const loc = req.location;
  if (usesRadius(req)) {
    if (b.lat == null || b.lng == null) return false;
    return milesBetween(loc.lat, loc.lng, b.lat, b.lng) <= req.withinMiles!;
  }
  const same = (a: string | null | undefined, c: string | null | undefined) =>
    Boolean(a && c && a.toLowerCase() === c.toLowerCase());

  if (loc.country === "IN") {
    if (loc.mode === "zip") return same(b.zip, loc.zip);
    // Google's Indian state codes and city spellings vary ("Bengaluru" vs
    // "Bangalore"), so match on full names and the formatted address.
    const squash = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z]/g, "");
    const address = squash(b.address);
    const has = (name: string | undefined) => Boolean(name) && address.includes(squash(name));
    const google = squash(b.stateName);
    const wanted = squash(loc.stateName);
    const inState =
      Boolean(google && wanted && (google.includes(wanted) || wanted.includes(google))) ||
      has(loc.stateName);
    if (loc.mode === "state") return inState;
    return inState && (same(b.city, loc.city) || has(loc.city));
  }

  if (loc.mode === "zip") return same(b.zip, loc.zip);
  if (loc.mode === "city") return same(b.city, loc.city) && same(b.state, loc.state);
  return same(b.state, loc.state);
}

async function readError(res: Response) {
  try {
    const json = (await res.json()) as { error?: { message?: string; status?: string } };
    return {
      message: json.error?.message ?? (res.statusText || `HTTP ${res.status}`),
      status: json.error?.status ?? "",
    };
  } catch {
    return { message: res.statusText || `HTTP ${res.status}`, status: "" };
  }
}

/**
 * One Text Search call (one page of up to 20 places). If Google rejects an
 * optional field or a place type, that piece is dropped and the call retried.
 */
async function textSearch(body: Record<string, unknown>, apiKey: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const fields = [
      ...BASE_FIELDS,
      ...OPTIONAL_FIELDS.filter((f) => !blockedFields.has(f)),
    ];

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": fields.join(","),
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (res.ok) {
      const data = (await res.json()) as { places?: GooglePlace[]; nextPageToken?: string };
      return { places: data.places ?? [], nextPageToken: data.nextPageToken ?? null };
    }

    const { message, status } = await readError(res);
    if (res.status === 429 || status === "RESOURCE_EXHAUSTED") {
      throw new PlacesError("quota", message);
    }

    if (attempt < 2 && (res.status === 400 || res.status === 403)) {
      const named = OPTIONAL_FIELDS.filter(
        (f) => !blockedFields.has(f) && message.includes(f.slice("places.".length)),
      );
      if (named.length) {
        named.forEach((f) => blockedFields.add(f));
        continue;
      }
      const type = typeof body.includedType === "string" ? body.includedType : null;
      if (type && (message.includes(type) || /included_?type/i.test(message))) {
        invalidTypes.add(type);
        delete body.includedType;
        delete body.strictTypeFiltering;
        continue;
      }
      if (/field/i.test(message) && !blockedFields.has("places.rating")) {
        blockedFields.add("places.rating");
        blockedFields.add("places.userRatingCount");
        continue;
      }
    }

    throw new PlacesError(
      res.status === 401 || res.status === 403 ? "denied" : "google",
      message,
    );
  }
  throw new PlacesError("google", "Google rejected the search.");
}

/** Search from the left-hand filters: one page per call, "Load more" for the next. */
export async function searchGoogle(req: SearchRequest, apiKey: string) {
  const wanted = req.category?.type ?? null;
  const includedType = wanted && !invalidTypes.has(wanted) ? wanted : null;
  const { places, nextPageToken } = await textSearch(buildBody(req, includedType), apiKey);
  return {
    rows: places.map(toBusiness).filter((b) => inChosenArea(b, req)),
    nextPageToken,
    ratingAvailable: ratingAvailable(),
  };
}

/**
 * Live lookup: free-text category + place, up to `count` businesses.
 * Google returns at most 60 per query (3 pages), so for 100 we also search a
 * few ZIP codes inside the place.
 */
export async function lookupGoogle(input: LookupInput, apiKey: string) {
  const found = new Map<string, Business>();
  const add = (places: GooglePlace[]) => {
    for (const p of places) if (!found.has(p.id)) found.set(p.id, toBusiness(p));
  };
  const region = locationForPlace(input.place)?.country ?? "US";
  const base = { pageSize: 20, languageCode: "en", regionCode: region };
  let calls = 0;

  const mainQuery = { ...base, textQuery: `${input.category} in ${input.place}` };
  let pageToken: string | null = null;
  for (let page = 0; page < Math.min(3, input.count / 20); page++) {
    const result = await textSearch(pageToken ? { ...mainQuery, pageToken } : { ...mainQuery }, apiKey);
    calls++;
    add(result.places);
    pageToken = result.nextPageToken;
    if (!pageToken || found.size >= input.count) break;
  }

  if (found.size < input.count && input.count > 60) {
    const budget = LOOKUP_MAX_CALLS[input.count] - calls;
    for (const zip of zipsForPlace(input.place, budget)) {
      const result = await textSearch({ ...base, textQuery: `${input.category} in ${zip}` }, apiKey);
      calls++;
      add(result.places);
      if (found.size >= input.count) break;
    }
  }

  return {
    rows: [...found.values()].slice(0, input.count),
    calls,
    ratingAvailable: ratingAvailable(),
  };
}

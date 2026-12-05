export type LocationMode = "city" | "zip" | "state";

export type Country = "US" | "IN";

/** A place the user picked in the City / Zip / State box. */
export type LocationSel = {
  mode: LocationMode;
  /** Main text, e.g. "Houston, TX", "77059" or "Texas". */
  label: string;
  /** Secondary text shown in the dropdown, e.g. "Houston, TX" for a ZIP. */
  detail?: string;
  city?: string;
  /** US: two-letter code ("TX"). India: GeoNames state number ("16" = Maharashtra). */
  state: string;
  stateName?: string;
  /** Missing on older saved selections, which were all US. */
  country?: Country;
  zip?: string;
  /** City population (GeoNames), shown as the badge in the city list. */
  population?: number;
  lat: number;
  lng: number;
};

/** `type` is a Google place type (e.g. "plumber"); null means free text. */
export type CategorySel = {
  type: string | null;
  label: string;
};

export type SearchQuery = {
  category: CategorySel | null;
  location: LocationSel;
  /** null = exact location (business must be inside the city / ZIP / state). */
  withinMiles: number | null;
  keyword: string;
  minRating: number | null;
};

export type SearchRequest = SearchQuery & { pageToken: string | null };

export type BusinessStatus =
  | "OPERATIONAL"
  | "CLOSED_TEMPORARILY"
  | "CLOSED_PERMANENTLY";

export type Business = {
  /** Google place_id (or a sample id). */
  id: string;
  name: string;
  categories: string[];
  city: string | null;
  state: string | null;
  /** Full state name from Google (e.g. "Maharashtra"); used to match Indian places. */
  stateName?: string | null;
  zip: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  rating: number | null;
  reviews: number | null;
  status: BusinessStatus | null;
  lat: number | null;
  lng: number | null;
  /** When this app saw the business before (ISO). null = first time. */
  lastSeen: string | null;
};

export type SearchResponse = {
  rows: Business[];
  nextPageToken: string | null;
  source: "google" | "sample";
  ratingAvailable: boolean;
};

export type SearchErrorCode = "quota" | "denied" | "google" | "bad_request";

export type SearchErrorBody = { error: string; code: SearchErrorCode };

export type SavedList = {
  id: string;
  name: string;
  placeIds: string[];
  createdAt: string;
};

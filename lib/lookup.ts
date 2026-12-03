/** Shared by the Live lookup panel (browser) and the lookup API (server). */

export const LOOKUP_SIZES = [20, 60, 100] as const;
export type LookupSize = (typeof LOOKUP_SIZES)[number];

/**
 * Most Google calls ("credits") a Live lookup can use. One call returns up to
 * 20 businesses and Google caps a single query at 60, so 100 also searches a
 * few ZIP codes inside the place.
 */
export const LOOKUP_MAX_CALLS: Record<LookupSize, number> = { 20: 1, 60: 3, 100: 6 };

export type LookupInput = { category: string; place: string; count: LookupSize };

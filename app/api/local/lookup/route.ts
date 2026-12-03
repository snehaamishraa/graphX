import { NextResponse } from "next/server";
import { LOOKUP_SIZES, type LookupSize } from "@/lib/lookup";
import { PlacesError, lookupGoogle } from "@/lib/server/google-places";
import { sampleSearch } from "@/lib/server/sample-data";
import { markSeen, recordGoogleCalls } from "@/lib/server/store";
import { locationForPlace } from "@/lib/server/us-locations";
import type { Business, SearchErrorBody, SearchResponse } from "@/lib/types";

/** Live lookup: free-text category + place, 20 / 60 / 100 businesses. */

type LookupResponse = SearchResponse & { calls: number };

function fail(error: string, code: SearchErrorBody["code"], status: number) {
  return NextResponse.json<SearchErrorBody>({ error, code }, { status });
}

const HOUSTON = {
  mode: "city" as const,
  label: "Houston, TX",
  city: "Houston",
  state: "TX",
  stateName: "Texas",
  lat: 29.7604,
  lng: -95.3698,
};

function sampleLookup(category: string, place: string, count: LookupSize): LookupResponse {
  const location = locationForPlace(place) ?? HOUSTON;
  const pages = count / 20;
  const rows: Business[] = [];
  for (let page = 1; page <= pages; page++) {
    const result = sampleSearch(
      {
        category: { type: null, label: category },
        location,
        withinMiles: null,
        keyword: "",
        minRating: null,
        pageToken: `sample:${page}`,
      },
      pages,
    );
    rows.push(...result.rows);
  }
  return { rows, nextPageToken: null, source: "sample", ratingAvailable: true, calls: 0 };
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    category?: unknown;
    place?: unknown;
    count?: unknown;
  } | null;

  const category = typeof body?.category === "string" ? body.category.trim().slice(0, 80) : "";
  const place = typeof body?.place === "string" ? body.place.trim().slice(0, 80) : "";
  const count = LOOKUP_SIZES.find((n) => n === body?.count);
  if (!category || !place || !count) {
    return fail("Type a category and a place.", "bad_request", 400);
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return NextResponse.json<LookupResponse>(sampleLookup(category, place, count));

  try {
    const result = await lookupGoogle({ category, place, count }, apiKey);
    await recordGoogleCalls(result.calls);
    const previous = await markSeen(result.rows.map((r) => r.id));
    return NextResponse.json<LookupResponse>({
      rows: result.rows.map((r) => ({ ...r, lastSeen: previous[r.id] ?? null })),
      nextPageToken: null,
      source: "google",
      ratingAvailable: result.ratingAvailable,
      calls: result.calls,
    });
  } catch (error) {
    if (error instanceof PlacesError) {
      if (error.code === "quota") {
        return fail(
          "Today's free Google limit is used up. It resets in 24 hours — no charge.",
          "quota",
          429,
        );
      }
      if (error.code === "denied") {
        return fail(`Google refused the key: ${error.message}`, "denied", 403);
      }
      return fail(`Google error: ${error.message}`, "google", 502);
    }
    console.error(error);
    return fail("Lookup failed. Check the server logs.", "google", 500);
  }
}

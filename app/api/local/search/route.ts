import { NextResponse } from "next/server";
import { PlacesError, searchGoogle } from "@/lib/server/google-places";
import { sampleSearch } from "@/lib/server/sample-data";
import { markSeen, recordGoogleCalls } from "@/lib/server/store";
import type {
  CategorySel,
  LocationSel,
  SearchErrorBody,
  SearchRequest,
  SearchResponse,
} from "@/lib/types";

const RADIUS_OPTIONS = [5, 10, 25, 50];
const RATING_OPTIONS = [3, 4, 4.5];

function fail(error: string, code: SearchErrorBody["code"], status: number) {
  return NextResponse.json<SearchErrorBody>({ error, code }, { status });
}

function parseRequest(raw: unknown): SearchRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;

  const loc = r.location as Partial<LocationSel> | undefined;
  if (
    !loc ||
    !["city", "zip", "state"].includes(loc.mode ?? "") ||
    typeof loc.label !== "string" ||
    typeof loc.state !== "string" ||
    typeof loc.lat !== "number" ||
    typeof loc.lng !== "number"
  ) {
    return null;
  }

  const cat = r.category as Partial<CategorySel> | null | undefined;
  const category =
    cat && typeof cat.label === "string" && cat.label.trim()
      ? { type: typeof cat.type === "string" ? cat.type : null, label: cat.label.slice(0, 80) }
      : null;

  const withinMiles =
    typeof r.withinMiles === "number" && RADIUS_OPTIONS.includes(r.withinMiles)
      ? r.withinMiles
      : null;
  const minRating =
    typeof r.minRating === "number" && RATING_OPTIONS.includes(r.minRating)
      ? r.minRating
      : null;

  return {
    category,
    location: loc as LocationSel,
    withinMiles,
    keyword: typeof r.keyword === "string" ? r.keyword.slice(0, 100) : "",
    minRating,
    pageToken: typeof r.pageToken === "string" ? r.pageToken.slice(0, 4000) : null,
  };
}

export async function POST(request: Request) {
  const req = parseRequest(await request.json().catch(() => null));
  if (!req) return fail("Choose a location first.", "bad_request", 400);

  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return NextResponse.json<SearchResponse>(sampleSearch(req));

  try {
    const result = await searchGoogle(req, apiKey);
    await recordGoogleCalls(1);
    const previous = await markSeen(result.rows.map((r) => r.id));
    return NextResponse.json<SearchResponse>({
      rows: result.rows.map((r) => ({ ...r, lastSeen: previous[r.id] ?? null })),
      nextPageToken: result.nextPageToken,
      source: "google",
      ratingAvailable: result.ratingAvailable,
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
    return fail("Search failed. Check the server logs.", "google", 500);
  }
}

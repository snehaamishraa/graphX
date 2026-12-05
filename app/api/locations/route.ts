import { NextResponse } from "next/server";
import { suggestLocations } from "@/lib/server/us-locations";
import type { Country, LocationMode } from "@/lib/types";

const MODES: LocationMode[] = ["city", "zip", "state"];
const COUNTRIES: Country[] = ["IN", "US"];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") as LocationMode | null;
  if (!mode || !MODES.includes(mode)) {
    return NextResponse.json({ error: "mode must be city, zip or state" }, { status: 400 });
  }
  const country = (searchParams.get("country") ?? "US").toUpperCase() as Country;
  if (!COUNTRIES.includes(country)) {
    return NextResponse.json({ error: "country must be IN or US" }, { status: 400 });
  }
  const q = (searchParams.get("q") ?? "").slice(0, 60);
  return NextResponse.json(suggestLocations(mode, q, country));
}

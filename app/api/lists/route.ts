import { NextResponse } from "next/server";
import { addToList, getLists, ListError } from "@/lib/server/store";

export async function GET() {
  return NextResponse.json({ lists: await getLists() });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    listId?: unknown;
    name?: unknown;
    placeIds?: unknown;
  } | null;

  const placeIds = Array.isArray(body?.placeIds)
    ? body.placeIds.filter((id): id is string => typeof id === "string" && id.length < 300)
    : [];
  if (!placeIds.length) {
    return NextResponse.json({ error: "Select at least one business." }, { status: 400 });
  }

  try {
    const result = await addToList({
      listId: typeof body?.listId === "string" ? body.listId : undefined,
      name: typeof body?.name === "string" ? body.name.slice(0, 80) : undefined,
      placeIds,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ListError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}

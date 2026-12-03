import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readSession } from "@/lib/server/session";
import { FREE_CALLS_PER_DAY, googleCallsToday } from "@/lib/server/store";

/** The signed-in user and today's remaining free Google calls ("credits"). */
export async function GET(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }
  const used = await googleCallsToday();
  return NextResponse.json({
    user: { name: session.name, email: session.email, phone: session.phone },
    credits: Math.max(0, FREE_CALLS_PER_DAY - used),
  });
}

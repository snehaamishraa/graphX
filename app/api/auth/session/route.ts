import { NextResponse } from "next/server";
import { SESSION_COOKIE, SessionConfigError, createSession } from "@/lib/server/session";
import { SubspaceError, fetchProfile, identifyToken } from "@/lib/server/subspace-auth";

/**
 * POST { token, id, phone } — the browser verified the OTP with Subspace and
 * sends the token here. The server has Subspace confirm the token (it is not
 * trusted as-is) and only then starts a GraphX session.
 */

const PHONE = /^\+\d{8,15}$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
    id?: unknown;
    phone?: unknown;
  } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const claimedId = typeof body?.id === "string" && body.id.length < 100 ? body.id : null;
  const phone = typeof body?.phone === "string" ? body.phone.replace(/[\s-]/g, "") : "";
  if (!token || token.length > 8000) {
    return NextResponse.json({ error: "Sign-in failed. Try again." }, { status: 400 });
  }

  try {
    const userId = await identifyToken(token, claimedId);
    if (!userId) {
      return NextResponse.json({ error: "Sign-in failed. Request a new code." }, { status: 401 });
    }

    const profile = await fetchProfile(userId, token);
    const session = createSession({
      uid: userId,
      phone: profile?.phone?.trim() || (PHONE.test(phone) ? phone : ""),
      name: profile?.fullname?.trim() || null,
      email: profile?.email?.trim() || null,
    });

    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, session.value, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: session.maxAge,
    });
    return res;
  } catch (error) {
    if (error instanceof SubspaceError) {
      console.warn(`[auth] Subspace check failed: ${error.message}`);
      return NextResponse.json({ error: error.message }, { status: 502 });
    }
    if (error instanceof SessionConfigError) {
      console.error(`[auth] ${error.message}`);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    console.error(error);
    return NextResponse.json({ error: "Sign-in failed. Try again." }, { status: 500 });
  }
}

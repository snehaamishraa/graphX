import { NextResponse } from "next/server";
import { SESSION_COOKIE, createSession } from "@/lib/server/session";
import { SubspaceAuthError, fetchProfile, verifyOtp } from "@/lib/server/subspace-auth";

/** POST { phone, otp } → verifies with Subspace and starts a GraphX session. */

const PHONE = /^\+\d{8,15}$/;
const OTP = /^\d{4,8}$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    phone?: unknown;
    otp?: unknown;
  } | null;
  const phone = typeof body?.phone === "string" ? body.phone.replace(/[\s-]/g, "") : "";
  const otp = typeof body?.otp === "string" ? body.otp.trim() : "";

  if (!PHONE.test(phone) || !OTP.test(otp)) {
    return NextResponse.json({ error: "Enter the OTP you received." }, { status: 400 });
  }

  try {
    const { token, userId } = await verifyOtp(phone, otp);
    const profile = await fetchProfile(userId, token);
    const session = createSession({
      uid: userId,
      phone: profile?.phone?.trim() || phone,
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
    if (error instanceof SubspaceAuthError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: "Couldn't verify the OTP." }, { status: 500 });
  }
}

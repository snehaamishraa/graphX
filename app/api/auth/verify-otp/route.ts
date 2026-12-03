import { NextResponse } from "next/server";
import { SESSION_COOKIE, createSession } from "@/lib/server/session";
import {
  SubspaceAuthError,
  fetchProfile,
  verifyOtp,
  type DeviceInfo,
} from "@/lib/server/subspace-auth";

/**
 * POST { phone, otp, device_data, device_id, ip_address, version, lang }
 * → verifies with Subspace (same fields superfast's login page sends) and
 * starts a GraphX session.
 */

const PHONE = /^\+\d{8,15}$/;
const OTP = /^\d{4,8}$/;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : "";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const phone = text(body?.phone, 20).replace(/[\s-]/g, "");
  const otp = text(body?.otp, 8).trim();

  if (!PHONE.test(phone) || !OTP.test(otp)) {
    return NextResponse.json({ error: "Enter the OTP you received." }, { status: 400 });
  }

  const device: DeviceInfo = {
    device_data: text(body?.device_data, 4000),
    device_id: text(body?.device_id, 100),
    ip_address: text(body?.ip_address, 64),
    version: typeof body?.version === "number" ? Math.trunc(body.version) : 10,
    lang: text(body?.lang, 35),
  };

  try {
    const { token, userId } = await verifyOtp(phone, otp, device);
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
      console.warn(`[auth] Subspace verify failed: ${error.message}`);
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: "Couldn't verify the OTP." }, { status: 500 });
  }
}

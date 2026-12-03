import { NextResponse } from "next/server";
import { SubspaceAuthError, sendOtp } from "@/lib/server/subspace-auth";

/** POST { phone: "+919876543210", captchaToken } → Subspace sends an OTP. */

const PHONE = /^\+\d{8,15}$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    phone?: unknown;
    captchaToken?: unknown;
  } | null;
  const phone = typeof body?.phone === "string" ? body.phone.replace(/[\s-]/g, "") : "";
  const captchaToken = typeof body?.captchaToken === "string" ? body.captchaToken : "";

  if (!PHONE.test(phone)) {
    return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  }
  if (!captchaToken) {
    return NextResponse.json({ error: "Captcha check is required." }, { status: 400 });
  }

  try {
    await sendOtp(phone, captchaToken);
    return NextResponse.json({ status: "sent" });
  } catch (error) {
    if (error instanceof SubspaceAuthError) {
      console.warn(`[auth] Subspace send-otp failed: ${error.message}`);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Couldn't send the OTP." }, { status: 500 });
  }
}

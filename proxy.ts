import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readSession } from "@/lib/server/session";

/**
 * Everything in GraphX needs a Subspace login except the login page and the
 * auth API. Signed-out page visits go to /login; signed-out API calls get 401
 * (so nobody can use the Google key without signing in).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = Boolean(readSession(request.cookies.get(SESSION_COOKIE)?.value));

  if (signedIn) {
    return pathname === "/login"
      ? NextResponse.redirect(new URL("/data/local", request.url))
      : NextResponse.next();
  }

  if (pathname === "/login" || pathname.startsWith("/api/auth/")) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please sign in.", code: "unauthorized" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Skip Next.js internals and the app icon.
  matcher: ["/((?!_next/|icon.svg|favicon.ico).*)"],
};

/**
 * Business logo for the table: the website's icon, fetched through Google's
 * public favicon service (free, no API key, no Places quota).
 * 404 when the site has no icon, so the table shows initials instead.
 */

const HOST = /^(?=.{3,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export async function GET(_request: Request, ctx: RouteContext<"/api/logo/[domain]">) {
  const { domain } = await ctx.params;
  const host = decodeURIComponent(domain).toLowerCase();
  if (!HOST.test(host)) return new Response(null, { status: 400 });

  try {
    const res = await fetch(
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
      { cache: "no-store" },
    );
    const type = res.headers.get("content-type") ?? "";
    if (res.status !== 200 || !type.startsWith("image/")) {
      return new Response(null, {
        status: 404,
        headers: { "Cache-Control": "public, max-age=86400" },
      });
    }
    return new Response(await res.arrayBuffer(), {
      headers: { "Content-Type": type, "Cache-Control": "public, max-age=604800, immutable" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

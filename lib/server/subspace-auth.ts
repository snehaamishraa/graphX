import { SubspaceError, subspaceRequest } from "@/lib/subspace";

/**
 * Server-side checks against Subspace: who a sign-in token belongs to, and the
 * user's own profile. No Subspace secrets are needed or stored here.
 */

export { SubspaceError };

const INTROSPECT = `query GraphXIntrospect($t: String!) {
  authIntrospectToken(token: $t) { valid id }
}`;

/** Any request works: Hasura checks the token's signature before running it. */
const TOKEN_CHECK = `query GraphXTokenCheck { __typename }`;

const OWN_ROW = `query GraphXOwnRow($id: uuid!) {
  auth(where: { id: { _eq: $id } }, limit: 1) { id }
}`;

const PROFILE = `query GraphXProfile($id: uuid!) {
  auth(where: { id: { _eq: $id } }, limit: 1) { fullname email phone }
}`;

function jwtClaims(token: string): Record<string, unknown> | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return claims && typeof claims === "object" ? (claims as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** x-hasura-user-id, whether at the top level or under a claims namespace. */
function userIdFromClaims(claims: Record<string, unknown>): string | null {
  const direct = claims["x-hasura-user-id"];
  if (typeof direct === "string" && direct) return direct;
  for (const value of Object.values(claims)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = (value as Record<string, unknown>)["x-hasura-user-id"];
      if (typeof nested === "string" && nested) return nested;
    }
  }
  for (const key of ["user_id", "id", "sub"]) {
    const value = claims[key];
    if (typeof value === "string" && value) return value;
  }
  return null;
}

/**
 * The Subspace user id a sign-in token belongs to, or null if Subspace does
 * not accept it.
 * - goFlash tokens: the public authIntrospectToken action (as superfast does).
 * - Hasura JWTs, which the OTP login returns: Subspace's Hasura verifies the
 *   signature on every request, so a token it accepts is genuine and its
 *   user-id claim can be trusted.
 * `claimedId` (from the OTP response, sent by the browser) must match.
 */
export async function identifyToken(token: string, claimedId: string | null): Promise<string | null> {
  try {
    const data = await subspaceRequest<{
      authIntrospectToken: { valid: boolean; id: string | null } | null;
    }>(INTROSPECT, { t: token });
    const result = data.authIntrospectToken;
    if (result?.valid && result.id) {
      return !claimedId || claimedId === result.id ? result.id : null;
    }
  } catch {
    // Not a goFlash token, or introspection is unavailable: try the JWT path.
  }

  try {
    await subspaceRequest(TOKEN_CHECK, {}, token);
  } catch {
    console.warn("[auth] Subspace rejected the sign-in token");
    return null;
  }

  const claims = jwtClaims(token);
  const fromClaims = claims ? userIdFromClaims(claims) : null;
  if (fromClaims) {
    if (claimedId && claimedId !== fromClaims) {
      console.warn("[auth] user id in the token does not match the OTP response");
      return null;
    }
    return fromClaims;
  }

  // No user id in the claims: accept the OTP response's id only if this token
  // can read that user's own row.
  if (!claimedId) return null;
  try {
    const data = await subspaceRequest<{ auth: { id: string }[] }>(OWN_ROW, { id: claimedId }, token);
    return data.auth?.[0]?.id === claimedId ? claimedId : null;
  } catch {
    return null;
  }
}

/** Name and email from the user's own Subspace profile; null if not readable. */
export async function fetchProfile(userId: string, token: string) {
  try {
    const data = await subspaceRequest<{
      auth: { fullname: string | null; email: string | null; phone: string | null }[];
    }>(PROFILE, { id: userId }, token);
    return data.auth?.[0] ?? null;
  } catch {
    return null;
  }
}

import { SubspaceError, subspaceRequest } from "@/lib/subspace";

/**
 * Server-side checks against Subspace: who a token belongs to (the same
 * public authIntrospectToken action superfast's middleware uses) and the
 * user's own profile. No Subspace secrets are needed or stored here.
 */

export { SubspaceError };

const INTROSPECT = `query GraphXIntrospect($t: String!) {
  authIntrospectToken(token: $t) { valid id exp }
}`;

const PROFILE = `query GraphXProfile($id: uuid!) {
  auth(where: { id: { _eq: $id } }, limit: 1) { fullname email phone }
}`;

/** The Subspace user id the token belongs to, or null if it isn't valid. */
export async function introspectToken(token: string): Promise<string | null> {
  const data = await subspaceRequest<{
    authIntrospectToken: { valid: boolean; id: string | null } | null;
  }>(INTROSPECT, { t: token });
  const result = data.authIntrospectToken;
  return result?.valid && result.id ? result.id : null;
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

/**
 * Subspace's shared auth (db.subspace.money goFlash actions), used by both the
 * browser (send/verify OTP) and the server (token introspection, profile).
 *
 * OTP send and verify run in the browser on purpose: Subspace ties the OTP to
 * the requester, and on serverless hosting the send and verify calls could
 * leave from different servers. The browser keeps both on the user's own
 * connection, like Subspace's own apps. The GraphQL endpoint allows CORS.
 */

export const SUBSPACE_GRAPHQL = "https://db.subspace.money/v1/graphql";

/** Cap captcha endpoint authSendOtp expects (trailing slash is part of the contract). */
export const CAP_API_ENDPOINT = "https://cap.subspace.money/0a4042c7c7/";

export const SEND_OTP = `mutation AuthSendOtp($phone: String!, $recaptcha_token: String!) {
  authSendOtp(credentials: { phone: $phone, recaptcha_token: $recaptcha_token }) {
    request_id
    status
  }
}`;

export const VERIFY_OTP = `mutation AuthVerifyOtp(
  $phone: String!,
  $otp: String!,
  $device_data: jsonb = "",
  $device_id: String = "",
  $ip_address: String = "",
  $version: Int = 0,
  $lang: String = ""
) {
  authVerifyOtp(request: {
    otp: $otp,
    phone: $phone,
    device_data: $device_data,
    device_id: $device_id,
    ip_address: $ip_address,
    version: $version,
    lang: $lang
  }) {
    status
    auth_token
    refresh_token
    id
  }
}`;

export class SubspaceError extends Error {}

function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("captcha")) return "Captcha check failed. Please try again.";
  if (m.includes("otp not correct") || m.includes("invalid otp") || m.includes("incorrect")) {
    return "That code is not correct. Use the latest code you received, or request a new one.";
  }
  if (m.includes("expired")) return "That code has expired. Request a new one.";
  if (m.includes("too many") || m.includes("rate")) {
    return "Too many attempts. Wait a minute and try again.";
  }
  return message;
}

/** POSTs a GraphQL operation to Subspace; works in the browser and on the server. */
export async function subspaceRequest<T>(
  query: string,
  variables: Record<string, unknown>,
  token?: string,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(SUBSPACE_GRAPHQL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });
  } catch {
    throw new SubspaceError("Couldn't reach Subspace. Check your internet connection.");
  }
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    errors?: { message?: string }[];
  } | null;
  if (json?.errors?.length) {
    throw new SubspaceError(friendly(json.errors[0].message ?? "Subspace rejected the request."));
  }
  if (!res.ok || !json?.data) {
    throw new SubspaceError(`Subspace login is unavailable right now (${res.status}).`);
  }
  return json.data;
}

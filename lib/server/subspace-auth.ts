/**
 * "Sign in with Subspace" — phone + OTP against Subspace's shared auth
 * (db.subspace.money goFlash actions), the same flow superfast's MCP login page
 * uses. The actions are public: they carry their own captcha/OTP trust, so no
 * admin secret is needed or stored here.
 */

const SUBSPACE_GRAPHQL = "https://db.subspace.money/v1/graphql";

const SEND_OTP = `mutation AuthSendOtp($phone: String!, $recaptcha_token: String!) {
  authSendOtp(credentials: { phone: $phone, recaptcha_token: $recaptcha_token }) {
    request_id
    status
  }
}`;

const VERIFY_OTP = `mutation AuthVerifyOtp(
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

const PROFILE = `query GraphXProfile($id: uuid!) {
  auth(where: { id: { _eq: $id } }, limit: 1) { fullname email phone }
}`;

export class SubspaceAuthError extends Error {}

function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("captcha")) return "Captcha check failed. Please try again.";
  if (m.includes("invalid otp") || m.includes("incorrect") || m.includes("wrong otp")) {
    return "That OTP is not correct. Check it and try again.";
  }
  if (m.includes("expired")) return "That OTP has expired. Request a new one.";
  if (m.includes("too many") || m.includes("rate")) {
    return "Too many attempts. Wait a minute and try again.";
  }
  return message;
}

async function gql<T>(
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
    throw new SubspaceAuthError("Couldn't reach Subspace. Check your internet connection.");
  }
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    errors?: { message?: string }[];
  } | null;
  if (json?.errors?.length) {
    throw new SubspaceAuthError(friendly(json.errors[0].message ?? "Subspace rejected the request."));
  }
  if (!res.ok || !json?.data) {
    throw new SubspaceAuthError(`Subspace login is unavailable right now (${res.status}).`);
  }
  return json.data;
}

export async function sendOtp(phone: string, captchaToken: string): Promise<void> {
  await gql(SEND_OTP, { phone, recaptcha_token: captchaToken });
}

/** Device details superfast's login page sends with the OTP (same contract). */
export type DeviceInfo = {
  device_data: string;
  device_id: string;
  ip_address: string;
  version: number;
  lang: string;
};

export async function verifyOtp(phone: string, otp: string, device: DeviceInfo) {
  const data = await gql<{
    authVerifyOtp: { auth_token?: string; id?: string } | null;
  }>(VERIFY_OTP, { phone, otp, ...device });
  const result = data.authVerifyOtp;
  if (!result?.auth_token || !result.id) {
    throw new SubspaceAuthError("OTP verification failed. Request a new OTP and try again.");
  }
  return { token: result.auth_token, userId: result.id };
}

/** Name and email from the user's own Subspace profile; null if not readable. */
export async function fetchProfile(userId: string, token: string) {
  try {
    const data = await gql<{
      auth: { fullname: string | null; email: string | null; phone: string | null }[];
    }>(PROFILE, { id: userId }, token);
    return data.auth?.[0] ?? null;
  } catch {
    return null;
  }
}

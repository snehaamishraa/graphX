/**
 * Browser device details that Subspace's OTP verification expects — the same
 * fields and shapes superfast's login page sends (mirrors vocallabsui).
 */

function deviceData() {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    user_agent: nav.userAgent || "",
    platform: nav.platform || "",
    language: nav.language || "",
    languages: nav.languages || [],
    vendor: nav.vendor || "",
    hardware_concurrency: nav.hardwareConcurrency || 0,
    device_memory: nav.deviceMemory || 0,
    screen: {
      width: screen.width || 0,
      height: screen.height || 0,
      color_depth: screen.colorDepth || 0,
      pixel_ratio: window.devicePixelRatio || 1,
    },
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    timezone_offset: new Date().getTimezoneOffset(),
    referrer: document.referrer || "",
    url: window.location.href,
    device_type: /Mobi|Android|iPhone|iPad/i.test(nav.userAgent || "") ? "mobile" : "desktop",
  };
}

/** A random id kept in this browser, so Subspace sees the same device next time. */
function deviceId(): string {
  try {
    let id = localStorage.getItem("device_id");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("device_id", id);
    }
    return id;
  } catch {
    return "";
  }
}

async function ipAddress(): Promise<string> {
  try {
    const res = await fetch("https://api.ipify.org?format=json");
    const data = (await res.json()) as { ip?: string };
    return data.ip || "";
  } catch {
    return "";
  }
}

export async function collectDeviceInfo() {
  return {
    device_data: JSON.stringify(deviceData()),
    device_id: deviceId(),
    ip_address: await ipAddress(),
    version: 10,
    lang: navigator.language || "",
  };
}

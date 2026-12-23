export const API_BASE = "https://manage.serazulh.com";
export const PUBLIC_API = API_BASE + "/api/public";

export async function publicJSON(path, { method = "GET", body, timeout = 12000 } = {}) {
  const response = await fetch(path.startsWith("http") ? path : PUBLIC_API + path, {
    method,
    headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error("Public API request failed: " + response.status + " " + path);
  return response.status === 204 ? null : response.json();
}

function unwrapItems(value) {
  if (Array.isArray(value)) return value;
  return value && Array.isArray(value.items) ? value.items : [];
}

export async function fetchPublishedArticles() {
  const collected = [];
  let page = 1;
  let total = Infinity;
  while (collected.length < total && page <= 20) {
    const data = await publicJSON("/articles?page=" + page + "&limit=50");
    const rows = unwrapItems(data).filter((item) => item && typeof item.id === "string" && typeof item.title === "string");
    collected.push(...rows.map((item) => ({ ...item, status: "published" })));
    total = data && typeof data.total === "number" ? data.total : collected.length;
    if (!rows.length || rows.length < 50) break;
    page += 1;
  }
  return collected;
}

export async function downloadProfilePhoto() {
  const profile = await publicJSON("/profile").catch(() => null);
  const candidates = [];
  if (profile && typeof profile.url === "string" && /^https:\/\//.test(profile.url)) candidates.push(profile.url);
  candidates.push(PUBLIC_API + "/profile-image.png?size=600");
  let lastError = new Error("Missing published profile photo");
  for (const url of candidates) {
    try {
      const image = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!image.ok) throw new Error("Media download failed: " + image.status);
      return { bytes: Buffer.from(await image.arrayBuffer()), alt: profile?.alt || "" };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

export function postSlug(title) {
  return String(title || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 110) || "post";
}

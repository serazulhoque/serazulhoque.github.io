export const DATA_URL = "https://krtnmzfucyfgalxvnuwj.supabase.co/rest/v1";
export const STORAGE_URL = "https://krtnmzfucyfgalxvnuwj.supabase.co/storage/v1";
export const PUBLIC_HEADERS = {
  apikey: "sb_publishable_JBm0UjGe5L4S2FfLxwimGw_E0PTjx0N",
  Authorization: "Bearer sb_publishable_JBm0UjGe5L4S2FfLxwimGw_E0PTjx0N",
};

export async function supabaseJSON(path, { method = "GET", body, timeout = 12000 } = {}) {
  const response = await fetch(path.startsWith("http") ? path : DATA_URL + path, {
    method,
    headers: {
      ...PUBLIC_HEADERS,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error("Supabase request failed: " + response.status + " " + path);
  return response.status === 204 ? null : response.json();
}

export async function fetchPublishedArticles() {
  const rows = await supabaseJSON(
    "/articles?select=id,title,status,document,published_at&status=eq.published&order=published_at.desc,id.asc",
  );
  if (!Array.isArray(rows)) throw new Error("Invalid articles response");
  return rows.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && item.status === "published");
}

export async function signStoragePath(storagePath, expiresIn = 3600) {
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i.test(storagePath)) {
    throw new Error("Invalid storage path");
  }
  const encoded = storagePath.split("/").map(encodeURIComponent).join("/");
  const data = await supabaseJSON(STORAGE_URL + "/object/sign/site-media/" + encoded, {
    method: "POST",
    body: { expiresIn },
  });
  const signed = data?.signedURL || data?.signedUrl;
  if (typeof signed !== "string" || !signed) throw new Error("Missing signed media URL");
  if (signed.startsWith("https://")) return signed;
  return STORAGE_URL + (signed.startsWith("/") ? signed : "/" + signed);
}

export async function downloadNamedMedia(name) {
  const rows = await supabaseJSON(
    "/media?name=eq." + encodeURIComponent(name) +
      "&is_public=eq.true&select=storage_path,alt&order=created_at.desc&limit=1",
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row?.storage_path) throw new Error("Missing published media: " + name);
  const url = await signStoragePath(row.storage_path, 120);
  const image = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!image.ok) throw new Error("Media download failed: " + name);
  return { bytes: Buffer.from(await image.arrayBuffer()), alt: row.alt || "" };
}

export function postSlug(title) {
  return String(title || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 110) || "post";
}

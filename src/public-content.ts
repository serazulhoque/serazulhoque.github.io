import { DATA_URL, PUBLIC_HEADERS, requestJSON } from "./public-api.ts";

export const STORAGE_URL = "https://krtnmzfucyfgalxvnuwj.supabase.co/storage/v1";
export const PROFILE_MEDIA_NAME = "profile-picture.webp";
export const HOMEPAGE_MEDIA_NAME = "homepage-photo.webp";

export type PublishedArticle = {
  id: string;
  title: string;
  document: unknown;
  published_at: string | null;
  status?: string;
};

export type PublicMedia = { url: string; alt: string };

type MediaRow = { id?: string; storage_path?: string; alt?: string; name?: string };

function restHeaders(): Record<string, string> {
  return {
    ...PUBLIC_HEADERS,
    Authorization: "Bearer " + PUBLIC_HEADERS.apikey,
  };
}

export function isPublishedArticle(value: unknown): value is PublishedArticle {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.title === "string";
}

export async function fetchPublishedArticles(
  limit?: number,
  signal?: AbortSignal,
): Promise<PublishedArticle[]> {
  const params = new URLSearchParams({
    select: "id,title,status,document,published_at",
    status: "eq.published",
    order: "published_at.desc,id.asc",
  });
  if (limit && limit > 0) params.set("limit", String(Math.min(50, limit)));
  const rows = await requestJSON<unknown>(
    DATA_URL + "/articles?" + params.toString(),
    { headers: restHeaders(), signal },
    10000,
  );
  if (!Array.isArray(rows)) throw new Error("Invalid article response");
  return rows.filter(isPublishedArticle).map((item) => ({
    id: item.id,
    title: item.title,
    document: item.document,
    published_at: typeof item.published_at === "string" ? item.published_at : null,
    status: "published",
  }));
}

export async function signStoragePath(
  storagePath: string,
  expiresIn = 3600,
  signal?: AbortSignal,
): Promise<string | null> {
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i.test(storagePath)) return null;
  const encoded = storagePath.split("/").map(encodeURIComponent).join("/");
  const data = await requestJSON<{ signedURL?: string; signedUrl?: string }>(
    STORAGE_URL + "/object/sign/site-media/" + encoded,
    {
      method: "POST",
      headers: { ...restHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn }),
      signal,
    },
    10000,
  );
  const signed = data?.signedURL || data?.signedUrl;
  if (typeof signed !== "string" || !signed) return null;
  if (/^https:\/\//.test(signed)) return signed;
  return STORAGE_URL + (signed.startsWith("/") ? signed : "/" + signed);
}

async function mediaRows(query: string, signal?: AbortSignal): Promise<MediaRow[]> {
  const rows = await requestJSON<unknown>(DATA_URL + "/media?" + query, {
    headers: restHeaders(),
    signal,
  }, 10000);
  return Array.isArray(rows) ? rows as MediaRow[] : [];
}

export async function resolveMediaId(
  mediaId: string,
  signal?: AbortSignal,
): Promise<PublicMedia | null> {
  if (!/^[0-9a-f-]{36}$/i.test(mediaId)) return null;
  const rows = await mediaRows(
    "id=eq." + encodeURIComponent(mediaId) + "&is_public=eq.true&select=id,storage_path,alt&limit=1",
    signal,
  );
  const row = rows[0];
  if (!row || typeof row.storage_path !== "string") return null;
  const url = await signStoragePath(row.storage_path, 3600, signal);
  return url ? { url, alt: typeof row.alt === "string" ? row.alt : "" } : null;
}

export async function resolveNamedMedia(
  name: string,
  signal?: AbortSignal,
): Promise<PublicMedia | null> {
  const rows = await mediaRows(
    "name=eq." + encodeURIComponent(name) +
      "&is_public=eq.true&select=id,storage_path,alt,name&order=created_at.desc&limit=1",
    signal,
  );
  const row = rows[0];
  if (!row || typeof row.storage_path !== "string") return null;
  const url = await signStoragePath(row.storage_path, 86400, signal);
  return url ? { url, alt: typeof row.alt === "string" ? row.alt : "" } : null;
}

export async function galleryHasPublishedItems(signal?: AbortSignal): Promise<boolean> {
  const rows = await requestJSON<unknown>(
    DATA_URL + "/gallery_items?select=id&is_published=eq.true&limit=1",
    { headers: restHeaders(), signal },
    8000,
  );
  return Array.isArray(rows) && rows.length > 0;
}

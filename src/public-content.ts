import { PUBLIC_API, requestJSON } from "./public-api.ts";
import { parsePageCopy } from "./page-copy-utils.ts";

export const PROFILE_MEDIA_NAME = "profile-picture.webp";
export const HOMEPAGE_MEDIA_NAME = "homepage-photo.webp";
export const PROFILE_IMAGE_URL = PUBLIC_API + "/profile-image.png";

export type PublishedArticle = {
  id: string;
  title: string;
  document: unknown;
  published_at: string | null;
  status?: string;
};

export type PublicMedia = { url: string; alt: string };

export type GalleryItem = {
  id: string;
  title: string;
  caption: string;
  media_id: string;
  url?: string;
  alt?: string;
};

export type LiveSitePayload = {
  pageCopy: unknown;
  items: unknown[];
  labels: Record<string, string>;
  design: Record<string, unknown>;
  settings: { title: string; description: string; contact_email: string };
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function unwrapItems(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const record = asRecord(value);
  return record && Array.isArray(record.items) ? record.items : [];
}

export function isPublishedArticle(value: unknown): value is PublishedArticle {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.title === "string";
}

function normalizeArticle(item: PublishedArticle): PublishedArticle {
  return {
    id: item.id,
    title: item.title,
    document: item.document,
    published_at: typeof item.published_at === "string" ? item.published_at : null,
    status: "published",
  };
}

export function publicMediaUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  if (/^https:\/\//.test(value)) return value;
  if (value.startsWith("/")) return "https://manage.serazulh.com" + value;
  return null;
}

export async function fetchPublishedArticles(
  limit?: number,
  signal?: AbortSignal,
): Promise<PublishedArticle[]> {
  const pageSize = 50;
  const collected: PublishedArticle[] = [];
  let page = 1;
  let total = Infinity;
  while (collected.length < total && page <= 20) {
    const data = await requestJSON<unknown>(
      PUBLIC_API + "/articles?page=" + page + "&limit=" + pageSize,
      { signal },
      10000,
    );
    const rows = unwrapItems(data).filter(isPublishedArticle).map(normalizeArticle);
    collected.push(...rows);
    const record = asRecord(data);
    total = record && typeof record.total === "number" ? record.total : collected.length;
    if (!rows.length || rows.length < pageSize) break;
    page += 1;
  }
  return limit && limit > 0 ? collected.slice(0, Math.min(50, limit)) : collected;
}

export async function resolveMediaId(
  mediaId: string,
  signal?: AbortSignal,
): Promise<PublicMedia | null> {
  if (!/^[0-9a-f-]{36}$/i.test(mediaId)) return null;
  const data = await requestJSON<unknown>(
    PUBLIC_API + "/media/" + encodeURIComponent(mediaId),
    { signal },
    10000,
  );
  const record = asRecord(data);
  const url = publicMediaUrl(record?.url);
  return url ? { url, alt: typeof record?.alt === "string" ? record.alt : "" } : null;
}

export async function resolveNamedMedia(
  name: string,
  signal?: AbortSignal,
): Promise<PublicMedia | null> {
  const path = name === HOMEPAGE_MEDIA_NAME ? "/homepage-photo" : "/profile";
  const data = await requestJSON<unknown>(PUBLIC_API + path, { signal }, 10000);
  const record = asRecord(data);
  const url = publicMediaUrl(record?.url);
  return url ? { url, alt: typeof record?.alt === "string" ? record.alt : "" } : null;
}

export async function fetchGalleryItems(signal?: AbortSignal): Promise<GalleryItem[]> {
  try {
    const data = await requestJSON<unknown>(PUBLIC_API + "/gallery", { signal }, 8000);
    return unwrapItems(data).flatMap((item) => {
      const record = asRecord(item);
      if (!record || typeof record.id !== "string") return [];
      return [{
        id: record.id,
        title: typeof record.title === "string" ? record.title : "",
        caption: typeof record.caption === "string" ? record.caption : "",
        media_id: typeof record.media_id === "string" ? record.media_id : "",
        url: publicMediaUrl(record.url) || undefined,
        alt: typeof record.alt === "string" ? record.alt : undefined,
      }];
    });
  } catch {
    // The current public API has no gallery list yet. Keep the empty gallery state.
    return [];
  }
}

export async function galleryHasPublishedItems(signal?: AbortSignal): Promise<boolean> {
  const items = await fetchGalleryItems(signal);
  return items.length > 0;
}

function stringLabels(value: unknown): Record<string, string> {
  const record = asRecord(value);
  if (!record) return {};
  const labels: Record<string, string> = {};
  for (const [key, text] of Object.entries(record)) {
    if (typeof text === "string") labels[key] = text;
  }
  return labels;
}

export function mergeLiveSitePayload(
  incoming: {
    sections?: unknown;
    entries?: unknown;
    labels?: unknown;
    settings?: unknown;
    design?: unknown;
  },
  fallback: LiveSitePayload,
): LiveSitePayload {
  const parsedCopy = parsePageCopy(incoming.sections);
  const items = unwrapItems(incoming.entries);
  const labels = stringLabels(incoming.labels);
  const mergedLabels = { ...fallback.labels };
  for (const [key, text] of Object.entries(labels)) {
    if (text.trim()) mergedLabels[key] = text;
  }
  // Keep the currently published page copy until the new database has a later
  // revision than the seed defaults shipped with an empty content migration.
  const incomingVersion = asRecord(incoming.sections)?.version;
  const fallbackVersion = asRecord(fallback.pageCopy)?.version;
  const useIncomingCopy = Boolean(parsedCopy) && !(
    incomingVersion === 1 && typeof fallbackVersion === "number" && fallbackVersion > 1
  );
  const settings = asRecord(incoming.settings);
  const design = asRecord(incoming.design);
  const fallbackSettings = fallback.settings;
  return {
    pageCopy: useIncomingCopy ? parsedCopy : fallback.pageCopy,
    items: items.length ? items : fallback.items,
    labels: Object.keys(labels).length ? mergedLabels : fallback.labels,
    design: design && Object.keys(design).length
      ? { ...fallback.design, ...design, layout_config: design.layout_config || fallback.design.layout_config }
      : fallback.design,
    settings: {
      title: typeof settings?.title === "string" && settings.title.trim()
        ? settings.title
        : fallbackSettings.title,
      description: typeof settings?.description === "string" && settings.description.trim()
        ? settings.description
        : fallbackSettings.description,
      contact_email: typeof settings?.contact_email === "string" && settings.contact_email.trim()
        ? settings.contact_email
        : fallbackSettings.contact_email,
    },
  };
}

export async function fetchLiveSitePayload(
  fallback: LiveSitePayload,
  signal?: AbortSignal,
): Promise<LiveSitePayload> {
  const [sections, entries, labels, settings] = await Promise.all([
    requestJSON<unknown>(PUBLIC_API + "/sections", { signal }, 10000).catch(() => null),
    requestJSON<unknown>(PUBLIC_API + "/content-entries", { signal }, 10000).catch(() => null),
    requestJSON<unknown>(PUBLIC_API + "/content-text", { signal }, 10000).catch(() => null),
    requestJSON<unknown>(PUBLIC_API + "/settings", { signal }, 10000).catch(() => null),
  ]);
  if (!sections && !entries && !labels && !settings) {
    throw new Error("Published content is unavailable.");
  }
  return mergeLiveSitePayload({ sections, entries, labels, settings }, fallback);
}

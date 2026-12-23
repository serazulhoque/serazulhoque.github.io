import { isCachedImageUrlValid, readCache, writeCache } from "./public-api.ts";
import { PROFILE_MEDIA_NAME, resolveNamedMedia } from "./public-content.ts";

// The tab icon and the profile photo use the same public image.
// Sharing this request avoids a second lookup on every page load.
const PROFILE_CACHE_KEY = "serazul-profile-photo-v1";
const FALLBACK_PHOTO = "/profile-icon.png";
let currentPhoto: Promise<string | null> | undefined;

export function getCachedProfilePhoto(): string {
  const cached = readCache(PROFILE_CACHE_KEY);
  return isCachedImageUrlValid(cached) ? cached : "";
}

// Deduplicate simultaneous refreshes from the header, constellation and favicon.
let pending = false;
let lastRefresh = 0;
export function getProfilePhoto(forceRefresh = false): Promise<string | null> {
  if (forceRefresh && !pending && Date.now() - lastRefresh > 1000) currentPhoto = undefined;
  if (currentPhoto) return currentPhoto;
  pending = true;
  lastRefresh = Date.now();
  const request = resolveNamedMedia(PROFILE_MEDIA_NAME)
    .then(media => {
      const url = media?.url && /^https:\/\//.test(media.url) ? media.url : null;
      if (url) writeCache(PROFILE_CACHE_KEY, url);
      return url;
    })
    .catch(() => null)
    .then(url => {
      pending = false;
      if (!url) currentPhoto = undefined;
      return url;
    });
  currentPhoto = request;
  return request;
}

export async function updateTabIcon(): Promise<void> {
  const url = await getProfilePhoto();
  const icon = document.querySelector<HTMLLinkElement>("link[data-profile-favicon]");
  if (icon) icon.href = url || FALLBACK_PHOTO;
}

export { FALLBACK_PHOTO };

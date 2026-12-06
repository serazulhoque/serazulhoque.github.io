import { isCachedImageUrlValid, readCache, writeCache } from "./public-api.ts";

// The tab icon and the profile photo use the same public image.
// Sharing this request avoids a second backend call on every page load.
const PROFILE_URL = "https://serazul-backend.vercel.app/api/public/profile";
const PROFILE_CACHE_KEY = "serazul-profile-photo-v1";
let currentPhoto: Promise<string | null> | undefined;

export function getCachedProfilePhoto(): string {
  const cached = readCache(PROFILE_CACHE_KEY);
  return isCachedImageUrlValid(cached) ? cached : "";
}

export function getProfilePhoto(forceRefresh = false): Promise<string | null> {
  if (forceRefresh) currentPhoto = undefined;
  if (!currentPhoto) {
    currentPhoto = fetch(PROFILE_URL, {
      credentials: "omit",
      cache: "no-store"
    })
      .then(response => {
        if (!response.ok) throw new Error("Profile photo unavailable");
        return response.json();
      })
      .then(data => {
        const url = typeof data?.url === "string" && /^https:\/\//.test(data.url)
          ? (data.url as string)
          : null;
        if (url) writeCache(PROFILE_CACHE_KEY, url);
        return url;
      })
      // Transient network errors should not permanently cache a missing photo
      // for the rest of this page session.
      .catch(() => {
        currentPhoto = undefined;
        return null;
      });
  }
  return currentPhoto;
}

export async function updateTabIcon(): Promise<void> {
  const url = await getProfilePhoto();
  if (!url) return;
  const icon = document.querySelector<HTMLLinkElement>("link[data-profile-favicon]");
  if (icon) icon.href = url;
}

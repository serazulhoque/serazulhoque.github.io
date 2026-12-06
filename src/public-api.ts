// These are public addresses and a publishable key, never admin credentials.
export const API_URL = "https://serazul-backend.vercel.app/api/public";
export const DATA_URL = "https://krtnmzfucyfgalxvnuwj.supabase.co/rest/v1";
export const PUBLIC_HEADERS = {
  apikey: "sb_publishable_JBm0UjGe5L4S2FfLxwimGw_E0PTjx0N",
};

// One place for HTTP errors, timeouts and cancellation. Never retry writes
// automatically: a timed-out submission may already have reached the server.
export async function requestJSON<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000,
): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) cancel();
  else options.signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(
    () =>
      controller.abort(
        new Error("The connection timed out. Please try again later."),
      ),
    timeoutMs,
  );
  try {
    const response = await fetch(url, {
      credentials: "omit",
      cache: "no-store",
      ...options,
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(
        "The request could not be completed. Please try again later.",
      );
    return response.status === 204 ? (null as T) : await response.json();
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", cancel);
  }
}

export function readCache(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
export function writeCache(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Cached content is optional when storage is unavailable or full. */
  }
}

/** Generate a UUID without requiring crypto.randomUUID in older WebViews. */
export function randomId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  } catch {
    /* Fall through to Math.random when WebView crypto is restricted. */
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Timeout signal compatible with WebViews lacking AbortSignal.timeout. */
export function createTimeoutSignal(ms: number): {
  signal?: AbortSignal;
  cleanup: () => void;
} {
  if (typeof AbortController !== "function") {
    return { signal: undefined, cleanup: () => {} };
  }
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error("The connection timed out. Please try again later.")),
    ms,
  );
  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timer),
  };
}

/** Verify cached signed storage URLs have not expired before reusing them. */
export function isCachedImageUrlValid(url: unknown): url is string {
  if (typeof url !== "string" || !/^https:\/\//.test(url)) return false;
  try {
    const parsed = new URL(url);
    const token = parsed.searchParams.get("token");
    if (!token) return true;
    const parts = token.split(".");
    if (parts.length < 2) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64)) as { exp?: unknown };
    if (typeof payload.exp === "number") {
      return payload.exp * 1000 > Date.now() + 60_000;
    }
  } catch {
    return false;
  }
  return true;
}

/** Safely query a CSS media feature in older or restricted WebViews. */
export function safeMatchMedia(query: string): MediaQueryList | null {
  try {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return window.matchMedia(query);
    }
  } catch {
    /* Older or restricted WebViews may lack matchMedia. */
  }
  return null;
}

/** Subscribe to MediaQueryList changes with legacy addListener fallback. */
export function onMediaQueryChange(
  media: MediaQueryList | null | undefined,
  handler: () => void,
): () => void {
  if (!media) return () => {};
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }
  if (typeof media.addListener === "function") {
    media.addListener(handler);
    return () => media.removeListener(handler);
  }
  return () => {};
}

// Keep background content updates from competing with the initial page render.
// The published snapshot is already visible in HTML, even on slow connections.
export function refreshAfterFirstPaint(work: () => void, signal: AbortSignal): void {
  if (typeof window === "undefined") return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let scheduled = false;
  const start = () => {
    if (signal.aborted || scheduled) return;
    scheduled = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { if (!signal.aborted) work(); }, 700);
  };
  if (document.readyState === "complete") start();
  else {
    window.addEventListener("load", start, { once: true, signal });
    // Do not stall refresh forever because of a slow image or analytics request.
    timer = setTimeout(start, 2400);
  }
  signal.addEventListener("abort", () => { if (timer) clearTimeout(timer); }, { once: true });
}

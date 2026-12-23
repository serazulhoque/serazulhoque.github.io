import snapshot from "./site-snapshot.json" with { type: "json" };
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { readCache, writeCache } from "./public-api";
import { fetchLiveSitePayload, mergeLiveSitePayload, type LiveSitePayload } from "./public-content";

export type LiveSiteData = LiveSitePayload & { fresh: boolean };

const snapshotPayload: LiveSitePayload = {
  pageCopy: snapshot.pageCopy,
  items: snapshot.items,
  labels: snapshot.labels,
  design: { layout_config: snapshot.layout },
  settings: { title: "Serazul Hoque", description: "", contact_email: "hello@serazulh.com" },
};

const initial: LiveSiteData = { ...snapshotPayload, fresh: false };

const SiteContext = createContext<LiveSiteData>(initial);
export const useLiveSite = () => useContext(SiteContext);

// The head begins the request while the browser downloads the React bundle.
// Reuse that request here to avoid starting the network round-trip after hydration.
declare global {
  interface Window {
    __portfolioFreshRequest?: Promise<unknown>;
  }
}
const LIVE_SITE_CACHE_KEY = "serazul-live-site-v2";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseLiveSiteData(result: unknown, fallback: LiveSitePayload, fresh: boolean): LiveSiteData | null {
  const data = asRecord(result);
  if (!data) return null;
  // Combined cache from this site, or a prefetched set of public API payloads.
  const merged = "pageCopy" in data || "items" in data
    ? mergeLiveSitePayload({
        sections: data.pageCopy,
        entries: data.items,
        labels: data.labels,
        settings: data.settings,
        design: data.design,
      }, fallback)
    : mergeLiveSitePayload({
        sections: data.sections,
        entries: data.entries,
        labels: data.labels,
        settings: data.settings,
        design: data.design,
      }, fallback);
  if (!merged.pageCopy || typeof merged.pageCopy !== "object") return null;
  return { ...merged, fresh };
}

async function getFreshSiteData(signal: AbortSignal, fallback: LiveSitePayload): Promise<LiveSiteData> {
  const prefetched = window.__portfolioFreshRequest;
  window.__portfolioFreshRequest = undefined;
  const prefetchedResult = prefetched ? await prefetched : null;
  const prefetchRecord = asRecord(prefetchedResult);
  const prefetchHasData = Boolean(
    prefetchRecord && (prefetchRecord.sections || prefetchRecord.entries || prefetchRecord.labels || prefetchRecord.settings || prefetchRecord.pageCopy),
  );
  const parsedPrefetch = prefetchHasData ? parseLiveSiteData(prefetchedResult, fallback, true) : null;
  if (parsedPrefetch) {
    writeCache(LIVE_SITE_CACHE_KEY, {
      pageCopy: parsedPrefetch.pageCopy,
      items: parsedPrefetch.items,
      labels: parsedPrefetch.labels,
      design: parsedPrefetch.design,
      settings: parsedPrefetch.settings,
    });
    return parsedPrefetch;
  }
  const merged = await fetchLiveSitePayload(fallback, signal);
  if (signal.aborted) throw new Error("Cancelled");
  writeCache(LIVE_SITE_CACHE_KEY, merged);
  return { ...merged, fresh: true };
}

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function LiveSiteProvider({ children }: { children: ReactNode }) {
  // Server HTML and the first hydration render must agree. Once mounted,
  // apply any verified cached payload immediately and sync in the background.
  const [data, setData] = useState<LiveSiteData>(initial);
  const [attempt, setAttempt] = useState(0);

  useIsomorphicLayoutEffect(() => {
    const cached = parseLiveSiteData(readCache(LIVE_SITE_CACHE_KEY), snapshotPayload, true);
    if (cached) setData(prev => prev.fresh ? prev : cached);
    document.documentElement.dataset.siteFresh = "ready";
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function refresh() {
      try {
        const next = await getFreshSiteData(controller.signal, snapshotPayload);
        if (active && !controller.signal.aborted) {
          setData(next);
          document.documentElement.dataset.siteFresh = "ready";
        }
      } catch {
        /* Keep prerendered or cached content visible when refresh fails. */
      }
    }
    void refresh();
    return () => { active = false; controller.abort(); };
  }, [attempt]);

  // General site details are edited in the dashboard, not in HTML templates.
  // Preserve the more specific titles on blog/about/contact routes.
  useEffect(() => {
    if (!data.fresh || window.location.pathname !== "/") return;
    const name = data.settings.title.trim();
    const description = data.settings.description.trim();
    if (name) document.title = name === "Serazul Hoque"
      ? "Serazul Hoque | Software Engineering Student & AI Enthusiast" : name;
    if (description) {
      const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (meta) meta.content = description;
    }
  }, [data]);

  // A tab returning from the admin dashboard or browser back/forward cache must
  // recheck the database rather than revealing the old in-memory version.
  useEffect(() => {
    let lastRefresh = 0;
    const requestRefresh = () => {
      // pageshow and visibilitychange often fire together on mobile.
      // Avoid cancelling and restarting the same network request.
      const now = Date.now();
      if (now - lastRefresh < 1500) return;
      lastRefresh = now;
      setAttempt(value => value + 1);
    };
    const onReturn = (event: PageTransitionEvent) => {
      if (event.persisted) requestRefresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") requestRefresh();
    };
    window.addEventListener("pageshow", onReturn);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pageshow", onReturn);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return <SiteContext.Provider value={data}>{children}</SiteContext.Provider>;
}

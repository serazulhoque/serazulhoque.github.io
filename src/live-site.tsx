import snapshot from "./site-snapshot.json" with { type: "json" };
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { DATA_URL, PUBLIC_HEADERS, readCache, requestJSON, writeCache } from "./public-api";

export type LiveSiteData = {
  pageCopy: unknown;
  items: unknown[];
  labels: Record<string, string>;
  design: Record<string, unknown>;
  settings: {title:string; description:string; contact_email:string};
  fresh: boolean;
};

const initial: LiveSiteData = {
  pageCopy: snapshot.pageCopy,
  items: snapshot.items,
  labels: snapshot.labels,
  design: { layout_config: snapshot.layout },
  settings: {title:"Serazul Hoque",description:"",contact_email:"hello@serazulh.com"},
  fresh: false
};

const SiteContext = createContext<LiveSiteData>(initial);
export const useLiveSite = () => useContext(SiteContext);

// The head begins the request while the browser downloads the React bundle.
// Reuse that request here to avoid starting the network round-trip after hydration.
declare global {
  interface Window {
    __portfolioFreshRequest?: Promise<unknown>;
  }
}
const PORTFOLIO_URL = DATA_URL + "/rpc/get_portfolio_public_content";
const LIVE_SITE_CACHE_KEY = "serazul-live-site-v1";

function parseLiveSiteData(result: unknown, fresh: boolean): LiveSiteData | null {
  if (!result || typeof result !== "object" || Array.isArray(result)) return null;
  const data = result as Record<string, unknown>;
  const page = data.pageCopy;
  const items = data.items;
  const labels = data.labels;
  const design = data.design;
  const settings = data.settings;
  if (!page || typeof page !== "object" || Array.isArray(page) ||
      typeof (page as Record<string, unknown>).hero_line_one !== "string" ||
      !Array.isArray(items) ||
      !labels || typeof labels !== "object" || Array.isArray(labels) ||
      !design || typeof design !== "object" || Array.isArray(design)) {
    return null;
  }
  const publicLabels: Record<string, string> = {};
  for (const [key, value] of Object.entries(labels)) {
    if (typeof value === "string") publicLabels[key] = value;
  }
  return {
    pageCopy: page,
    items,
    labels: publicLabels,
    design: design as Record<string, unknown>,
    settings: settings && typeof settings === "object" && !Array.isArray(settings) ? {
      title: typeof (settings as Record<string, unknown>).title === "string" ? String((settings as Record<string, unknown>).title) : "Serazul Hoque",
      description: typeof (settings as Record<string, unknown>).description === "string" ? String((settings as Record<string, unknown>).description) : "",
      contact_email: typeof (settings as Record<string, unknown>).contact_email === "string" ? String((settings as Record<string, unknown>).contact_email) : "hello@serazulh.com"
    } : initial.settings,
    fresh
  };
}

async function getFreshSiteData(signal: AbortSignal): Promise<LiveSiteData> {
  const prefetched = window.__portfolioFreshRequest;
  window.__portfolioFreshRequest = undefined;
  let result = prefetched ? await prefetched : null;
  if (!result)
    result = await requestJSON<unknown>(PORTFOLIO_URL, {
      headers: PUBLIC_HEADERS, signal
    }, 10000);
  if (signal.aborted) throw new Error("Cancelled");
  const parsed = parseLiveSiteData(result, true);
  if (!parsed) throw new Error("Published content is incomplete.");
  writeCache(LIVE_SITE_CACHE_KEY, {
    pageCopy: parsed.pageCopy,
    items: parsed.items,
    labels: parsed.labels,
    design: parsed.design,
    settings: parsed.settings
  });
  return parsed;
}

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function LiveSiteProvider({ children }: { children: ReactNode }) {
  // Server HTML and the first hydration render must agree. Once mounted,
  // apply any verified cached payload immediately and sync in the background.
  const [data, setData] = useState<LiveSiteData>(initial);
  const [attempt, setAttempt] = useState(0);

  useIsomorphicLayoutEffect(() => {
    const cached = parseLiveSiteData(readCache(LIVE_SITE_CACHE_KEY), true);
    if (cached) setData(prev => prev.fresh ? prev : cached);
    document.documentElement.dataset.siteFresh = "ready";
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function refresh() {
      try {
        const next = await getFreshSiteData(controller.signal);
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

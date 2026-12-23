"use client";

import {useEffect} from "react";
import {onMediaQueryChange, safeMatchMedia} from "./public-api";

/** Adds motion only after hydration. Nothing is hidden without JavaScript. */
export default function SiteMotion() {
  useEffect(() => {
    const reduced = safeMatchMedia("(prefers-reduced-motion: reduce)");
    const selector = [
      ".about-main :is(h1,h2)", ".about-columns p", ".journey-intro",
      ".journey-entry", ".extra-story",
      ".closing-section",
      ".published-articles > :is(h1,h2)", ".published-articles-intro", ".gallery-page > h1", ".contact-section :is(h1,h2)",
    ].join(",");
    let intersection: IntersectionObserver | null = null;
    let mutation: MutationObserver | null = null;
    let frame = 0;

    const clear = () => {
      intersection?.disconnect();
      intersection = null;
      document.querySelectorAll<HTMLElement>(".site-motion-item").forEach(el => {
        el.classList.remove("site-motion-item", "site-motion-visible", "site-motion-enter");
      });
    };

    // Process only newly inserted elements. Batch layout reads before writes.
    const pending = new Set<HTMLElement>();
    const collect = (node: Node) => {
      if (!(node instanceof HTMLElement)) return;
      if (node.matches(selector)) pending.add(node);
      node.querySelectorAll<HTMLElement>(selector).forEach(el => pending.add(el));
    };
    const scan = () => {
      frame = 0;
      if (reduced?.matches || !intersection) { pending.clear(); return; }
      const height = window.innerHeight;
      const candidates = [...pending].filter(el => el.isConnected && !el.classList.contains("site-motion-item"));
      pending.clear();
      const measurements = candidates.map(el => {
        const bounds = el.getBoundingClientRect();
        return {el, visible: bounds.top < height && bounds.bottom > 0};
      });
      for (const {el,visible} of measurements) {
        if (visible) {
          el.classList.add("site-motion-visible");
          if (el.matches("h1,h2,.about-columns p,.journey-entry,.published-article-title,.gallery-tile")) el.classList.add("site-motion-enter");
        }
        if (el.matches(".journey-entry,.published-article-title,.gallery-tile,.about-columns p")) {
          const index = Array.prototype.indexOf.call(el.parentElement?.children ?? [], el);
          el.style.setProperty("--motion-delay", `${Math.min(Math.max(index,0),3)*45}ms`);
        }
        el.classList.add("site-motion-item");
        if (!visible) intersection.observe(el);
      }
    };
    const queueScan = () => {
      if (!frame && pending.size) frame = window.requestAnimationFrame(scan);
    };

    const setup = () => {
      clear();
      if (reduced?.matches || !("IntersectionObserver" in window)) return;
      intersection = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("site-motion-visible");
          intersection?.unobserve(entry.target);
        }
      }, {threshold: 0.06, rootMargin: "0px 0px -30px 0px"});
      collect(document.getElementById("root") ?? document.body);
      queueScan();
    };

    setup();
    mutation = new MutationObserver(records => {
      if (!intersection || reduced?.matches) return;
      for (const record of records) {
        record.addedNodes.forEach(collect);
        record.removedNodes.forEach(node => {
          if (!(node instanceof HTMLElement)) return;
          intersection?.unobserve(node);
          node.querySelectorAll(".site-motion-item").forEach(el => intersection?.unobserve(el));
        });
      }
      queueScan();
    });
    mutation.observe(document.getElementById("root") ?? document.body, {childList: true, subtree: true});
    const stopMedia = onMediaQueryChange(reduced, setup);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      mutation?.disconnect();
      pending.clear();
      stopMedia();
      clear();
    };
  }, []);
  useEffect(() => {
    // Let supporting browsers prefetch only public navigation destinations on intent.
    // Native navigation, history, canonical URLs and fresh data checks remain intact.
    const connection = (navigator as Navigator & {connection?: {saveData?: boolean; effectiveType?: string}}).connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "")) return;
    if (new URLSearchParams(location.search).has("customize-preview")) return;
    if (!HTMLScriptElement.supports?.("speculationrules")) {
      const prepared = new Set<string>();
      const warm = (event: Event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const anchor = target.closest<HTMLAnchorElement>("a[href]");
        if (!anchor || anchor.origin !== location.origin || !["/","/aboutme","/blog","/gallery","/get-in-touch","/askme"].includes(anchor.pathname.replace(/\/$/, "") || "/") || anchor.search || anchor.hash || anchor.pathname === location.pathname || prepared.has(anchor.href)) return;
        prepared.add(anchor.href);
        const link = document.createElement("link");
        link.rel = "prefetch"; link.href = anchor.href;
        document.head.appendChild(link);
      };
      document.addEventListener("pointerover",warm,{passive:true});
      document.addEventListener("focusin",warm);
      document.addEventListener("touchstart",warm,{passive:true});
      return () => {document.removeEventListener("pointerover",warm);document.removeEventListener("focusin",warm);document.removeEventListener("touchstart",warm);};
    }
    const rules = document.createElement("script");
    rules.type = "speculationrules";
    rules.textContent = JSON.stringify({prefetch:[{where:{selector_matches:["a[href=\"/\"]","a[href=\"/aboutme\"]","a[href=\"/blog\"]","a[href=\"/gallery\"]","a[href=\"/get-in-touch\"]","a[href=\"/askme\"]"].join(",")},eagerness:"moderate"}]});
    document.head.appendChild(rules);
    return () => rules.remove();
  }, []);
  return null;
}

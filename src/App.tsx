"use client";
import SiteFooter from "./site-footer";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {useLivePageCopy} from "./page-copy";
import {aboutIntroductionParagraphs} from "./page-copy-utils";
import {useSiteLayout,sectionOrder,styleFor,type LayoutConfig} from "./site-layout";
import {PUBLIC_API,readCache,requestJSON,writeCache} from "./public-api";
import {readPublicSession,writePublicSession} from "./public-performance";
import {fetchPublishedArticles,resolveMediaId,type PublishedArticle} from "./public-content";
import {currentPathname} from "./ssr-path";
import articlesSnapshot from "./articles-snapshot.json" with { type: "json" };
import homepagePhotoSnapshot from "./homepage-photo-snapshot.json" with { type: "json" };
import SiteHeader from "./site-header";
import AboutNeuralNetwork, {AboutTerminal, AboutTechnologyLabels} from "./about-ai";
import HomeIntro from "./home-intro";
import Gallery from "./gallery";
import SiteDesign from "./site-design";
import ContactOptions from "./contact-options";
import ContactSocials from "./contact-socials";
import VisitAnalytics from "./visit-analytics";
import {useSiteContent,textValue,ContentStories,type SiteEntry} from "./site-content";
import {LiveSiteProvider} from "./live-site";
import SiteMotion from "./site-motion";

type HeroPhotoData = { url: string; alt: string; caption: string };
const HOMEPAGE_PHOTO_CACHE_KEY = "serazul-homepage-photo-v1";

function parseHomepagePhoto(value: unknown): HeroPhotoData | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (typeof data.url !== "string" || !/^https:\/\//.test(data.url)) return null;
  return {
    url: data.url,
    alt: typeof data.alt === "string" && data.alt.trim() ? data.alt : "Portrait of Serazul Hoque",
    caption: typeof data.caption === "string" ? data.caption.trim() : "",
  };
}

const SNAPSHOT_HOMEPAGE_PHOTO = parseHomepagePhoto(homepagePhotoSnapshot);

function readCachedHomepagePhoto(): HeroPhotoData | null {
  return parseHomepagePhoto(readCache(HOMEPAGE_PHOTO_CACHE_KEY));
}

function writeCachedHomepagePhoto(photo: HeroPhotoData): void {
  writeCache(HOMEPAGE_PHOTO_CACHE_KEY, photo);
}

function HeroPhoto() {
  const [photo, setPhoto] = useState<HeroPhotoData | null>(SNAPSHOT_HOMEPAGE_PHOTO);
  const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
  useIsoLayoutEffect(() => {
    const cached = readCachedHomepagePhoto();
    if (cached) setPhoto(cached);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const early = (window as Window & { __homepagePhotoRequest?: Promise<unknown> }).__homepagePhotoRequest;
    const fetchPhoto = () => requestJSON<unknown>(PUBLIC_API + "/homepage-photo", { signal: controller.signal }, 10000);
    const request = early
      ? Promise.race([
          early.catch(() => null),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 3000)),
        ]).then(data => data || fetchPhoto())
      : fetchPhoto();
    request.then((data: unknown) => {
      if (controller.signal.aborted) return;
      const next = parseHomepagePhoto(data);
      if (next) {
        writeCachedHomepagePhoto(next);
        writePublicSession("homepage-photo", next);
        setPhoto(next);
      } else if (data && typeof data === "object" && (data as { url?: unknown }).url === null) {
        setPhoto(null);
        writeCache(HOMEPAGE_PHOTO_CACHE_KEY, null);
        writePublicSession("homepage-photo", null);
      }
    }).catch(() => { /* Keep the cached or snapshot portrait when a refresh fails. */ });
    return () => controller.abort();
  }, []);
  return <figure style={{margin:0,minWidth:0}}><div className="hero-photo">
    {photo
      ? <img src={photo.url} alt={photo.alt} width={1200} height={1600} loading="eager" decoding="async" fetchPriority="high" referrerPolicy="no-referrer" onError={() => setPhoto(null)} />
      : <div className="hero-photo-placeholder" role="img" aria-label="A personal photo will appear here">
          <span className="hero-photo-placeholder-mark" aria-hidden="true">SH.</span>
          <span className="hero-photo-placeholder-note">A PERSONAL PORTRAIT</span>
        </div>}
  </div>{photo?.caption ? <figcaption style={{font:"italic 14px/1.5 Cardo, Georgia, serif",color:"var(--muted)",textAlign:"center",marginTop:6}}>{photo.caption}</figcaption> : null}</figure>;
}

type BlogMedia = { url: string; alt: string };
const BLOG_MEDIA_CACHE_TTL = 30 * 60_000;
const blogMediaPromises = new Map<string, Promise<BlogMedia | null>>();

function getSnapshotArticles(limit?: number): PublishedArticle[] {
  if (!Array.isArray(articlesSnapshot)) return [];
  const valid = (articlesSnapshot as unknown[]).filter(
    (item): item is PublishedArticle =>
      !!item && typeof item === "object" && !Array.isArray(item) &&
      typeof (item as PublishedArticle).id === "string" &&
      typeof (item as PublishedArticle).title === "string"
  );
  return limit ? valid.slice(0, limit) : valid;
}

function readCachedBlogMedia(mediaId: string): BlogMedia | null {
  const sessionHit = readPublicSession<BlogMedia>("blog-media:" + mediaId);
  if (sessionHit && typeof sessionHit.url === "string" && /^https:\/\//.test(sessionHit.url)) {
    return sessionHit;
  }
  const stored = readCache("blog-media-v1:" + mediaId) as { at?: unknown; url?: unknown; alt?: unknown } | null;
  if (
    stored &&
    typeof stored.at === "number" &&
    Date.now() - stored.at <= BLOG_MEDIA_CACHE_TTL &&
    Date.now() >= stored.at &&
    typeof stored.url === "string" &&
    /^https:\/\//.test(stored.url)
  ) {
    return { url: stored.url, alt: typeof stored.alt === "string" ? stored.alt : "" };
  }
  return null;
}

function writeCachedBlogMedia(mediaId: string, media: BlogMedia): void {
  writePublicSession("blog-media:" + mediaId, media);
  writeCache("blog-media-v1:" + mediaId, { at: Date.now(), url: media.url, alt: media.alt });
}

function resolveBlogMedia(mediaId: string): Promise<BlogMedia | null> {
  const existing = blogMediaPromises.get(mediaId);
  if (existing) return existing;
  const prefetched = (window as Window & { __blogMediaRequests?: Record<string, Promise<unknown>> }).__blogMediaRequests?.[mediaId];
  const task = (prefetched
    ? prefetched.catch(() => null)
    : Promise.resolve(null)
  ).then(async (prefetchedData) => {
    const data = (prefetchedData && typeof prefetchedData === "object" ? prefetchedData as {url?:unknown;alt?:unknown} : null) || await resolveMediaId(mediaId);
    if (data && typeof data.url === "string" && /^https:\/\//.test(data.url)) {
      const next: BlogMedia = { url: data.url, alt: typeof data.alt === "string" ? data.alt : "" };
      writeCachedBlogMedia(mediaId, next);
      return next;
    }
    return null;
  }).catch(() => null);
  blogMediaPromises.set(mediaId, task);
  return task;
}

function extractMediaIds(content: unknown, max = 12): string[] {
  const ids: string[] = [];
  const stack: unknown[] = Array.isArray(content) ? [...content] : [content];
  while (stack.length && ids.length < max) {
    const node = stack.shift();
    if (!node || typeof node !== "object") continue;
    if (Array.isArray(node)) { stack.unshift(...node); continue; }
    const item = node as Record<string, unknown>;
    if (item.type === "image" && typeof item.media_id === "string" && /^[0-9a-f-]{36}$/i.test(item.media_id) && !ids.includes(item.media_id)) {
      ids.push(item.media_id);
    }
    if (Array.isArray(item.children)) stack.unshift(...item.children);
  }
  return ids;
}

function estimateReadMinutes(content: unknown): number {
  let words = 0;
  const stack: unknown[] = Array.isArray(content) ? [...content] : [content];
  while (stack.length) {
    const node = stack.shift();
    if (!node || typeof node !== "object") continue;
    if (Array.isArray(node)) { stack.unshift(...node); continue; }
    const item = node as Record<string, unknown>;
    if (item.type === "text" && typeof item.text === "string") {
      const trimmed = item.text.trim();
      if (trimmed) words += trimmed.split(/\s+/).length;
    }
    if (Array.isArray(item.children)) stack.unshift(...item.children);
  }
  return Math.max(1, Math.round(words / 200));
}

function prefetchArticleMedia(content: unknown): void {
  if (typeof window === "undefined") return;
  const ids = extractMediaIds(content, 4);
  for (const id of ids) {
    const cached = readCachedBlogMedia(id);
    if (cached) {
      const preload = new Image();
      preload.decoding = "async";
      preload.src = cached.url;
      continue;
    }
    void resolveBlogMedia(id).then(media => {
      if (media) {
        const preload = new Image();
        preload.decoding = "async";
        preload.src = media.url;
      }
    });
  }
}
function postSlug(title:string){
  return title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,110)||"post";
}
function postUrl(article:PublishedArticle){
  return "/blog/"+postSlug(article.title);
}
function selectedPostIndex(articles:PublishedArticle[]){
  const match=currentPathname().match(/^\/blog\/([^/]+)\/?$/);
  if(!match)return null;
  // Malformed URL escapes are possible in external links; never crash the page.
  let slug: string;
  try { slug=decodeURIComponent(match[1]); }
  catch { return null; }
  const index=articles.findIndex(article=>postSlug(article.title)===slug);
  return index<0?null:index;
}


const ARTICLE_TAGS = new Set(["p", "div", "span", "strong", "b", "em", "i", "br", "ul", "ol", "li", "h2", "h3", "blockquote"]);
const ARTICLE_FONTS = ["system-ui, sans-serif", "Arial, sans-serif", "Georgia, serif", "Times New Roman, serif", "Verdana, sans-serif", "Courier New, monospace", "Inter, system-ui, sans-serif", "Roboto, Arial, sans-serif", "Playfair Display, Georgia, serif", "Open Sans, Arial, sans-serif", "Montserrat, Arial, sans-serif", "Cardo, Georgia, serif", "Bricolage Grotesque, sans-serif", "IBM Plex Mono, monospace"];
const normalizeFont = (value: string) => value.replace(/["'\s]/g, "").toLowerCase();

function articleStyle(styles: unknown): CSSProperties | undefined {
  if (!styles || typeof styles !== "object" || Array.isArray(styles)) return undefined;
  const source = styles as Record<string, unknown>;
  const next: Record<string, string> = {};
  if (typeof source.fontFamily === "string") {
    const normalized = normalizeFont(source.fontFamily);
    if (normalized !== "bricolagegrotesque,sans-serif") {
      const family = ARTICLE_FONTS.find(font => normalizeFont(font) === normalized);
      if (family) next.fontFamily = family;
    }
  }
  if (typeof source.fontSize === "string" && /^\d+(\.\d+)?px$/.test(source.fontSize) && parseFloat(source.fontSize) >= 8 && parseFloat(source.fontSize) <= 96) next.fontSize = source.fontSize;
  if (typeof source.fontWeight === "string" && ["normal", "bold", "400", "700"].includes(source.fontWeight)) next.fontWeight = source.fontWeight;
  if (typeof source.fontStyle === "string" && ["normal", "italic"].includes(source.fontStyle)) next.fontStyle = source.fontStyle;
  if (typeof source.textAlign === "string" && ["left", "center", "right", "justify"].includes(source.textAlign)) next.textAlign = source.textAlign;
  if (typeof source.color === "string") {
    const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(source.color);
    if (/^#[\da-f]{6}$/i.test(source.color) || (rgb && rgb.slice(1).every(value => Number(value) <= 255))) next.color = source.color;
  }
  return Object.keys(next).length ? next : undefined;
}

function ArticleImage({ mediaId, caption, eager }: { mediaId: string; caption: string; eager: boolean }) {
  const [media, setMedia] = useState<BlogMedia | null>(null);
  useEffect(() => {
    let active = true;
    const cached = readCachedBlogMedia(mediaId);
    if (cached) setMedia(cached);
    void resolveBlogMedia(mediaId).then(next => { if (active && next) setMedia(next); });
    return () => { active = false; };
  }, [mediaId]);
  if (!media) return caption ? <figure style={{margin:"1.5em 0",maxWidth:"100%",textAlign:"center"}}><figcaption style={{font:"italic 14px/1.5 Cardo,Georgia,serif",color:"var(--muted)",marginTop:6}}>{caption}</figcaption></figure> : null;
  return <figure style={{margin:"1.5em 0",maxWidth:"100%",textAlign:"center"}}>
    <img src={media.url} alt={media.alt} loading={eager?"eager":"lazy"} decoding="async" fetchPriority={eager?"high":"auto"} style={{display:"block",maxWidth:"100%",height:"auto",margin:"auto"}} />
    {caption ? <figcaption style={{font:"italic 14px/1.5 Cardo,Georgia,serif",color:"var(--muted)",marginTop:6}}>{caption}</figcaption> : null}
  </figure>;
}

function renderArticleNodes(content: unknown, depth: number, counts: {nodes:number;characters:number;images:number}): ReactNode {
  if (counts.nodes >= 3000 || depth > 20 || !content) return null;
  if (Array.isArray(content)) return content.map((item, index) => <Fragment key={index}>{renderArticleNodes(item, depth, counts)}</Fragment>);
  if (typeof content !== "object") return null;
  counts.nodes++;
  const node = content as Record<string, unknown>;
  if (node.type === "text") {
    const text = typeof node.text === "string" ? node.text.slice(0, Math.max(0, 20000 - counts.characters)) : "";
    counts.characters += text.length;
    return text;
  }
  if (node.type === "image" && typeof node.media_id === "string" && /^[0-9a-f-]{36}$/i.test(node.media_id)) {
    const imageIndex = counts.images++;
    return <ArticleImage mediaId={node.media_id} caption={typeof node.caption === "string" ? node.caption.trim() : ""} eager={imageIndex === 0} />;
  }
  if (typeof node.type !== "string" || !ARTICLE_TAGS.has(node.type)) return null;
  const style = articleStyle(node.styles);
  if (node.type === "br") return <br style={style} />;
  const children = Array.isArray(node.children) ? node.children.map((child, index) => <Fragment key={index}>{renderArticleNodes(child, depth + 1, counts)}</Fragment>) : null;
  // Browsers rewrite invalid nests such as <p><p> before React hydrates.
  const blockChild = Array.isArray(node.children) && node.children.some(child => child && typeof child === "object" && !Array.isArray(child) && ["p","div","ul","ol","h2","h3","blockquote","image"].includes(String((child as Record<string, unknown>).type)));
  const Tag = (node.type === "p" && blockChild ? "div" : node.type) as "p" | "div" | "span" | "strong" | "b" | "em" | "i" | "ul" | "ol" | "li" | "h2" | "h3" | "blockquote";
  return <Tag style={style}>{children}</Tag>;
}

function ArticleDocument({ content, layout, articleId }: { content: unknown;layout?:LayoutConfig;articleId?:string }) {
  const counts = {nodes:0, characters:0, images:0};
  return <div className="published-article-body" data-edit-key={articleId?"article:"+articleId+":body":"blog_body"} style={layout?styleFor(layout,"article:"+articleId,"body"):undefined}>
    {renderArticleNodes(content, 0, counts)}
  </div>;
}

function PublishedArticles({labels,limit,standalone=false,layout}:{labels:Record<string,string>;limit?:number;standalone?:boolean;layout?:LayoutConfig}) {
  const initialSnapshot = getSnapshotArticles(limit);
  const [articles, setArticles] = useState<PublishedArticle[]>(initialSnapshot);
  const [selected, setSelected] = useState<number | null>(() => selectedPostIndex(initialSnapshot));
  const [loading, setLoading] = useState(initialSnapshot.length === 0);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [shareNotice, setShareNotice] = useState("");
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
  useIsoLayoutEffect(() => {
    const idx = selectedPostIndex(initialSnapshot);
    if (idx !== null) setSelected(idx);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const cacheKey = "articles:"+(limit || "all");
    const cached = readPublicSession<PublishedArticle[]>(cacheKey);
    const hasCache = Array.isArray(cached) && cached.length > 0;
    const hasInitial = hasCache || initialSnapshot.length > 0;
    if (hasCache) { setArticles(cached); setSelected(selectedPostIndex(cached)); }
    setLoading(!hasInitial); setError("");
    async function load() {
      try {
        const all: PublishedArticle[] = [];
        const win = window as Window & { __blogArticlesRequest?: Promise<unknown> };
        const prefetched = win.__blogArticlesRequest ? win.__blogArticlesRequest : null;
        if (prefetched) win.__blogArticlesRequest = undefined;
        const prefetchedData = prefetched ? await prefetched.catch(() => null) : null;
        const prefetchedRows = Array.isArray(prefetchedData)
          ? prefetchedData as PublishedArticle[]
          : prefetchedData && typeof prefetchedData === "object" && Array.isArray((prefetchedData as {items?:unknown}).items)
            ? (prefetchedData as {items:PublishedArticle[]}).items
            : null;
        const rows = prefetchedRows ?? await fetchPublishedArticles(limit, controller.signal);
        for (const item of rows) {
          if (item && typeof item.id === "string" && typeof item.title === "string")
            all.push(item);
        }
        if (!controller.signal.aborted) {
          const fresh = limit?all.slice(0,limit):all;
          // An empty published list means the new database has no posts yet.
          // Keep the static snapshot so existing articles stay visible.
          if (!fresh.length && hasInitial) return;
          writePublicSession(cacheKey,fresh);
          setArticles(fresh);
          setSelected(selectedPostIndex(fresh));
        }
      } catch {
        if (!controller.signal.aborted && !hasInitial) setError("Posts couldn’t load right now. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [retry,limit]);

  useEffect(() => {
    const activeArticle = selected === null ? null : articles[selected];
    if (activeArticle) prefetchArticleMedia(activeArticle.document);
  }, [selected, articles]);

  useEffect(()=>{
    const sync=()=>setSelected(selectedPostIndex(articles));
    window.addEventListener("popstate",sync);
    return ()=>window.removeEventListener("popstate",sync);
  },[articles]);
  function openPost(index:number){
    setSelected(index);
    window.history.pushState(null,"",postUrl(articles[index]));
    document.getElementById("articles")?.scrollIntoView({block:"start"});
  }
  function backToPosts(){
    setSelected(null);
    window.history.pushState(null,"",standalone?"/blog":"/#articles");
  }
  async function sharePost(article:PublishedArticle){
    const url=window.location.origin+postUrl(article);
    try{await navigator.clipboard.writeText(url);setShareNotice("Link copied!");}
    catch{setShareNotice(url);}
  }
  const current = selected === null ? null : articles[selected];
  const move=(direction:number)=>{
    if(selected===null)return;
    openPost(Math.max(0,Math.min(articles.length-1,selected+direction)));
  };
  const displayDate = (value: string | null) => {
    const date = typeof value === "string" ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
      : null;
  };

  return <section ref={sectionRef} id="articles" className="published-articles wrap section-space" aria-labelledby="articles-title" tabIndex={-1}>
    <style>{`
      .published-articles{border-top:1px solid var(--line)}
      .published-articles>:is(h1,h2){font-family:var(--font-display);font-size:clamp(36px,5vw,58px);font-weight:800;letter-spacing:-.025em;line-height:1.15;margin:24px 0 12px}
      .published-articles-intro{color:var(--muted);font-size:16px;line-height:1.5;margin-bottom:18px}
      .published-articles-list{display:grid;gap:0;border-top:1px solid var(--line)}
      .published-articles-list .published-article-title{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;text-align:left;background:transparent;border:0;border-bottom:1px solid var(--line);color:inherit;padding:10px 8px;min-height:58px;cursor:pointer;transition:background-color .22s ease,color .22s ease;transform:none}
      .published-article-title>span:first-child{min-width:0;display:grid;gap:3px}
      .published-article-title strong{font-family:var(--font-display);font-size:clamp(18px,2vw,23px);font-weight:600;line-height:1.22;overflow-wrap:anywhere}
      .published-article-title small{display:block;font-family:var(--font-label);color:var(--muted);font-size:11px;line-height:1.3;margin:0}
      .published-article-title>span:last-child{display:grid;place-items:center;width:32px;height:32px;flex:0 0 32px;border-radius:50%;border:1px solid var(--line);font-size:17px;line-height:1;transition:background-color .22s ease,color .22s ease,transform .22s ease,border-color .22s ease}
      .published-articles-list .published-article-title:is(:focus-visible,:active){background:color-mix(in srgb,var(--ink) 5%,transparent)}
      .published-article-title:is(:focus-visible,:active)>span:last-child{background:var(--lime);color:#202b26;border-color:transparent}
      @media(hover:hover) and (pointer:fine){
        .published-articles-list .published-article-title:hover{background:color-mix(in srgb,var(--ink) 5%,transparent)}
        .published-article-title:hover>span:last-child{background:var(--lime);color:#202b26;border-color:transparent}
      }
      .published-articles-list .published-article-title::after{height:1px}
      .published-all-link{margin-top:16px}
      .published-all-link a{display:inline-flex;align-items:center;gap:9px;min-height:44px;padding:6px 12px;border:1px solid var(--line);border-radius:999px;font-size:13px;font-weight:600;transition:background-color .2s ease,color .2s ease,border-color .2s ease}
      .published-all-link a:is(:hover,:focus-visible,:active){background:var(--lime);color:#202b26;border-color:transparent}
      .published-all-link a span{transition:transform .2s ease}
      .published-all-link a:is(:hover,:focus-visible,:active) span{transform:translateX(3px)}
      @media(max-width:600px){.published-articles-intro{margin-bottom:14px}.published-articles-list .published-article-title{padding:9px 5px;min-height:56px}.published-article-title strong{font-size:19px}.published-article-title>span:last-child{width:30px;height:30px;flex-basis:30px}}
      @media(prefers-reduced-motion:reduce){.published-articles-list .published-article-title,.published-article-title>span:last-child,.published-all-link a,.published-all-link a span{transition:none!important;transform:none!important}}
      .published-reader{min-width:0;max-width:760px}
      @media(prefers-reduced-motion:no-preference){
        .published-reader{animation:post-reader-open .38s cubic-bezier(.16,1,.3,1) both}
        .published-reader .published-article-heading{animation:none}
        .published-articles-list{animation:post-list-return .25s ease-out both}
        @keyframes post-reader-open{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
        @keyframes post-list-return{from{opacity:.55;transform:translateY(5px)}to{opacity:1;transform:none}}
      }
      .published-article{min-width:0;padding:clamp(22px,3.5vw,32px) 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
      .published-article-heading{padding:0 0 clamp(18px,3vw,24px)}
      .published-article-heading :is(h1,h2,h3){font-family:var(--font-display);font-size:clamp(26px,3vw,36px);font-weight:600;line-height:1.25;overflow-wrap:anywhere}
      .published-article-heading time{display:block;font-family:var(--font-label);font-size:12px;color:var(--muted);margin-top:10px}
      .published-article-body{padding:0;background:transparent;color:var(--ink);font:400 17px/1.65 var(--font-blog-body);overflow-wrap:anywhere;white-space:pre-wrap}
      .published-article-body p,.published-article-body div{margin:0 0 12px}
      .published-article-body>:last-child{margin-bottom:0}
      .published-article-body ul{list-style:disc;padding-left:1.5em}
      .published-article-body ol{list-style:decimal;padding-left:1.5em}
      .published-article-body strong,.published-article-body b{font-weight:700}
      .published-article-body em,.published-article-body i{font-style:italic}
      .published-article-body h2{font-size:1.5em;font-weight:600;margin:16px 0 10px}
      .published-article-body h3{font-size:1.25em;font-weight:600;margin:16px 0 10px}
      .published-article-body blockquote{border-left:3px solid #a6be79;padding-left:16px;margin:16px 0}
      .published-articles-status{padding:20px 0;color:var(--muted);line-height:1.55}
      .published-reader-controls{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin:0 0 20px}
      .published-reader-navigation{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-top:20px}
      .published-reader-navigation button:disabled{opacity:.4;cursor:default}
      .published-reader-hint{font-family:var(--font-label);font-size:12px;color:var(--muted)}
      .post-share{border:1px solid var(--line);border-radius:999px;background:transparent;color:inherit;font:600 12px var(--font-label);padding:7px 14px;cursor:pointer}
      .post-share:hover{background:var(--lime);color:#202b26}
      .post-share-row{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:24px 0 0}
      .post-share-status{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
      /* Only the standalone post reader: a continuous, unboxed reading surface. */
      .blog-page-main .published-reader{width:100%;max-width:672px;margin-inline:auto;min-width:0;background:transparent;border:0;border-radius:0;box-shadow:none;padding:clamp(12px,2vw,24px) 0 0}
      .post-back-link{display:inline-flex;align-items:center;gap:6px;background:transparent;border:0;padding:4px 0;color:var(--muted);font-family:var(--font-body);font-size:14px;font-weight:400;cursor:pointer;transition:color .2s ease}
      .post-back-link:hover{color:var(--ink);text-decoration:underline;text-underline-offset:4px}
      .blog-page-main .published-reader .published-article{width:100%;background:transparent;border:0;border-radius:0;box-shadow:none;padding:20px 0 0}
      .blog-page-main .published-reader .published-article-heading{background:transparent;border:0;border-bottom:0;box-shadow:none;padding:0;margin-bottom:28px}
      .blog-page-main .published-reader .published-article-heading :is(h1,h2,h3){font-family:var(--font-display);font-size:clamp(26px,3.8vw,34px);font-weight:600;letter-spacing:-.025em;line-height:1.2;margin:0;color:var(--ink)}
      .post-meta-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:14px;font-family:var(--font-label);font-size:12px;color:var(--muted)}
      .post-meta-row time{margin-top:0;font-size:inherit;color:inherit}
      .post-meta-row a{color:inherit;text-underline-offset:3px}
      .post-meta-row a:hover{color:var(--ink);text-decoration:underline}
      .post-copy-link{display:inline-flex;align-items:center;gap:5px;background:transparent;border:0;padding:0;color:var(--muted);font-family:var(--font-label);font-size:12px;cursor:pointer;transition:color .2s ease}
      .post-copy-link:hover{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
      .post-copy-link svg{width:12px;height:12px;flex:none}
      .blog-page-main .published-reader .published-article-body{background:transparent;border:0;border-radius:0;box-shadow:none;padding:0;font-family:var(--font-body);font-size:16px;font-weight:400;line-height:1.65;color:var(--muted)}
      .blog-page-main .published-reader .published-article-body p,.blog-page-main .published-reader .published-article-body div{margin:0 0 16px}
      .blog-page-main .published-reader .published-article-body strong,.blog-page-main .published-reader .published-article-body b{color:var(--ink);font-weight:600}
      .blog-page-main .published-reader .published-article-body h2,.blog-page-main .published-reader .published-article-body h3{font-family:var(--font-display);color:var(--ink);letter-spacing:-.02em;margin:28px 0 12px}
      .blog-page-main .published-reader .published-article-body blockquote{color:var(--ink);border-left:2px solid var(--line);padding-left:16px;margin:20px 0}
      .blog-page-main .published-reader .published-article-body figure{margin:24px 0}
      .blog-page-main .published-reader .published-article-body img{border-radius:8px;border:1px solid var(--line)}
      .blog-page-main .published-reader .post-share-row{background:transparent;border:0;box-shadow:none;margin:clamp(24px,4vw,40px) 0 0;padding:0}
      .blog-page-main .published-reader-navigation{margin-top:clamp(32px,5vw,48px);padding-top:20px;border-top:1px solid var(--line)}
      @media(max-width:600px){.blog-page-main .published-reader-navigation .published-reader-hint{flex-basis:100%;order:2;text-align:center}.blog-page-main .published-reader-navigation{gap:12px}}

    `}</style>
    {!(standalone && current) && <>
      {standalone && <div className="section-label"><span>BLOG</span><span className="small-line" /></div>}
      {standalone
        ? <h1 id="articles-title" data-edit-key="blog_title" style={layout?styleFor(layout,"blog","title"):undefined}>{textValue(labels,"blog_title","Posts")}</h1>
        : <h2 id="articles-title" data-edit-key="blog_title" style={layout?styleFor(layout,"blog","title"):undefined}>{textValue(labels,"blog_title","Posts")}</h2>}
      <p className="published-articles-intro" data-edit-key="publications_intro">{textValue(labels,"publications_intro","Thoughts, discoveries, and things I’m learning.")}</p>
    </>}
    <div aria-busy={loading}>
      {loading && <p className="published-articles-status" role="status">Loading posts…</p>}
      {error && <div className="published-articles-status" role="status"><p>{error}</p><button type="button" className="button button-dark" onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
      {!loading && !error && articles.length === 0 && <p className="published-articles-status">No published posts yet.</p>}
      {!loading && !error && selected === null && <div className="published-articles-list">
        {articles.map((article, index) => <a key={article.id} href={postUrl(article)} className="published-article-title" onMouseEnter={() => prefetchArticleMedia(article.document)} onFocus={() => prefetchArticleMedia(article.document)} onClick={event=>{if(standalone&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();openPost(index);}}}>
          <span><strong data-edit-key={"article:"+article.id+":title"} style={layout?styleFor(layout,"article:"+article.id,"title"):undefined}>{article.title}</strong>{displayDate(article.published_at) && <small>{displayDate(article.published_at)}</small>}</span>
          <span aria-hidden="true">↗</span>
        </a>)}
      </div>}
      {!standalone&&!loading&&<p className="published-all-link"><a href="/blog">See all blog posts <span aria-hidden="true">→</span></a></p>}
      {!loading && !error && current && <div key={current.id} className="published-reader">
        <div className="published-reader-controls">
          <button type="button" className="post-back-link" onClick={backToPosts}>← All posts</button>
        </div>
        <article className="published-article"
          onTouchStart={event => {const t=event.touches[0];touchStart.current=t?{x:t.clientX,y:t.clientY}:null;}}
          onTouchEnd={event => {
            const first=touchStart.current;
            const t=event.changedTouches[0];
            touchStart.current=null;
            if (!first || !t) return;
            const dx=t.clientX-first.x,dy=t.clientY-first.y;
            if (Math.abs(dx)>65 && Math.abs(dx)>Math.abs(dy)*1.4) move(dx<0?1:-1);
          }}>
          <header className="published-article-heading">
            {standalone
              ? <h1 data-edit-key={"article:"+current.id+":title"} style={layout?styleFor(layout,"article:"+current.id,"title"):undefined}>{current.title}</h1>
              : <h2 data-edit-key={"article:"+current.id+":title"} style={layout?styleFor(layout,"article:"+current.id,"title"):undefined}>{current.title}</h2>}
            <div className="post-meta-row">
              {displayDate(current.published_at) && <time>{displayDate(current.published_at)}</time>}
              <span>{estimateReadMinutes(current.document)} min read</span>
              <span>By <a href="/aboutme">Serazul Hoque</a></span>
              <button type="button" className="post-copy-link" onClick={()=>void sharePost(current)} aria-label={"Copy link to "+current.title}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                {shareNotice || "Copy link"}
              </button>
            </div>
          </header>
          <ArticleDocument content={current.document} layout={layout} articleId={current.id} />
        </article>
        <nav className="published-reader-navigation" aria-label="Article navigation">
          <button type="button" className="post-back-link" disabled={selected === 0} onClick={() => move(-1)}>← Previous</button>
          <span className="published-reader-hint">Post {selected! + 1} of {articles.length}</span>
          <button type="button" className="post-back-link" disabled={selected === articles.length-1} onClick={() => move(1)}>Next →</button>
        </nav>
      </div>}
    </div>
  </section>;
}



function ContactSection({labels,labelsLoaded,layout,pageCopy,standalone=false}:{labels:Record<string,string>;labelsLoaded:boolean;layout:LayoutConfig;pageCopy:ReturnType<typeof useLivePageCopy>;standalone?:boolean}) {
  const Heading = standalone ? "h1" : "h2";
  return <section id="contact" className="contact-section engineering-contact wrap section-space" tabIndex={-1} aria-labelledby="contact-title">
    <div className="contact-interface-head">{standalone ? <span data-edit-key="contact_label">CONTACT</span> : <span />}<span className="contact-online"><i aria-hidden="true"/>ONLINE</span></div>
    <div className="contact-engineering-grid">
      <div className="contact-intro">
        <Heading id="contact-title" data-edit-key="contact_heading" style={styleFor(layout,"contact","title")}>{pageCopy?.contact_heading||"Let's connect."}</Heading>
        <p data-edit-key="contact_paragraph" style={styleFor(layout,"contact","body")}>{pageCopy?.contact_paragraph||"Great things often begin with a conversation. Have something in mind?"}</p>
        <div className="contact-networks">
          <p className="contact-follow-label">SOCIAL NETWORKS</p>
          <ContactSocials labels={labels}/>
        </div>
      </div>
      <ContactOptions />
    </div>
    <div className="contact-interface-foot"><span className="contact-terminal-line"><span aria-hidden="true">‹/›</span><span className="contact-terminal-text">Always learning. Always building.</span></span><span className="contact-cursor" aria-hidden="true">_</span></div>
  </section>;
}

function Home() {
  const layout=useSiteLayout();
  const {items,entriesLoaded,labels,labelsLoaded}=useSiteContent();
  const t=(key:string,fallback:string)=>labelsLoaded?textValue(labels,key,fallback):"";
  const pageCopy=useLivePageCopy();
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>(".hero-photo[data-reveal]"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    elements.forEach(el => { el.classList.add("reveal-ready"); observer.observe(el); });
    const showAll = () => { if (reduced.matches) elements.forEach(el => el.classList.add("is-visible")); };
    reduced.addEventListener("change", showAll);
    return () => { observer.disconnect(); reduced.removeEventListener("change", showAll); elements.forEach(el => el.classList.remove("reveal-ready", "is-visible")); };
  }, []);

  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <VisitAnalytics />
    <main id="main">
      <div className="about-page-main home-about-content">
        <AboutContent items={items} entriesLoaded={entriesLoaded} labels={labels} labelsLoaded={labelsLoaded} layout={layout} copy={pageCopy} home />
      </div>
      <div className="customizable-home-layout">
      <div data-custom-section="explorations" style={{order:sectionOrder(layout,"explorations")}} id="explorations"><ContentStories items={items} section="exploring" layout={layout} /></div>
      <div data-custom-section="home_stories" style={{order:sectionOrder(layout,"home_stories")}}><ContentStories items={items} section="home" layout={layout} /></div>
      {layout.publications_home&&<div data-custom-section="publications" style={{order:sectionOrder(layout,"publications")}}><ContentStories items={items} section="publications" layout={layout} page="home" /></div>}
      <div data-custom-section="contact" style={{order:sectionOrder(layout,"contact")}}><ContactSection labels={labels} labelsLoaded={labelsLoaded} layout={layout} pageCopy={pageCopy} />
      <ContentStories items={items} section="contact" layout={layout} /></div>
      <div data-custom-section="closing" style={{order:sectionOrder(layout,"closing")}}><section className="closing-section wrap"><h2 data-edit-key="closing_heading_one" style={styleFor(layout,"closing","title")}>{textValue(labels,"closing_heading_one","A journey of a thousand miles")}<br /><em data-edit-key="closing_heading_two">{textValue(labels,"closing_heading_two","begins with a single step.")}</em></h2><p data-edit-key="closing_paragraph_one" style={styleFor(layout,"closing","body")}>{textValue(labels,"closing_paragraph_one","")&&<>{textValue(labels,"closing_paragraph_one","")}<br /></>}<span data-edit-key="closing_paragraph_two">{textValue(labels,"closing_paragraph_two","this is just the starting point.")}</span></p></section></div>
      </div>
    </main>
    <SiteFooter home />
  </>;
}


// Bespoke slanted copperplate-style monoline paths inspired by the user's video.
// Each path follows the pen's trajectory; timing is sequenced in HandwrittenSignature.
// Handwriting vectors are genuine single-line pen trajectories, adapted from
// Mistral SingleLine (isdaT-type), SIL Open Font License 1.1:
// https://github.com/isdat-type/Mistral-SingleLine
// No text/font is rendered; every visible ink mark is an SVG centerline.
const signaturePenStrokes: Array<{d:string;x:number;delay:number;duration:number}> = [{"d":"M195 492C241 521 307 574 307 599C307 605 303 608 295 608C289 608 283 607 274 604C175 572 73 481 73 402C73 349 109 310 151 270C203 221 254 183 254 140C254 70 115 -18 83 -30C76 -33 63 -37 52 -37C42 -37 35 -33 35 -24C35 3 137 48 309 111","x":22,"delay":0,"duration":0.3838},{"d":"M0 111L31 142C148 199 203 272 203 307C203 321 194 330 180 330C131 330 28 220 28 109C28 55 54 11 108 11C150 11 207 37 270 100L281 111","x":60.93,"delay":0.3838,"duration":0.2175},{"d":"M0 111L29 140C50 161 108 227 151 295","x":96.34,"delay":0.6013,"duration":0.0593},{"d":"M151 295L107 294","x":96.34,"delay":0.6606,"duration":0.0501},{"d":"M107 294C189 255 208 225 208 192C208 140 167 27 167 -2C167 -9 170 -12 176 -12C200 -12 263 36 326 99L338 111","x":96.34,"delay":0.7107,"duration":0.1763},{"d":"M0 111L17 128C97 208 191 283 297 352","x":138.93,"delay":0.8869,"duration":0.0593},{"d":"M297 352L299 350","x":138.93,"delay":0.9462,"duration":0.0501},{"d":"M299 350C190 269 41 124 41 55C41 40 48 31 62 31C95 31 166 81 297 222","x":138.93,"delay":0.9963,"duration":0.112},{"d":"M297 222C288 194 282 161 282 138C282 95 303 69 335 69C355 69 379 79 405 105L411 111","x":138.93,"delay":1.1083,"duration":0.1367},{"d":"M0 111L13 124C48 159 92 220 133 284L138 284C193 255 214 217 214 185C214 123 134 74 134 25C134 -28 225 -84 225 -149C225 -224 99 -315 51 -315C33 -315 24 -302 24 -283C24 -189 244 25 265 46L330 111","x":190.71,"delay":1.2451,"duration":0.3179},{"d":"M0 111L21 132C63 174 110 234 152 299","x":232.29,"delay":1.563,"duration":0.0593},{"d":"M152 299C110 208 92 134 92 81C92 32 106 6 131 6C184 6 268 124 321 215","x":232.29,"delay":1.6223,"duration":0.1137},{"d":"M321 215C315 187 313 164 313 148C313 98 332 64 365 64C386 64 414 78 438 102L447 111","x":232.29,"delay":1.736,"duration":0.1367},{"d":"M0 111L12 123C194 305 273 504 273 587C273 606 269 620 258 620C203 620 94 277 94 127C94 81 104 28 151 28C184 28 226 54 266 94L283 111","x":288.62,"delay":1.8727,"duration":0.2175},{"d":"M157 582C126 435 106 169 106 51C106 18 112 -2 122 -2C130 -2 142 8 158 32","x":357.03,"delay":2.0902,"duration":0.1186},{"d":"M65 223C150 253 271 276 443 285","x":357.03,"delay":2.2088,"duration":0.0511},{"d":"M472 582C481 568 485 549 485 527C485 438 415 129 356 -82","x":357.03,"delay":2.2599,"duration":0.0923},{"d":"M162 186C183 236 223 270 262 270C297 270 313 243 312 204C310 106 204 0 131 0C98 0 75 22 75 68C75 130 118 211 185 285C103 215 57 168 19 130L0 111","x":425.07,"delay":2.3521,"duration":0.2372},{"d":"M285 24C316 45 344 68 376 100L387 111","x":425.07,"delay":2.5893,"duration":0.061},{"d":"M0 111L16 127C76 187 161 261 280 309","x":473.84,"delay":2.6503,"duration":0.0593},{"d":"M280 309L281 307","x":473.84,"delay":2.7096,"duration":0.0501},{"d":"M281 307C135 235 18 114 18 38C18 13 31 2 51 2C107 2 203 88 281 185","x":473.84,"delay":2.7597,"duration":0.1087},{"d":"M281 185L283 184","x":473.84,"delay":2.8684,"duration":0.0501},{"d":"M283 184C267 16 233 -140 180 -314","x":473.84,"delay":2.9185,"duration":0.0544},{"d":"M0 111L21 132C63 174 110 234 152 299","x":513.9,"delay":2.9728,"duration":0.0593},{"d":"M152 299C110 208 92 134 92 81C92 32 106 6 131 6C184 6 268 124 321 215","x":513.9,"delay":3.0321,"duration":0.1137},{"d":"M321 215C315 187 313 164 313 148C313 98 332 64 365 64C386 64 414 78 438 102L447 111","x":513.9,"delay":3.1458,"duration":0.1367},{"d":"M0 111L31 142C148 199 203 272 203 307C203 321 194 330 180 330C131 330 28 220 28 109C28 55 54 11 108 11C150 11 207 37 270 100L281 111","x":570.23,"delay":3.2825,"duration":0.2175}];

function HandwrittenSignature(){
  const [replay,setReplay]=useState(0);
  const reducedMotion=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // The pen writes for 3.5 seconds, holds the completed signature, then repeats.
  // Respect the user's reduced-motion setting, and clean up when this page unmounts.
  useEffect(()=>{
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const interval=window.setInterval(()=>setReplay(value=>value+1),5000);
    return ()=>window.clearInterval(interval);
  },[]);
  return <button type="button" className="handdraw-signature"
    aria-label="Replay the handwritten Serazul Hoque signature" title="Replay handwriting"
    onClick={()=>setReplay(n=>n+1)}>
    <svg key={replay} className="handdraw-svg" viewBox="0 0 660 165"
      role="img" aria-label="Serazul Hoque written with a pen"
      xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="signature-green-glow" x="-300%" y="-300%" width="700%" height="700%">
          <feGaussianBlur stdDeviation="13" result="diffuse"/>
          <feGaussianBlur stdDeviation="5" result="core"/>
          <feMerge><feMergeNode in="diffuse"/><feMergeNode in="core"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <g transform="translate(0 115) rotate(-4 300 0)">
        {signaturePenStrokes.map((stroke,i)=><g key={i}
          transform={`translate(${stroke.x} 0) scale(0.126 -0.126)`}>
          <path d={stroke.d} className="handdraw-stroke" pathLength="100"
            style={{animationDelay:`${stroke.delay}s`,animationDuration:`${stroke.duration}s`}}/>
          {!reducedMotion&&<circle r="21" cx="0" cy="0" fill="#00FF41"
            filter="url(#signature-green-glow)" opacity="0">
            <animateMotion path={stroke.d} begin={`${stroke.delay}s`}
              dur={`${stroke.duration}s`} calcMode="paced" fill="freeze"/>
            <animate attributeName="opacity" begin={`${stroke.delay}s`}
              dur={`${stroke.duration}s`} values="0;1;1;0"
              keyTimes="0;0.08;0.92;1" fill="freeze"/>
          </circle>}
        </g>)}
      </g>
    </svg>
  </button>;
}


const journeyMilestones = [
  {
    number:"01", phase:"THE SPARK", title:"Curiosity became a direction",
    short:"Finding the question worth pursuing",
    detail:"I began with a simple interest in what technology could make possible. Over time, that curiosity became a bigger question: how can the things I build be genuinely useful to people?",
    symbol:"𝒮"
  },
  {
    number:"02", phase:"THE CHOICE", title:"Choosing software engineering",
    short:"Turning curiosity into a craft",
    detail:"I chose software engineering as the place to turn ideas into working tools. My focus is not just learning how to code, but understanding how to solve problems thoughtfully.",
    symbol:"{ }"
  },
  {
    number:"03", phase:"RIGHT NOW", title:"Building the foundations",
    short:"Learning the logic behind the code",
    detail:"I'm strengthening my foundations through C, pseudocode, flowcharts, and programming logic. Each small step is part of a much bigger direction.",
    symbol:"</>"
  },
  {
    number:"04", phase:"LOOKING AHEAD", title:"Making more voices understood",
    short:"Exploring useful, accessible AI",
    detail:"One idea I want to explore is conversational AI that can communicate in Rohingya. It brings together my interest in technology, language, and helping people feel understood. This is an ambition, not a completed project.",
    symbol:"↗"
  }
];

function JourneyTimeline({entries,entriesLoaded,labels,kind,layout}:{entries:SiteEntry[],entriesLoaded:boolean,labels:Record<string,string>,kind:"timeline"|"experience",layout?:LayoutConfig}) {
  const [selected,setSelected]=useState<number|null>(null);
  const experience=kind==="experience";
  const timeline=entriesLoaded?entries.filter(item=>item.section==="about"&&item.kind===kind).map((item,index)=>({
    id:item.id,number:String(index+1).padStart(2,"0"),phase:item.date_label||"MILESTONE",title:item.title,
    short:item.subtitle,detail:item.body,symbol:index===0?"𝒮":index===1?"{ }":index===2?"</>":"↗"
  })):experience?[]:journeyMilestones.map(item=>({...item,id:null}));
  if(!entriesLoaded)return null;
  if(experience && timeline.length===0)return null;
  const id=experience?"experience":"education";
  return <section className={"journey-section journey-inline wrap section-space"+(experience?" experience-section":"")} id={id} aria-labelledby={id+"-title"}>
    {experience&&<div className="section-label"><span>EXPERIENCE</span><span className="small-line" /></div>}
    <div className="journey-intro">
      <div><p className="journey-eyebrow">{experience?"WHAT I'VE WORKED ON":textValue(labels,"journey_eyebrow","A JOURNEY STILL UNFOLDING")}</p>
        <h2 id={id+"-title"}>{experience?"Experience":"Education"}</h2></div>
      {!experience&&<p>{textValue(labels,"journey_intro","No perfect straight line. Just curiosity, choices, lessons, and a direction worth following.")}</p>}
    </div>
    {timeline.length>0?<div className="journey-layout"><div className="journey-steps" aria-label={experience?"Experience milestones":"Education milestones"}>
      {timeline.map((step,index)=><div className="journey-entry" key={step.number}>
        <button type="button" className={"journey-step"+(selected===index?" is-active":"")}
          onClick={()=>setSelected(selected===index?null:index)} aria-expanded={selected===index}
          aria-controls={id+"-detail-"+index}>
          <span className="journey-step-copy"><small>{step.phase}</small><strong data-edit-key={step.id?"content:"+step.id+":title":undefined} style={step.id&&layout?styleFor(layout,"content:"+step.id,"title"):undefined}>{step.title}</strong></span>
          <span className="journey-step-arrow" aria-hidden="true">{selected===index?"↘":"→"}</span>
        </button>
        {selected===index&&<article className="journey-detail" id={id+"-detail-"+index}>
          <div className="journey-detail-top"><span>{experience?"EXPERIENCE":"EDUCATION"}</span><span className="journey-detail-symbol" aria-hidden="true">{step.symbol}</span></div>
          <div className="journey-detail-body">
            <p className="journey-detail-phase">{step.phase}</p><h3 data-edit-key={step.id?"content:"+step.id+":title":undefined} style={step.id&&layout?styleFor(layout,"content:"+step.id,"title"):undefined}>{step.title}</h3>
            {step.short&&<p className="journey-detail-short">{step.short}</p>}
            {step.detail&&<p className="journey-detail-description" data-edit-key={step.id?"content:"+step.id+":body":undefined} style={step.id&&layout?styleFor(layout,"content:"+step.id,"body"):undefined}>{step.detail}</p>}
          </div>
        </article>}
      </div>)}
    </div></div>:experience?null:<p className="journey-empty">Education entries will appear here once added.</p>}
  </section>;
}

function AboutContent({items,entriesLoaded,labels,labelsLoaded,layout,copy,home=false}:{
  items:SiteEntry[];
  entriesLoaded:boolean;
  labels:Record<string,string>;
  labelsLoaded:boolean;
  layout:LayoutConfig;
  copy:ReturnType<typeof useLivePageCopy>;
  home?:boolean;
}) {
  const t=(key:string,fallback:string)=>labelsLoaded?textValue(labels,key,fallback):"";
  const Heading="h1";
  return <>
      {home ? <><HomeIntro layout={layout} /><div className="home-about-portrait wrap"><HeroPhoto /></div></> : (
      <section className="about-section ai-about wrap section-space" id="about" tabIndex={-1}>
        <div className="about-main">
          <Heading style={styleFor(layout,"about","title")}><span data-edit-key="about_line_one">{copy?.about_line_one}</span><br /><em data-edit-key="about_line_two">{copy?.about_line_two}</em></Heading>
          <AboutTerminal />
          <div className="about-columns">
            {aboutIntroductionParagraphs(copy).map((paragraph, index) => (
              <p key={index} data-edit-key="about_introduction" style={styleFor(layout,"about","body")}>{paragraph}</p>
            ))}
          </div>
          <AboutTechnologyLabels />
          <div className="about-signature"><div className="about-signature-stack"><HandwrittenSignature /></div><span>STUDENT · CURIOUS BY DEFAULT</span></div>
        </div>
      </section>
      )}
      <ContentStories items={items} section="about" layout={layout} />
      {!home&&<JourneyTimeline entries={items} entriesLoaded={entriesLoaded} labels={labels} kind="timeline" layout={layout} />}
      {home&&layout.home_blog&&<div data-custom-section="blog"><PublishedArticles labels={labels} limit={layout.home_blog_limit} layout={layout} /></div>}
      {!home&&<JourneyTimeline entries={items} entriesLoaded={entriesLoaded} labels={labels} kind="experience" layout={layout} />}
  </>;
}

export function AboutPage() {
  const {items,entriesLoaded,labels,labelsLoaded}=useSiteContent();
  const layout=useSiteLayout();
  const t=(key:string,fallback:string)=>labelsLoaded?textValue(labels,key,fallback):"";
  const copy=useLivePageCopy();
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <VisitAnalytics />
    <main id="main" className="about-page-main">
      <AboutContent items={items} entriesLoaded={entriesLoaded} labels={labels} labelsLoaded={labelsLoaded} layout={layout} copy={copy} />
      <div className="journey-return wrap"><a className="subtle-link" href="/">← Back to homepage</a></div>
    </main>
    <SiteFooter />
  </>;
}

export function BlogPage() {
  const {labels,items}=useSiteContent();
  const layout=useSiteLayout();
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <main id="main" className="blog-page-main" tabIndex={-1}>
      {layout.blog_page?<><PublishedArticles labels={labels} standalone layout={layout} />{layout.publications_page&&<ContentStories items={items} section="publications" layout={layout} page="blog" />}</>:<section className="wrap section-space"><h1>Blog</h1><p>Blog posts are currently hidden on this page.</p></section>}
    </main>
    <SiteFooter />
  </>;
}


export function ContactPage() {
  const {labels,labelsLoaded}=useSiteContent();
  const layout=useSiteLayout();
  const pageCopy=useLivePageCopy();
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <main id="main" className="contact-page-main" tabIndex={-1}>
      <ContactSection labels={labels} labelsLoaded={labelsLoaded} layout={layout} pageCopy={pageCopy} standalone />
      <div className="journey-return wrap"><a className="subtle-link" href="/">← Back to homepage</a></div>
    </main>
    <SiteFooter />
  </>;
}

export default function App() {
  const [path, setPath] = useState(() => currentPathname());
  useEffect(() => {
    // Blog post links update history in place. Back/Forward must also
    // update the displayed page, not just the browser address bar.
    const sync = () => setPath(window.location.pathname);
    window.addEventListener("popstate", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  return <LiveSiteProvider>
    <SiteMotion />
    <SiteDesign />
    {/^\/blog(?:\/.*)?$/.test(path)
      ? <BlogPage /> : ["/gallery", "/gallery/"].includes(path)
      ? <Gallery /> : ["/aboutme", "/aboutme/"].includes(path)
      ? <AboutPage /> : ["/get-in-touch", "/get-in-touch/"].includes(path)
      ? <ContactPage /> : <Home />}
  </LiveSiteProvider>;
}


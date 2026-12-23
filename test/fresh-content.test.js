import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = async (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

test("public HTML entries prefetch fresh content without blocking initial rendering", async () => {
  for (const path of ["index.html", "about.html", "gallery.html"]) {
    const html = await source(path);
    assert.ok(html.includes("https://manage.serazulh.com/api/public/"), path);
    assert.ok(html.includes("window.__portfolioFreshRequest=Promise.all("), path);
    assert.doesNotMatch(html, /supabase\.co|serazul-backend\.vercel\.app|sb_publishable_/, path);
    assert.match(html, /cache:"default"/, path);
    assert.match(html, /setTimeout\(function\(\)\{ctrl\.abort\(\);\},7000\)/, path);
    assert.match(html, /signal:ctrl\?ctrl\.signal:undefined/, path);
    assert.match(html, /clearTimeout\(timer\)/, path);
    assert.doesNotMatch(html, /html\[data-site-fresh="loading"\] #root/, path);
    assert.doesNotMatch(html, /Loading the latest website content/i, path);
    assert.ok(html.indexOf("window.__portfolioFreshRequest=Promise.all(") < html.indexOf('<div id="root">'), path);
  }
});

test("mobile browser theme color follows the active website theme", async () => {
  for (const path of ["index.html", "about.html", "gallery.html"]) {
    const html = await source(path);
    assert.match(html, /name="viewport"[^>]*viewport-fit=cover/, path);
    assert.match(html, /name="theme-color" content="#f7f6ef"/, path);
    assert.match(html, /dataset\.theme==="dark"\?"#151e1a":"#f7f6ef"/, path);
  }
  const header = await source("src/site-header.tsx");
  assert.equal((header.match(/setAttribute\("content", next === "dark" \? "#151e1a" : "#f7f6ef"\)/g) || []).length, 2);
});

test("published content and design come from one uncached database refresh", async () => {
  const provider = await source("src/live-site.tsx");
  for (const key of ["pageCopy", "items", "labels", "design"])
    assert.ok(provider.includes(key), key);
  assert.match(provider, /fetchLiveSitePayload|mergeLiveSitePayload/);
  assert.match(await source("src/public-content.ts"), /\/api\/public|PUBLIC_API/);
  assert.match(await source("src/public-api.ts"), /https:\/\/manage\.serazulh\.com/);
  assert.match(provider, /__portfolioFreshRequest/);
  assert.doesNotMatch(provider, /await Promise\.all\(/);
  assert.doesNotMatch(provider, /site-content-loading/);
  assert.match(provider, /data-site-fresh|dataset\.siteFresh/);
  assert.match(provider, /dataset\.siteFresh = "ready"/);
  assert.match(provider, /readCache\(LIVE_SITE_CACHE_KEY\)/);
  assert.match(provider, /writeCache\(LIVE_SITE_CACHE_KEY,/);
  assert.match(provider, /if \(active && !controller\.signal\.aborted\)/);
  assert.match(provider, /catch\s*\{\s*\/\* Keep prerendered or cached content visible when refresh fails\. \*\/\s*\}/);
  assert.match(provider, /visibilitychange/);
  assert.match(await source("src/public-api.ts"), /cache: "default"/);
  assert.match(await source("src/site-design.tsx"), /useLayoutEffect/);
  assert.doesNotMatch(await source("src/site-layout.ts"), /refreshAfterFirstPaint/);
  assert.doesNotMatch(await source("src/site-content.tsx"), /refreshAfterFirstPaint/);
});

test("desktop About Me introduction is one readable column", async () => {
  const css = await source("src/globals.css");
  assert.ok(css.includes(".about-columns{column-count:1;max-width:760px"));
  assert.ok(!css.includes(".about-columns{column-count:2"));
});

test("blog posts flow directly on the page without a card box or separate background", async () => {
  const app = await source("src/App.tsx");
  const theme = await source("src/theme.css");
  assert.ok(app.includes(".published-reader{min-width:0;max-width:760px}"));
  assert.ok(app.includes(".published-article-body{padding:0;background:transparent;color:var(--ink);font:400 17px/1.65 var(--font-blog-body)"));
  assert.ok(!app.includes("border-radius:14px"));
  assert.ok(!app.includes("background:#fffdf6"));
  assert.ok(!theme.includes("background:var(--surface,#1b271f)"));
  assert.ok(!theme.includes("background:var(--raised,#28382c)"));
});

test("snapshot education stays available before a live refresh finishes", async () => {
  const content = await source("src/site-content.tsx");
  assert.match(content, /entriesLoaded: fresh \|\| items\.length > 0/);
  assert.match(content, /labelsLoaded: fresh \|\| Object\.keys\(labels\)\.length > 0/);
});

test("homepage numbered section kickers are removed without dropping the sections", async () => {
  const app = await source("src/App.tsx");
  assert.doesNotMatch(app, /01 \/ NOTES ALONG THE WAY/);
  assert.doesNotMatch(app, /02 \/ GET IN TOUCH/);
  assert.doesNotMatch(app, /03 \//);
  assert.match(app, /id="articles-title"/);
  assert.match(app, /blog_title/);
  assert.match(app, /One Year Ago Today|published-articles/);
  assert.match(app, /open-contact/);
  assert.match(await source("src/contact-card.tsx"), /id="contact-title"/);
  assert.match(app, /standalone \? "BLOG"|standalone && <div className="section-label"><span>BLOG<\/span>/);
});

test("contact section is an open animated layout without restored homepage extras", async () => {
  const app = await source("src/App.tsx");
  const card = await source("src/contact-card.tsx");
  const socials = await source("src/contact-socials.tsx");
  const css = await source("src/contact-card.css");
  assert.match(app, /Let’s Connect\.|Let's Connect\./);
  assert.match(app, /Have a question, idea, or something you’d like to discuss with me/);
  assert.match(app, /open-contact/);
  assert.doesNotMatch(app, /framed-contact/);
  assert.match(card, /Say hi/);
  assert.match(card, /Project idea/);
  assert.match(card, /Collaboration/);
  assert.match(card, /Just chatting/);
  assert.match(card, /Say hello/);
  assert.match(card, /Copy email/);
  assert.match(card, /aria-pressed/);
  assert.match(card, /aria-live="polite"/);
  assert.match(card, /Europe\/Istanbul/);
  assert.match(card, /30_000/);
  assert.match(card, /IntersectionObserver/);
  assert.match(card, /contact-aura/);
  assert.match(card, /contact-motion-ready/);
  assert.doesNotMatch(card, /contact-frame|contact-card"|contact-spot|contact-grain/);
  assert.match(socials, /@serazulhoque/);
  assert.match(socials, /@iamserazulhoque/);
  assert.match(socials, /@Serazul_Hoque/);
  assert.match(css, /max-width:720px|min\(720px/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /cubic-bezier\(\.22,1,\.36,1\)/);
  assert.match(css, /contact-aura-breathe/);
  assert.doesNotMatch(css, /\.contact-frame|\.contact-card\{|box-shadow:0 1px 0 rgba\(255,255,255/);
  assert.doesNotMatch(app, /Share this portfolio/);
  assert.doesNotMatch(app, /Ideas\. Technology\. Possibilities\./);
  assert.doesNotMatch(app, /Always learning\. Always building\./);
  assert.doesNotMatch(app, /SOCIAL NETWORKS/);
  assert.doesNotMatch(card, /Send a message/);
});

test("home blog follows education and precedes experience without duplication", async () => {
  const app = await source("src/App.tsx");
  const about = app.slice(app.indexOf("function AboutContent("), app.indexOf("export function AboutPage("));
  const education = about.indexOf('kind="timeline"');
  const blog = about.indexOf('home&&layout.home_blog');
  const experience = about.indexOf('kind="experience"');
  assert.ok(education >= 0 && education < blog && blog < experience);
  assert.equal((app.match(/data-custom-section="blog"/g) || []).length, 1);
});

test("motion is progressively enhanced and native navigation remains available", async () => {
  const motion = await source("src/site-motion.tsx");
  const css = await source("src/site-motion.css");
  assert.match(motion, /IntersectionObserver/);
  assert.match(motion, /connection\?\.saveData/);
  assert.match(motion, /speculationrules/);
  assert.match(css, /@view-transition\s*\{\s*navigation: auto/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /published-article-title::after/);
});

test("homepage portrait is restored after the introduction and cached for repeat visits", async () => {
  const app = await source("src/App.tsx");
  const html = await source("index.html");
  const header = await source("src/site-header.tsx");
  assert.match(app, /home \? <><HomeIntro layout=\{layout\} \/><div className="home-about-portrait wrap"><HeroPhoto \/><\/div><\/>/);
  assert.match(app, /PUBLIC_API \+ "\/homepage-photo"/);
  assert.match(app, /serazul-homepage-photo-v1/);
  assert.match(app, /loading="eager"/);
  assert.match(app, /fetchPriority="high"/);
  assert.match(app, /width=\{1200\} height=\{1600\}/);
  assert.match(html, /ukpw3pwadmhlqf8i\.public\.blob\.vercel-storage\.com/);
  assert.match(html, /window\.__homepagePhotoRequest=fetch\("https:\/\/manage\.serazulh\.com\/api\/public\/homepage-photo"/);
  assert.match(html, /rel="preload"|link\.rel="preload"/);
  assert.match(html, /window\.__blogArticlesRequest=fetch\("https:\/\/manage\.serazulh\.com\/api\/public\/articles\?page=1&limit=50"/);
  assert.doesNotMatch(header, /galleryHasPublishedItems/);
  assert.doesNotMatch(header, /\/api\/public\/gallery/);
});

test("public content uses short-lived session caches and gallery loads in bounded batches", async () => {
  const blog=await source("src/App.tsx");
  const gallery=await source("src/gallery.tsx");
  const cache=await source("src/public-performance.ts");
  assert.match(blog,/readPublicSession<PublishedArticle\[\]>/);
  assert.match(blog,/writePublicSession\(cacheKey,fresh\)/);
  assert.match(gallery,/offset\+=6/);
  assert.match(gallery,/resolved\.get\(item\.media_id\)/);
  assert.match(cache,/sessionStorage/);
  assert.match(cache,/60_000/);
});

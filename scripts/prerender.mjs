import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { render, renderAskMe, renderBlog, renderAbout, renderGallery, renderContact } from "../.prerender/entry-server.js";
const file = new URL("../dist/index.html", import.meta.url);
const html = await readFile(file, "utf8");
const placeholder = '<div id="root"></div>';
const escapeAttr=text=>String(text).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
function upsertTag(html, pattern, tag) {
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", tag+"</head>");
}
function applySeo(source, {title, description, canonical, type="website", keepJsonLd=false}) {
  let page=source
    .replace(/<title>[^<]*<\/title>/, "<title>"+escapeAttr(title)+"</title>");
  page=upsertTag(page, /<meta name="description" content="[^"]*"\s*\/>/, '<meta name="description" content="'+escapeAttr(description)+'" />');
  page=upsertTag(page, /<link rel="canonical" href="[^"]*"\s*\/>/, '<link rel="canonical" href="'+canonical+'" />');
  page=upsertTag(page, /<meta property="og:title" content="[^"]*"\s*\/>/, '<meta property="og:title" content="'+escapeAttr(title)+'" />');
  page=upsertTag(page, /<meta property="og:description" content="[^"]*"\s*\/>/, '<meta property="og:description" content="'+escapeAttr(description)+'" />');
  page=upsertTag(page, /<meta property="og:type" content="[^"]*"\s*\/>/, '<meta property="og:type" content="'+type+'" />');
  page=upsertTag(page, /<meta property="og:url" content="[^"]*"\s*\/>/, '<meta property="og:url" content="'+canonical+'" />');
  page=upsertTag(page, /<meta property="og:site_name" content="[^"]*"\s*\/>/, '<meta property="og:site_name" content="Serazul Hoque" />');
  page=upsertTag(page, /<meta name="twitter:title" content="[^"]*"\s*\/>/, '<meta name="twitter:title" content="'+escapeAttr(title)+'" />');
  page=upsertTag(page, /<meta name="twitter:description" content="[^"]*"\s*\/>/, '<meta name="twitter:description" content="'+escapeAttr(description)+'" />');
  if(!keepJsonLd) page=page.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/, "");
  return page;
}
if (!html.includes(placeholder)) throw new Error("Missing prerender root.");
const renderedHome=render();
const snapshot=JSON.parse(await readFile(new URL("../src/site-snapshot.json",import.meta.url),"utf8"));
// Validate each route against its own published content, before hydration.
const escapeHtml=text=>text.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"}[char]));
const paragraphs=(...texts)=>texts.filter(text=>typeof text==="string").flatMap(text=>
  text.split(/\n[ \t]*\n+/).map(paragraph=>paragraph.trim()).filter(Boolean)
);
const aboutParagraphs=paragraphs(snapshot?.pageCopy?.about_paragraph_one,snapshot?.pageCopy?.about_paragraph_two);
if(!renderedHome.includes('class="home-intro') ||
   !renderedHome.includes('serazul hoque,') ||
   !renderedHome.includes('data-edit-key="hero_intro"'))
  throw new Error("Homepage introduction was not included in initial HTML");
if(renderedHome.includes('data-edit-key="about_introduction"'))
  throw new Error("About Me introduction must not appear on the homepage");
// Embed published custom text sizes/colors in the initial HTML. Otherwise
// field styles arrive only after a later API call and headings visibly jump.
const rules=Object.entries(snapshot.layout?.styles||{})
  .filter(([key])=>/^field:[a-z_]{2,80}$/.test(key))
  .map(([key,setting])=>{
    if(!setting||typeof setting!=="object")return "";
    const color=setting.titleColor||setting.bodyColor;
    const size=setting.titleSize||setting.bodySize;
    const declarations=[
      typeof color==="string"&&/^#[0-9a-f]{6}$/i.test(color)?"color:"+color+"!important":"",
      Number.isInteger(size)&&size>=10&&size<=96?"font-size:"+size+"px!important":""
    ].filter(Boolean).join(";");
    if(!declarations)return "";
    const selector='html [data-edit-key="'+key.slice(6)+'"]';
    // A saved light-theme color must not make text unreadable in dark mode.
    const darkRule=color?'html[data-theme="dark"] [data-edit-key="'+key.slice(6)+'"]{color:var(--ink)!important}':"";
    return selector+'{'+declarations+'}'+darkRule;
  }).filter(Boolean).join("\n");
const preparedHtml=rules?html.replace("</head>",'<style id="site-custom-field-styles">'+rules+"</style></head>"):html;
const output = applySeo(preparedHtml.replace(placeholder, () => '<div id="root">' + renderedHome + '</div>'), {
  title: "Serazul Hoque | Software Engineering Student & AI Enthusiast",
  description: "Explore the portfolio of Serazul Hoque, a Software Engineering student at Istanbul Sabahattin Zaim University, interested in AI, technology, and software development.",
  canonical: "https://serazulh.com/",
  keepJsonLd: true
});
await writeFile(file, output);
for (const [name, renderPage] of [["about.html",renderAbout],["gallery.html",renderGallery]]) {
  const path=new URL("../dist/"+name,import.meta.url);
  const original=await readFile(path,"utf8");
  if(!original.includes(placeholder))throw new Error("Missing prerender root in "+name);
  const withStyles=rules?original.replace("</head>",'<style id="site-custom-field-styles">'+rules+"</style></head>"):original;
  const rendered=renderPage();
  if(name==="about.html"){
    const headings=[snapshot.pageCopy.about_line_one,snapshot.pageCopy.about_line_two];
    if(headings.some(text=>typeof text!=="string"||!text.trim()||!rendered.includes(escapeHtml(text))) ||
       !aboutParagraphs.length ||
       aboutParagraphs.some(paragraph=>!rendered.includes(escapeHtml(paragraph))) ||
       !rendered.includes('data-edit-key="about_introduction"'))
      throw new Error("About Me headings or introduction were not included in initial HTML");
    if(rendered.includes('class="personal-constellation')||rendered.includes('class="about-columns home-introduction"'))
      throw new Error("Homepage-only content must not appear on About Me");
  }
  await writeFile(path,withStyles.replace(placeholder,()=>'<div id="root">'+rendered+'</div>'));
}
await mkdir(new URL("../dist/askme/", import.meta.url), {recursive:true});
const chatHtml = applySeo(html.replace(placeholder, () => '<div id="root">' + renderAskMe() + '</div>'), {
  title: "Ask Me — Serazul Hoque",
  description: "This page is no longer available.",
  canonical: "https://serazulh.com/askme/"
}).replace("</head>", '<meta name="robots" content="noindex,nofollow" /></head>');
await writeFile(new URL("../dist/askme/index.html", import.meta.url), chatHtml);

// An unknown route (including an unpublished /blog/post-title) must render
// from the actual browser URL. Reusing homepage SSR markup causes React
// hydration mismatches on Blog routes and can leave stale homepage elements.
const fallbackHtml=applySeo(html, {
  title: "Page not found — Serazul Hoque",
  description: "This page could not be found on Serazul Hoque’s website.",
  canonical: "https://serazulh.com/"
}).replace("</head>", '<meta name="robots" content="noindex,nofollow" /></head>');
if(!fallbackHtml.includes(placeholder))throw new Error("404 page is missing its empty root");
await writeFile(new URL("../dist/404.html", import.meta.url), fallbackHtml);
await mkdir(new URL("../dist/blog", import.meta.url), {recursive:true});
const blogHtml=applySeo(preparedHtml.replace(placeholder,()=>'<div id="root">'+renderBlog()+'</div>'), {
  title: "Blog — Serazul Hoque",
  description: "Read Serazul Hoque’s blog posts, writing, and reflections.",
  canonical: "https://serazulh.com/blog/"
});
await writeFile(new URL("../dist/blog/index.html", import.meta.url),blogHtml);

for (const [slug, sourceFile] of [
  ["aboutme", "about.html"],
  ["gallery", "gallery.html"]
]) {
  // Reuse intermediate Vite HTML with its asset tags for the clean URL.
  const source=await readFile(new URL("../dist/"+sourceFile,import.meta.url),"utf8");
  const folder=new URL("../dist/"+slug+"/",import.meta.url);
  await mkdir(folder,{recursive:true});
  await writeFile(new URL("index.html",folder),source);
}
const contactFolder=new URL("../dist/get-in-touch/",import.meta.url);
await mkdir(contactFolder,{recursive:true});
const contactHtml=applySeo(preparedHtml
  .replace(placeholder,()=>'<div id="root">'+renderContact()+'</div>'), {
  title: "Get in Touch — Serazul Hoque",
  description: "Contact Serazul Hoque with a question, idea, or collaboration.",
  canonical: "https://serazulh.com/get-in-touch/"
});
await writeFile(new URL("index.html",contactFolder),contactHtml);

// Keep the HTML entry templates in source for Vite, but never publish the old URLs.
await Promise.all(["about.html","gallery.html"].map(name =>
  rm(new URL("../dist/"+name, import.meta.url), { force: true })
));
console.log("Static HTML generated. Ready to deploy dist/.");

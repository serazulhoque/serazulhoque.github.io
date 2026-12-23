import {readFile,writeFile,mkdir,rm} from "node:fs/promises";
import {join} from "node:path";
import {fetchPublishedArticles, postSlug} from "./manage-public.mjs";

import {renderBlog} from "../.prerender/entry-server.js";

const base=join(process.cwd(),"dist");
const template=await readFile(join(base,"blog","index.html"),"utf8");
const placeholder='<div id="root"></div>';
const escape=(text)=>String(text).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

function applyPostSeo(html, {title, description, url}) {
  return html
    .replace(/<title>[^<]*<\/title>/,'<title>'+title+'</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/>/,'<meta name="description" content="'+description+'" />')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/,'<link rel="canonical" href="'+url+'" />')
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/,'<meta property="og:title" content="'+title+'" />')
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/,'<meta property="og:description" content="'+description+'" />')
    .replace(/<meta property="og:type" content="[^"]*"\s*\/>/,'<meta property="og:type" content="article" />')
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/,'<meta property="og:url" content="'+url+'" />')
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/,'<meta name="twitter:title" content="'+title+'" />')
    .replace(/<meta name="twitter:description" content="[^"]*"\s*\/>/,'<meta name="twitter:description" content="'+description+'" />');
}

function writeSitemap(posts) {
  const urls=[
    "https://serazulh.com/",
    "https://serazulh.com/aboutme/",
    "https://serazulh.com/blog/",
    "https://serazulh.com/get-in-touch/",
    ...posts.map(slug=>"https://serazulh.com/blog/"+slug+"/")
  ];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    urls.map(loc=>"  <url><loc>"+loc+"</loc></url>").join("\n")+
    "\n</urlset>\n";
}

const generated=[];
try{
  let items=[];
  try { items=await fetchPublishedArticles(); } catch { items=[]; }
  if(!items.length){
    const snapshot=JSON.parse(await readFile(new URL("../src/articles-snapshot.json", import.meta.url),"utf8"));
    items=Array.isArray(snapshot)?snapshot:[];
  }
  const seen=new Set();
  for(const item of items){
    const name=postSlug(item.title);
    if(seen.has(name))continue;
    seen.add(name);
    const title=escape(item.title+" — Serazul Hoque | Blog");
    const url="https://serazulh.com/blog/"+name+"/";
    const description=escape("Read "+item.title+" by Serazul Hoque.");
    const rendered=renderBlog("/blog/"+name+"/");
    const rootStart=template.indexOf('<div id="root">');
    const bodyEnd=template.indexOf("</body>");
    if(rootStart<0||bodyEnd<0)throw new Error("Blog template is missing its root");
    let html=template.slice(0,rootStart)+'<div id="root">'+rendered+'</div>\n'+template.slice(bodyEnd);
    html=applyPostSeo(html,{title, description, url});
    const folder=join(base,"blog",name);
    await mkdir(folder,{recursive:true});
    await writeFile(join(folder,"index.html"),html);
    generated.push(name);
  }
  console.log("Generated "+generated.length+" static post page(s) with sharing previews.");
}catch(error){
  console.warn("Could not pre-generate blog pages:",error.message);
}

const sitemap=writeSitemap(generated);
await writeFile(join(base,"sitemap.xml"), sitemap);
await rm(join(process.cwd(),".prerender"), { recursive: true, force: true });

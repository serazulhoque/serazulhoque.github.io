import {readFile,writeFile} from "node:fs/promises";
import {fetchPublishedArticles, publicJSON} from "./manage-public.mjs";

// Generate the initial visible page text at build time. The public browser
// API remains the authority for edits made after the latest deployment.
const file=new URL("../src/site-snapshot.json",import.meta.url);
const articlesFile=new URL("../src/articles-snapshot.json",import.meta.url);
const homepagePhotoFile=new URL("../src/homepage-photo-snapshot.json",import.meta.url);

function asRecord(value){
  return value && typeof value==="object" && !Array.isArray(value) ? value : null;
}
function unwrapItems(value){
  if(Array.isArray(value)) return value;
  return value && Array.isArray(value.items) ? value.items : [];
}
function hasPageCopy(value){
  return asRecord(value) && typeof value.hero_line_one==="string" && value.hero_line_one.trim();
}

try {
  const backup=JSON.parse(await readFile(file,"utf8"));
  const [sections,entries,labels,settings]=await Promise.all([
    publicJSON("/sections").catch(()=>null),
    publicJSON("/content-entries").catch(()=>null),
    publicJSON("/content-text").catch(()=>null),
    publicJSON("/settings").catch(()=>null)
  ]);
  if(!hasPageCopy(sections) && !unwrapItems(entries).length && !asRecord(labels) && !asRecord(settings))
    throw new Error("Published page copy is missing");
  const nextItems=unwrapItems(entries);
  // Keep the committed page copy and labels as the static fallback. The new
  // database currently returns seed defaults, and empty lists must not blank
  // the already published homepage, About, or contact text.
  const snapshot={
    pageCopy: backup.pageCopy,
    labels: backup.labels || {},
    items: nextItems.length ? nextItems : backup.items,
    layout: backup.layout || {}
  };
  if(!snapshot?.pageCopy?.hero_line_one || !Array.isArray(snapshot.items))
    throw new Error("Published snapshot is incomplete");
  await writeFile(file,JSON.stringify(snapshot));
  console.log("Loaded current published website text into initial HTML");
} catch(error) {
  // Never replace known published content with an empty snapshot when the database is slow.
  const backup=JSON.parse(await readFile(file,"utf8"));
  if(!backup?.pageCopy?.hero_line_one || !Array.isArray(backup.items))
    throw error;
  console.warn("Using last committed published snapshot:",error.message);
}

try {
  const published=await fetchPublishedArticles();
  if(!published.length) throw new Error("No published articles returned");
  await writeFile(articlesFile,JSON.stringify(published));
  console.log("Loaded "+published.length+" published blog post(s) into initial snapshot");
} catch(error) {
  console.warn("Using last committed blog snapshot:",error.message);
}

try {
  const photo=await publicJSON("/homepage-photo");
  if(!photo || typeof photo.url!=="string" || !/^https:\/\//.test(photo.url))
    throw new Error("Homepage photo is missing");
  await writeFile(homepagePhotoFile,JSON.stringify({
    url: photo.url,
    alt: typeof photo.alt==="string" && photo.alt.trim() ? photo.alt : "Portrait of Serazul Hoque",
    caption: typeof photo.caption==="string" ? photo.caption.trim() : ""
  }));
  console.log("Loaded homepage portrait into initial HTML");
} catch(error) {
  console.warn("Using last committed homepage photo snapshot:",error.message);
}

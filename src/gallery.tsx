import {useEffect,useState} from "react";
import SiteHeader from "./site-header";
import PortfolioAssistant from "./portfolio-assistant";
import "./gallery.css";
import {isCachedImageUrlValid,requestJSON} from "./public-api";
import {readPublicSession,writePublicSession} from "./public-performance";

const API="https://krtnmzfucyfgalxvnuwj.supabase.co/rest/v1/gallery_items";
const HEADERS={apikey:"sb_publishable_JBm0UjGe5L4S2FfLxwimGw_E0PTjx0N"};
const MEDIA="https://serazul-backend.vercel.app/api/public/media/";
type GalleryItem={id:string;title:string;caption:string;media_id:string;url?:string;alt?:string};

export default function Gallery(){
  const [items,setItems]=useState<GalleryItem[]>([]);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const [active,setActive]=useState<GalleryItem|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      const cached = readPublicSession<GalleryItem[]>("gallery");
      const usable = Array.isArray(cached) ? cached.filter(item=>isCachedImageUrlValid(item.url)) : [];
      if (usable.length) setItems(usable);
      setBusy(!usable.length);
      setError(false);
      try{
        const response=await fetch(API+"?select=id,title,caption,media_id&is_published=eq.true&order=sort_order.asc,created_at.desc&limit=100",{
          headers:HEADERS,signal:controller.signal,cache:"no-store"
        });
        if(!response.ok)throw new Error("Gallery unavailable");
        const rows=await response.json() as GalleryItem[];
        if(!Array.isArray(rows))throw new Error("Invalid gallery response");
        // Resolve the first visible batch before the remainder, and avoid duplicate
        // media requests when a gallery entry references the same photo.
        const resolved = new Map<string, Promise<{url?:string;alt?:string}>>();
        const images = new Map<string,GalleryItem>();
        for (let offset=0;offset<rows.length;offset+=6) {
          await Promise.all(rows.slice(offset,offset+6).map(async item=>{
            try {
              let task=resolved.get(item.media_id);
              if (!task) {
                task=requestJSON<{url?:string;alt?:string}>(MEDIA+encodeURIComponent(item.media_id),{signal:controller.signal},12000);
                resolved.set(item.media_id,task);
              }
              const data=await task;
              if (isCachedImageUrlValid(data.url)) images.set(item.id,{...item,url:data.url,alt:data.alt});
            } catch { /* A broken image must not block other images. */ }
          }));
          if (controller.signal.aborted) return;
          const available=rows.map(item=>images.get(item.id)).filter((item):item is GalleryItem=>Boolean(item));
          if (available.length) { setItems(available); setBusy(false); }
        }
        if (rows.length && !images.size) throw new Error("Gallery media unavailable");
        if (!controller.signal.aborted) {
          const fresh=rows.map(item=>images.get(item.id)).filter((item):item is GalleryItem=>Boolean(item));
          writePublicSession("gallery",fresh);
          setItems(fresh);
        }
      }catch{return null;}
        }));
        if(rows.length>0 && images.every(item=>item===null))throw new Error("Gallery media unavailable");
        if(!controller.signal.aborted)setItems(images.filter(item=>item!==null));
      }catch{if(!controller.signal.aborted&&!usable.length)setError(true);}
      finally{if(!controller.signal.aborted)setBusy(false);}
    }
    void load();
    return ()=>controller.abort();
  },[retry]);
  useEffect(()=>{
    if(!active)return;
    const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setActive(null);};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[active]);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader/>
    <main id="main" className="gallery-page wrap section-space">
      <p className="eyebrow">A PERSONAL COLLECTION</p>
      <h1>Gallery<span className="green-period">.</span></h1>
      <p className="gallery-intro">Moments, memories, and images worth sharing.</p>
      {busy?<p className="gallery-status" role="status">Loading gallery…</p>:error?<div className="gallery-status" role="status"><p>Gallery couldn’t load right now.</p><button type="button" className="button button-dark" onClick={()=>setRetry(n=>n+1)}>Try again</button></div>:items.length===0?<p className="gallery-status">No photos in the gallery yet.</p>:
        <div className="gallery-grid">{items.map((item,index)=>
          <button type="button" key={item.id} className="gallery-tile" onClick={()=>setActive(item)}
            aria-label={"View "+(item.title||item.alt||"gallery photo")}>
            <img src={item.url} alt={item.alt||item.title||"Gallery photo"} loading={index<2?"eager":"lazy"} fetchPriority={index===0?"high":"auto"} decoding="async"/>
            {(item.title||item.caption)&&<span className="gallery-tile-caption"><strong>{item.title}</strong>{item.caption&&<small>{item.caption}</small>}</span>}
          </button>
        )}</div>}
      <a className="subtle-link" href="/">← Back to homepage</a>
    </main>
    <footer className="site-footer wrap"><a className="footer-name" href="/">Serazul Hoque</a><a className="back-top" href="/">Back to home ↑</a></footer>
    <PortfolioAssistant/>
    {active&&<div className="gallery-lightbox" role="presentation" onClick={()=>setActive(null)}>
      <div className="gallery-lightbox-content" role="dialog" aria-modal="true" aria-label={active.title||"Gallery photo"} onClick={event=>event.stopPropagation()}>
        <button className="gallery-lightbox-close" type="button" autoFocus onClick={()=>setActive(null)} aria-label="Close photo">×</button>
        <img src={active.url} alt={active.alt||active.title||"Gallery photo"}/>
        {(active.title||active.caption)&&<p><strong>{active.title}</strong>{active.caption&&<span>{active.caption}</span>}</p>}
      </div>
    </div>}
  </>;
}

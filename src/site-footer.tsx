import {useLiveSite} from "./live-site";
import {textValue} from "./site-content";
import "./site-footer.css";

const socials = [
  {key:"social_x", label:"X", fallback:"https://www.x.com/Serazul_Hoque", path:"M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.7L6.1 22H3l7.5-8.6L.8 2h6.5l4.4 6.1L18.9 2ZM17.8 20h1.7L6.4 4H4.6l13.2 16Z"},
  {key:"social_facebook", label:"Facebook", fallback:"https://www.facebook.com/iamserazulhoque", path:"M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.3c-1.2 0-1.5.7-1.5 1.5v2h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z"},
  {key:"social_instagram", label:"Instagram", fallback:"https://www.instagram.com/iamserazulhoque", path:"M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.5-3a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z"},
  {key:"social_linkedin", label:"LinkedIn", fallback:"https://www.linkedin.com/in/iamserazulhoque", path:"M4.5 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM2.5 9H6.5V22h-4V9ZM9 9h3.8v1.8h.1a4.2 4.2 0 0 1 3.8-2.1c4 0 4.8 2.6 4.8 6V22h-4v-6.5c0-1.6 0-3.4-2.1-3.4-2.2 0-2.4 1.7-2.4 3.3V22H9V9Z"}
];
function safeLink(value:string, fallback:string) {
  try { const url=new URL(value); return url.protocol==="https:"?url.href:fallback; }
  catch { return fallback; }
}
export default function SiteFooter({home=false}:{home?:boolean;tagline?:boolean}) {
  const {labels,settings}=useLiveSite();
  const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.contact_email)?settings.contact_email:"hello@serazulh.com";
  return <footer className="social-footer wrap">
    <a className="social-footer-name" href={home?"#home":"/"}>SERAZUL HOQUE</a>
    <span className="social-footer-tagline" data-edit-key="footer_tagline">BS, Software Engineering. Tech Enthusiast.</span>
    <nav className="social-footer-icons" aria-label="Social media and email">
      {socials.map(item=><a key={item.key} href={safeLink(textValue(labels,item.key,item.fallback),item.fallback)} target="_blank" rel="noopener noreferrer" aria-label={item.label} title={item.label}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={item.path}/></svg></a>)}
      <a href={"mailto:"+email} aria-label="Email" title="Email"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 6 8.5 7 8.5-7"/></svg></a>
      <a href="https://www.github.com/serazulhoque/" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.64-1.25-1.64-1.02-.7.08-.68.08-.68 1.13.08 1.73 1.16 1.73 1.16 1.01 1.72 2.64 1.22 3.29.93.1-.73.39-1.22.71-1.5-2.5-.28-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.09 1.15a10.75 10.75 0 0 1 5.62 0c2.14-1.45 3.09-1.15 3.09-1.15.61 1.55.23 2.7.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.28-5.14 5.56.4.35.76 1.04.76 2.09v3.07c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75Z"/></svg></a>
      <a href={home?"#home":"/"} aria-label={home?"Back to top":"Back to home"} title={home?"Back to top":"Back to home"}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={home?"M12 20V4m-6 6 6-6 6 6":"m3 10 9-7 9 7M5 9v12h14V9M10 21v-7h4v7"}/></svg></a>
    </nav>
    <p className="social-footer-note" data-edit-key="footer_note">{textValue(labels,"footer_note","© 2026 · A WORK IN PROGRESS, WITH INTENTION.")}</p>
  </footer>;
}

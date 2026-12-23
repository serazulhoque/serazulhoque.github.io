import {useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from "react";
import {useLiveSite} from "./live-site";
import ContactSocials from "./contact-socials";
import "./contact-card.css";

const TOPICS = [
  {id:"hi", label:"Say hi", subject:"Hi Serazul"},
  {id:"project", label:"Project idea", subject:"Project idea"},
  {id:"collab", label:"Collaboration", subject:"Collaboration"},
  {id:"chat", label:"Just chatting", subject:"Just chatting"}
] as const;

function istanbulTime() {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone:"Europe/Istanbul",
      hour:"2-digit",
      minute:"2-digit",
      hour12:false
    }).format(new Date());
  } catch {
    const date = new Date(Date.now() + 3 * 3600e3);
    return String(date.getUTCHours()).padStart(2,"0") + ":" + String(date.getUTCMinutes()).padStart(2,"0");
  }
}

function canFollowPointer() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (window.matchMedia("(pointer: coarse)").matches) return false;
  return true;
}

function splitConnectHeading(heading: string) {
  const match = heading.match(/^(.*?)(Connect\.?)\s*$/i);
  if (!match) return heading;
  return <>{match[1]}<em>{match[2]}</em></>;
}

const MailIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2.5"/>
    <path d="m3.6 6.5 8.4 6.5 8.4-6.5"/>
  </svg>
);
const CopyIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <rect x="8" y="8" width="12" height="12" rx="2.5"/>
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5"/>
  </svg>
);

export default function ContactCard({
  labels,
  heading,
  paragraph,
  headingStyle,
  bodyStyle,
  headingTag: Heading
}:{
  labels: Record<string,string>;
  heading: string;
  paragraph: string;
  headingStyle?: CSSProperties;
  bodyStyle?: CSSProperties;
  headingTag: "h1" | "h2";
}) {
  const {settings} = useLiveSite();
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.contact_email)
    ? settings.contact_email : "hello@serazulh.com";
  const [time, setTime] = useState("");
  const [topic, setTopic] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const [hover, setHover] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const sayRef = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTime(istanbulTime());
    const id = window.setInterval(() => setTime(istanbulTime()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const onCardMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card || event.pointerType === "touch" || !canFollowPointer()) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--mx", (event.clientX - box.left) + "px");
    card.style.setProperty("--my", (event.clientY - box.top) + "px");
    setHover(true);
  }, []);

  const onSayMove = useCallback((event: PointerEvent<HTMLAnchorElement>) => {
    const button = sayRef.current;
    if (!button || event.pointerType === "touch" || !canFollowPointer()) return;
    const box = button.getBoundingClientRect();
    const dx = (event.clientX - (box.left + box.width / 2)) * 0.12;
    const dy = (event.clientY - (box.top + box.height / 2)) * 0.22 - 2;
    button.style.setProperty("--tx", dx.toFixed(1) + "px");
    button.style.setProperty("--ty", dy.toFixed(1) + "px");
  }, []);

  const onSayLeave = useCallback(() => {
    const button = sayRef.current;
    if (!button) return;
    button.style.setProperty("--tx", "0px");
    button.style.setProperty("--ty", "0px");
  }, []);

  const copyEmail = useCallback(async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(email);
      ok = true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = email;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }
    if (timer.current) clearTimeout(timer.current);
    if (!ok) {
      setCopied(false);
      setCopyMessage("Copy unavailable. You can copy " + email + " from the Say hello button.");
      timer.current = setTimeout(() => setCopyMessage(""), 2000);
      return;
    }
    setCopied(true);
    setCopyMessage("Email copied: " + email);
    timer.current = setTimeout(() => {
      setCopied(false);
      setCopyMessage("");
    }, 2000);
  }, [email]);

  const selected = TOPICS.find(item => item.id === topic) ?? null;
  const mailto = "mailto:" + email + (selected ? "?subject=" + encodeURIComponent(selected.subject) : "");

  return <div className="contact-frame">
    <div
      ref={cardRef}
      className="contact-card"
      data-hover={hover ? "true" : "false"}
      onPointerMove={onCardMove}
      onPointerEnter={event => { if (event.pointerType !== "touch" && canFollowPointer()) setHover(true); }}
      onPointerLeave={() => setHover(false)}
    >
      <div className="contact-spot" aria-hidden="true"/>
      <div className="contact-grain" aria-hidden="true"/>
      <div className="contact-card-inner">
        <div className="contact-status">
          <span className="contact-status-dot" aria-hidden="true"/>
          Online<span className="contact-status-sep" aria-hidden="true">·</span>Istanbul<span className="contact-status-sep" aria-hidden="true">·</span>
          <span className="contact-status-clock">{time || "--:--"} TRT</span>
        </div>
        <Heading id="contact-title" className="contact-card-title" data-edit-key="contact_heading" style={headingStyle}>
          {splitConnectHeading(heading) as ReactNode}
        </Heading>
        <p className="contact-card-note" data-edit-key="contact_paragraph" style={bodyStyle}>{paragraph}</p>
        <div className="contact-topics" role="group" aria-label="Email topic">
          {TOPICS.map(item => (
            <button
              key={item.id}
              type="button"
              className="contact-topic"
              aria-pressed={topic === item.id}
              onClick={() => setTopic(current => current === item.id ? null : item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="contact-actions-row">
          <a
            ref={sayRef}
            className="contact-say"
            href={mailto}
            onPointerMove={onSayMove}
            onPointerLeave={onSayLeave}
          >
            <span className="contact-say-icon"><MailIcon/></span>
            <span className="contact-say-label">Say hello</span>
            <span className="contact-say-email">{email}</span>
            <span className="contact-say-arrow" aria-hidden="true"><span>↗</span><span>↗</span></span>
          </a>
          <button
            type="button"
            className="contact-copy-email"
            data-copied={copied ? "true" : "false"}
            onClick={copyEmail}
            aria-label={copied ? "Email copied" : "Copy email address"}
          >
            {copied ? <CheckIcon/> : <CopyIcon/>}
            {copied ? "Copied!" : "Copy email"}
          </button>
        </div>
        <p className="contact-copy-feedback" aria-live="polite">{copyMessage}</p>
        <div className="contact-card-rule" aria-hidden="true"/>
        <ContactSocials labels={labels}/>
      </div>
    </div>
  </div>;
}

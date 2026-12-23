import {useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from "react";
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

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function canFollowPointer() {
  if (typeof window === "undefined") return false;
  if (prefersReducedMotion()) return false;
  if (window.matchMedia("(pointer: coarse)").matches) return false;
  return true;
}

function splitConnectHeading(heading: string) {
  const match = heading.match(/^(.*?)(Connect\.?)\s*$/i);
  if (!match) return heading;
  return <>{match[1]}<em className="contact-connect-word">{match[2]}</em></>;
}

function magnetize(el: HTMLElement | null, event: PointerEvent<HTMLElement>, lift = 2) {
  if (!el || event.pointerType === "touch" || !canFollowPointer()) return;
  const box = el.getBoundingClientRect();
  const dx = (event.clientX - (box.left + box.width / 2)) * 0.12;
  const dy = (event.clientY - (box.top + box.height / 2)) * 0.22 - lift;
  el.style.setProperty("--tx", dx.toFixed(1) + "px");
  el.style.setProperty("--ty", dy.toFixed(1) + "px");
}

function resetMagnet(el: HTMLElement | null) {
  if (!el) return;
  el.style.setProperty("--tx", "0px");
  el.style.setProperty("--ty", "0px");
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
  const [picked, setPicked] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const [hover, setHover] = useState(false);
  const [motionReady, setMotionReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const sayRef = useRef<HTMLAnchorElement>(null);
  const copyRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTime(istanbulTime());
    const id = window.setInterval(() => setTime(istanbulTime()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (pickTimer.current) clearTimeout(pickTimer.current);
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const revealNow = () => {
      setMotionReady(false);
      setRevealed(true);
    };
    if (!stage || reduced.matches || !("IntersectionObserver" in window)) {
      revealNow();
      return;
    }
    setMotionReady(true);
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      setRevealed(true);
      observer.disconnect();
    }, {threshold: 0.16, rootMargin: "0px 0px -6% 0px"});
    observer.observe(stage);
    const fallback = window.setTimeout(() => setRevealed(true), 1800);
    const onReduce = () => { if (reduced.matches) revealNow(); };
    reduced.addEventListener("change", onReduce);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
      reduced.removeEventListener("change", onReduce);
    };
  }, []);

  useEffect(() => {
    if (!revealed) return;
    const id = window.setTimeout(() => stageRef.current?.classList.add("is-settled"), 1200);
    return () => window.clearTimeout(id);
  }, [revealed]);

  const onStageMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage || event.pointerType === "touch" || !canFollowPointer()) return;
    const aura = stage.querySelector<HTMLElement>(".contact-aura") ?? stage;
    const box = aura.getBoundingClientRect();
    stage.style.setProperty("--mx", (event.clientX - box.left) + "px");
    stage.style.setProperty("--my", (event.clientY - box.top) + "px");
    setHover(true);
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
  const stageClass = "contact-stage" + (motionReady ? " contact-motion-ready" : "") + (revealed ? " is-revealed" : "");

  return <div
    ref={stageRef}
    className={stageClass}
    data-hover={hover ? "true" : "false"}
    onPointerMove={onStageMove}
    onPointerEnter={event => { if (event.pointerType !== "touch" && canFollowPointer()) setHover(true); }}
    onPointerLeave={() => setHover(false)}
  >
    <div className="contact-aura" aria-hidden="true"/>
    <div className="contact-open">
      <div className="contact-status contact-reveal" style={{"--reveal-delay":"0ms"} as CSSProperties}>
        <span className="contact-status-dot" aria-hidden="true"/>
        Online<span className="contact-status-sep" aria-hidden="true">·</span>Istanbul<span className="contact-status-sep" aria-hidden="true">·</span>
        <span className="contact-status-clock">{time || "--:--"} TRT</span>
      </div>
      <Heading id="contact-title" className="contact-card-title contact-reveal" data-edit-key="contact_heading" style={{...headingStyle, "--reveal-delay":"90ms"} as CSSProperties}>
        {splitConnectHeading(heading) as ReactNode}
      </Heading>
      <p className="contact-card-note contact-reveal" data-edit-key="contact_paragraph" style={{...bodyStyle, "--reveal-delay":"170ms"} as CSSProperties}>{paragraph}</p>
      <div className="contact-topics contact-reveal" role="group" aria-label="Email topic" style={{"--reveal-delay":"250ms"} as CSSProperties}>
        {TOPICS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={"contact-topic" + (picked === item.id ? " is-picked" : "")}
            style={{"--chip-delay": (280 + index * 55) + "ms"} as CSSProperties}
            aria-pressed={topic === item.id}
            onClick={() => {
              setTopic(current => current === item.id ? null : item.id);
              setPicked(item.id);
              if (pickTimer.current) clearTimeout(pickTimer.current);
              pickTimer.current = setTimeout(() => setPicked(null), 420);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="contact-actions-row contact-reveal" style={{"--reveal-delay":"360ms"} as CSSProperties}>
        <a
          ref={sayRef}
          className="contact-say"
          href={mailto}
          onPointerMove={event => magnetize(sayRef.current, event)}
          onPointerLeave={() => resetMagnet(sayRef.current)}
        >
          <span className="contact-say-icon"><MailIcon/></span>
          <span className="contact-say-label">Say hello</span>
          <span className="contact-say-email">{email}</span>
          <span className="contact-say-arrow" aria-hidden="true"><span>↗</span><span>↗</span></span>
        </a>
        <button
          ref={copyRef}
          type="button"
          className="contact-copy-email"
          data-copied={copied ? "true" : "false"}
          onClick={copyEmail}
          onPointerMove={event => magnetize(copyRef.current, event, 1.5)}
          onPointerLeave={() => resetMagnet(copyRef.current)}
          aria-label={copied ? "Email copied" : "Copy email address"}
        >
          <span className="contact-copy-icons" aria-hidden="true">
            <span className="contact-copy-glyph" data-show={copied ? "false" : "true"}><CopyIcon/></span>
            <span className="contact-copy-glyph contact-copy-check" data-show={copied ? "true" : "false"}><CheckIcon/></span>
          </span>
          {copied ? "Copied!" : "Copy email"}
        </button>
      </div>
      <p className="contact-copy-feedback" aria-live="polite">{copyMessage}</p>
      <div className="contact-card-rule contact-reveal" aria-hidden="true" style={{"--reveal-delay":"430ms"} as CSSProperties}/>
      <div className="contact-socials-reveal contact-reveal" style={{"--reveal-delay":"480ms"} as CSSProperties}>
        <ContactSocials labels={labels}/>
      </div>
    </div>
  </div>;
}

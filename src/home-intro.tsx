import {useEffect, useState} from "react";
import {getProfilePhoto} from "./profile-photo";
import {useLiveSite} from "./live-site";
import {styleFor, type LayoutConfig} from "./site-layout";
import "./home-intro.css";

function istanbulTimeLabel(): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Istanbul",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date()) + " TRT · Istanbul";
  } catch {
    return "Istanbul, Türkiye";
  }
}

export default function HomeIntro({layout}: {layout: LayoutConfig}) {
  const {labels} = useLiveSite();
  const [photo, setPhoto] = useState("/profile-icon.png");
  const [sparkling, setSparkling] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [pulsing, setPulsing] = useState(false);

  useEffect(() => {
    let active = true;
    void getProfilePhoto().then(url => {
      if (!active || !url) return;
      const image = new Image();
      image.onload = () => { if (active) setPhoto(url); };
      image.src = url;
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!sparkling) return;
    const timer = window.setTimeout(() => setSparkling(false), 700);
    return () => window.clearTimeout(timer);
  }, [sparkling]);

  useEffect(() => {
    if (!pulsing) return;
    const timer = window.setTimeout(() => setPulsing(false), 550);
    return () => window.clearTimeout(timer);
  }, [pulsing]);

  const role = typeof labels.home_intro_role === "string" && labels.home_intro_role.trim()
    ? labels.home_intro_role.trim()
    : "software engineering student";
  const locationText = typeof labels.home_intro_location === "string" && labels.home_intro_location.trim()
    ? labels.home_intro_location.trim()
    : "from myanmar, studying in istanbul";
  const customBio = typeof labels.home_intro_bio === "string" && labels.home_intro_bio.trim()
    ? labels.home_intro_bio.trim()
    : null;

  return (
    <header className="home-intro" id="about" tabIndex={-1}>
      <h1
        className="home-intro-heading"
        aria-label={`hi! i am serazul hoque, a ${role} ${locationText}`}
        style={styleFor(layout, "about", "title")}
      >
        <span className="home-intro-greeting">hi!</span> i am{" "}
        <span className="home-intro-name-wrap">
          <button
            type="button"
            className={"home-intro-portrait-btn" + (sparkling ? " is-sparkling" : "")}
            aria-label="Sparkle Serazul's portrait"
            onClick={() => setSparkling(true)}
          >
            <img
              src={photo}
              alt="Serazul Hoque"
              width={64}
              height={64}
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              onError={() => { if (photo !== "/profile-icon.png") setPhoto("/profile-icon.png"); }}
            />
            <svg aria-hidden="true" viewBox="0 0 20 20" className="home-intro-glint">
              <path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0" />
            </svg>
          </button>
          <span className="home-intro-name-pill">serazul hoque,</span>
        </span>{" "}
        a <span className="home-intro-strong">{role}</span>{" "}
        <span className="home-intro-location-wrap">
          <span>{locationText}</span>
          <button
            type="button"
            className="home-intro-badge"
            aria-expanded={showTime}
            aria-label="IST, show Istanbul local time"
            onClick={() => setShowTime(prev => !prev)}
          >
            IST
          </button>
          {showTime && <span className="home-intro-time" role="status">{istanbulTimeLabel()}</span>}
        </span>
      </h1>

      <p className="home-intro-bio" data-edit-key="hero_intro" style={styleFor(layout, "about", "body")}>
        {customBio ?? <>
          I’m working toward becoming an <span className="home-intro-strong">AI engineer</span>—building{" "}
          <span className="home-intro-strong">useful software</span>
          <button
            type="button"
            className={"home-intro-code-chip" + (pulsing ? " is-pulsing" : "")}
            aria-label="Highlight code badge"
            onClick={() => setPulsing(true)}
          >
            &lt;/&gt;
          </button>
          , strengthening my foundations, and exploring tools that help{" "}
          <span className="home-intro-strong">more voices be understood</span>.
        </>}
      </p>
    </header>
  );
}

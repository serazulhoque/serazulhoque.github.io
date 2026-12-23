"use client";

import { useEffect, useRef, useState } from "react";
import "./profile-photo-viewer.css";
import { getCachedProfilePhoto, getProfilePhoto } from "./profile-photo";
import { onMediaQueryChange, safeMatchMedia } from "./public-api";
import { galleryHasPublishedItems } from "./public-content";
import { currentPathname } from "./ssr-path";

function CloseIcon() {
  return <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M8 8 20 20M20 8 8 20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
}

export default function SiteHeader() {
  const photoDialog = useRef<HTMLDialogElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const photoOverflow = useRef("");
  const [viewedPhoto, setViewedPhoto] = useState("");
  const [photoError, setPhotoError] = useState(false);
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);
  const [islandState, setIslandState] = useState<"top" | "compact" | "rebound">("top");
  const [islandScrolling, setIslandScrolling] = useState(false);
  const [islandExpanded, setIslandExpanded] = useState(false);
  const [showTopAction, setShowTopAction] = useState(false);
  const [pathname, setPathname] = useState(() => currentPathname());
  const islandRef = useRef<HTMLDivElement>(null);
  // Render the deployed portrait in the first HTML, then refresh the live selection.
  const [profilePhoto, setProfilePhoto] = useState("/profile-icon.png");
  const [showGallery, setShowGallery] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = getCachedProfilePhoto();
    const refresh = (force = false) => {
      void getProfilePhoto(force).then(url => {
        const next = url || cached;
        if (!active || !next) return;
        const image = new Image();
        image.onload = () => { if (active) setProfilePhoto(next); };
        image.src = next;
      });
    };
    refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const isAboutPage = ["/aboutme","/aboutme/"].includes(currentPathname());

  function openPhoto() {
    if (!profilePhoto || !photoDialog.current || photoDialog.current.open ||
        typeof photoDialog.current.showModal !== "function") return;
    photoOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setPhotoError(false);
    setViewedPhoto(profilePhoto);
    photoDialog.current.showModal();
  }

  function finishPhotoClose() {
    document.body.style.overflow = photoOverflow.current;
    setViewedPhoto("");
    photoButton.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const viewer = photoDialog.current;
    return () => { if (viewer?.open) document.body.style.overflow = photoOverflow.current; };
  }, []);

  const brand = () => <>
    <button type="button" ref={photoButton}
      className="brand-mark brand-avatar profile-photo-button" onClick={openPhoto}
      disabled={!profilePhoto} aria-label="View Serazul Hoque’s profile picture"
      aria-haspopup="dialog" aria-controls="profile-photo-viewer">
    <img src={profilePhoto} alt="" width={52} height={52} decoding="sync" fetchPriority="high" referrerPolicy="no-referrer"
      onError={() => { if (profilePhoto !== "/profile-icon.png") setProfilePhoto("/profile-icon.png"); }} />
  </button><a className="brand-name" href="/" onClick={follow} aria-label="Serazul Hoque home"><span className="brand-name-text">Serazul Hoque</span>
    <svg className="brand-check" viewBox="0 0 24 24" role="img" aria-label="Blue check decoration">
      <path fill="#1877F2" d="m12 1.2 2.8 1.7 3.3-.1 1.5 3 3 1.6-.1 3.3 1.5 2.9-1.7 2.8.1 3.3-3 1.5-1.6 3-3.3-.1-2.5 1.5-2.9-1.7-3.3.1-1.5-3-3-1.6.1-3.3L1 13.2l1.7-2.8-.1-3.3 3-1.5 1.6-3 3.3.1L12 1.2Z" transform="translate(1.4 1.4) scale(.89)" />
      <path d="m7.2 12.2 3.1 3.1 6.6-6.7" stroke="white" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  </a></>;

  useEffect(() => {
    const controller = new AbortController();
    void galleryHasPublishedItems(controller.signal).then(hasItems => {
      if (!controller.signal.aborted) setShowGallery(hasItems);
    }).catch(() => { if (!controller.signal.aborted) setShowGallery(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const syncPath = () => setPathname(window.location.pathname || "/");
    // On mobile, returning with the browser Back button can restore a page
    // from memory with an open photo modal and body scroll lock. Always clean it.
    const onPageShow = () => {
      syncPath();
      if (photoDialog.current?.open) photoDialog.current.close();
      document.body.style.overflow = "";
    };
    syncPath();
    window.addEventListener("popstate", syncPath);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("popstate", syncPath);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  useEffect(() => {
    if (!islandExpanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (islandRef.current && !islandRef.current.contains(event.target as Node)) {
        setIslandExpanded(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIslandExpanded(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [islandExpanded]);

  useEffect(() => {
    let frame = 0; let lastY = window.scrollY; let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const update = (fromScroll = false) => {
      frame = 0;
      const y = window.scrollY; const dy = y - lastY; lastY = y;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const progress = maxScroll > 20 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;
      islandRef.current?.style.setProperty("--island-progress", progress.toFixed(3));
      setShowTopAction(y > 120);
      if (fromScroll && Math.abs(dy) > 8) setIslandExpanded(false);
      if (y <= 16) setIslandState("top");
      else if (!fromScroll || dy > 3) setIslandState("compact");
      else if (dy < -3) setIslandState("rebound");
      if (fromScroll && y > 4) {
        setIslandScrolling(true);
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => setIslandScrolling(false), 180);
      }
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(() => update(true)); };
    update(false);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) window.cancelAnimationFrame(frame); if (idleTimer) clearTimeout(idleTimer); };
  }, []);

  useEffect(() => {
    const media = safeMatchMedia("(prefers-color-scheme: dark)");
    function syncTheme() {
      let saved: string | null = null;
      try { saved = window.localStorage.getItem("serazul-theme"); } catch { /* Theme still works when storage is unavailable. */ }
      const next = saved === "dark" || saved === "light" ? saved : media?.matches ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#151e1a" : "#f7f6ef");
      setDark(next === "dark");
    }
    syncTheme();
    setReady(true);
    const syncStorage = (event: StorageEvent) => { if (event.key === "serazul-theme" || event.key === null) syncTheme(); };
    const stopMedia = onMediaQueryChange(media, syncTheme);
    window.addEventListener("storage", syncStorage);
    return () => { stopMedia(); window.removeEventListener("storage", syncStorage); };
  }, []);

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#151e1a" : "#f7f6ef");
    setDark(next === "dark");
    try { window.localStorage.setItem("serazul-theme", next); } catch { /* Use the chosen theme for this visit. */ }
  }

  function follow(event: React.MouseEvent<HTMLAnchorElement>) {
    // Preserve normal browser behavior for new tabs and modified clicks.
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || event.currentTarget.target === "_blank") return;
    const destination = new URL(event.currentTarget.href);
    if (destination.origin !== window.location.origin) return;

    const current = new URL(window.location.href);
    const samePage = destination.pathname === current.pathname && destination.search === current.search;
    if (!samePage) return;
    event.preventDefault();

    const reduced = Boolean(safeMatchMedia("(prefers-reduced-motion: reduce)")?.matches);
    const behavior = reduced ? "instant" : "smooth";
    const nextUrl = destination.pathname + destination.search + destination.hash;
    if (destination.href !== current.href) window.history.pushState(null, "", nextUrl);
    if (destination.hash) {
      const target = document.getElementById(decodeURIComponent(destination.hash.slice(1)));
      target?.scrollIntoView({ behavior, block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  }

  return <>
    <header className={`site-header wrap${isAboutPage ? " about-page-header" : ""}`}>
      <div
        ref={islandRef}
        className={`wordmark site-island${islandState === "compact" ? " is-compact" : islandState === "rebound" ? " is-rebound" : ""}${islandScrolling ? " is-scrolling" : ""}${islandExpanded ? " is-expanded" : ""}`}
        onClick={event => {
          const target = event.target as HTMLElement;
          if (target.closest("a, button")) return;
          setIslandExpanded(v => !v);
        }}
      >
        <div className="site-island-bar">
          {brand()}
          <button
            type="button"
            className="island-toggle"
            aria-expanded={islandExpanded}
            aria-controls="site-island-drawer"
            aria-label={islandExpanded ? "Collapse Dynamic Island" : "Expand Dynamic Island"}
            onClick={() => setIslandExpanded(v => !v)}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <div
          id="site-island-drawer"
          className="site-island-drawer"
          aria-hidden={!islandExpanded}
          inert={!islandExpanded}
        >
          <div className="site-island-drawer-inner">
            <div className="site-island-status">
              <span className="island-live-badge">
                <i aria-hidden="true" />
                {/^\/blog(?:\/|$)/.test(pathname) ? "Blog"
                  : ["/aboutme", "/aboutme/"].includes(pathname) ? "About"
                  : ["/gallery", "/gallery/"].includes(pathname) ? "Gallery"
                  : ["/get-in-touch", "/get-in-touch/"].includes(pathname) ? "Contact"
                  : "Home"}
              </span>
              <div className="island-utility-actions">
                {showTopAction && (
                  <button
                    type="button"
                    className="island-chip-btn"
                    onClick={() => {
                      setIslandExpanded(false);
                      const reduced = Boolean(safeMatchMedia("(prefers-reduced-motion: reduce)")?.matches);
                      window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
                    }}
                  >
                    Top ↑
                  </button>
                )}
                <button
                  type="button"
                  className="island-chip-btn"
                  disabled={!ready}
                  aria-pressed={dark}
                  title={dark ? "Switch to light mode" : "Switch to dark mode"}
                  onClick={toggleTheme}
                >
                  {dark ? "Light" : "Dark"}
                </button>
              </div>
            </div>
            <nav className="site-island-links" aria-label="Dynamic Island quick navigation">
              {[
                { href: "/", label: "Home" },
                { href: "/aboutme", label: "About" },
                { href: "/blog", label: "Blog" },
                ...(showGallery ? [{ href: "/gallery", label: "Gallery" }] : []),
                { href: "/get-in-touch", label: "Contact" },
              ].map(item => {
                const active = item.href === "/"
                  ? pathname === "/" || pathname === ""
                  : item.href === "/blog"
                    ? /^\/blog(?:\/|$)/.test(pathname)
                    : pathname === item.href || pathname === item.href + "/";
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={event => {
                      setIslandExpanded(false);
                      follow(event);
                    }}
                    aria-current={active ? "page" : undefined}
                    className={active ? "is-active" : undefined}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          </div>
        </div>
      </div>
    </header>
    <dialog ref={photoDialog} id="profile-photo-viewer" className="profile-photo-viewer"
      aria-labelledby="profile-photo-title" onClose={finishPhotoClose}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="profile-photo-toolbar">
        <p id="profile-photo-title">Serazul Hoque <span>Profile picture</span></p>
        <button type="button" className="profile-photo-close" autoFocus
          aria-label="Close profile picture" onClick={() => photoDialog.current?.close()}>
          <CloseIcon />
        </button>
      </div>
      {viewedPhoto && !photoError && <img className="profile-photo-full" src={viewedPhoto}
        alt="Serazul Hoque’s profile picture" referrerPolicy="no-referrer"
        onError={() => setPhotoError(true)} />}
      {photoError && <p className="profile-photo-error" role="status">This photo couldn’t load. Close this viewer and refresh the page to try again.</p>}
    </dialog>
  </>;
}

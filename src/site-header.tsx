"use client";

import { useEffect, useRef, useState } from "react";
import "./profile-photo-viewer.css";
import { getProfilePhoto } from "./profile-photo";

function MenuIcon({ close = false }: { close?: boolean }) {
  return <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d={close ? "M8 8 20 20M20 8 8 20" : "M5 8h18M5 14h18M5 20h18"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
}

function ThemeToggle({ dark, ready, onToggle, inMenu = false, fade = 0 }: { dark: boolean; ready: boolean; onToggle: () => void; inMenu?: boolean; fade?: number }) {
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  const hidden = !inMenu && fade >= 1;
  return <button type="button" className={`theme-toggle${inMenu ? " theme-toggle-menu" : ""}`} style={!inMenu ? { opacity: ready ? 1 - fade : .65, pointerEvents: hidden ? "none" : undefined } : undefined} inert={hidden} aria-hidden={hidden || undefined} tabIndex={hidden ? -1 : undefined} onClick={onToggle} disabled={!ready} aria-label={label} title={label}>
    <svg className="theme-symbol theme-moon" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.7 13.2A8.8 8.8 0 0 1 10.8 3.3a8.8 8.8 0 1 0 9.9 9.9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
    <svg className="theme-symbol theme-sun" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
  </button>;
}

function MenuSymbol({ name }: { name: "about" | "contact" | "publication" | "explore" | "home" }) {
  const paths = {
    about: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    contact: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
    publication: <><path d="M12 6c-3.4-2-6.3-2-9-1v14c3-.9 6-.8 9 1 3-1.8 6-1.9 9-1V5c-2.7-1-5.6-1-9 1Z" /><path d="M12 6v14" /></>,
    explore: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2.5 4.5-4.5 2.5 2.5-4.5 4.5-2.5Z" /></>,
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10Z" /><path d="M9 21v-8h6v8" /></>
  };
  return <svg className="menu-symbol" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function SiteHeader() {
  const dialog = useRef<HTMLDialogElement>(null);
  const photoDialog = useRef<HTMLDialogElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const photoOverflow = useRef("");
  const [viewedPhoto, setViewedPhoto] = useState("");
  const [photoError, setPhotoError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousOverflow = useRef("");
  const [closing, setClosing] = useState(false);
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);
  const [themeFade, setThemeFade] = useState(0);
  const [islandState, setIslandState] = useState<"top" | "compact" | "rebound">("top");
  const [islandScrolling, setIslandScrolling] = useState(false);
  const [islandExpanded, setIslandExpanded] = useState(false);
  const [showTopAction, setShowTopAction] = useState(false);
  const [pathname, setPathname] = useState("/");
  const islandRef = useRef<HTMLDivElement>(null);
  // Avoid displaying an outdated static photo while the current selection loads.
  const [profilePhoto, setProfilePhoto] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = (force = false) => {
      void getProfilePhoto(force).then(url => {
        if (active) setProfilePhoto(url || "");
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

  const isAboutPage = typeof window !== "undefined" && ["/aboutme","/aboutme/"].includes(window.location.pathname);
  const isGalleryPage = typeof window !== "undefined" && ["/gallery","/gallery/"].includes(window.location.pathname);
  const isBlogPage = typeof window !== "undefined" && /^\/blog(?:\/|$)/.test(window.location.pathname);

  function openPhoto() {
    if (!profilePhoto || !photoDialog.current || photoDialog.current.open) return;
    // Close the mobile menu first so only one modal owns focus and scrolling.
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (dialog.current?.open) {
      dialog.current.close();
      document.body.style.overflow = previousOverflow.current;
      setClosing(false);
    }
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

  // On mobile, returning with the browser Back button can restore a page
  // from memory with an old modal and body scroll lock. Always clean both.
  useEffect(() => {
    const restore = () => {
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      if (dialog.current?.open) dialog.current.close();
      if (photoDialog.current?.open) photoDialog.current.close();
      document.body.style.overflow = "";
      setClosing(false);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  const brand = (inMenu = false) => <>
    <button type="button" ref={inMenu ? undefined : photoButton}
      className="brand-mark brand-avatar profile-photo-button" onClick={openPhoto}
      disabled={!profilePhoto} aria-label="View Serazul Hoque’s profile picture"
      aria-haspopup="dialog" aria-controls="profile-photo-viewer">
    {profilePhoto ? <img src={profilePhoto} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setProfilePhoto("")} /> :
      <svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="17" r="8" fill="currentColor" opacity=".58" /><path d="M8 43c1-11 7-16 16-16s15 5 16 16" fill="currentColor" opacity=".58" /></svg>}
  </button><a className="brand-name" href="/" onClick={follow} aria-label="Serazul Hoque home"><span className="brand-name-text">Serazul Hoque</span>
    <svg className="brand-check" viewBox="0 0 24 24" role="img" aria-label="Blue check decoration">
      <path fill="#1877F2" d="m12 1.2 2.8 1.7 3.3-.1 1.5 3 3 1.6-.1 3.3 1.5 2.9-1.7 2.8.1 3.3-3 1.5-1.6 3-3.3-.1-2.5 1.5-2.9-1.7-3.3.1-1.5-3-3-1.6.1-3.3L1 13.2l1.7-2.8-.1-3.3 3-1.5 1.6-3 3.3.1L12 1.2Z" transform="translate(1.4 1.4) scale(.89)" />
      <path d="m7.2 12.2 3.1 3.1 6.6-6.7" stroke="white" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  </a></>;

  useEffect(() => {
    const syncPath = () => setPathname(window.location.pathname || "/");
    syncPath();
    window.addEventListener("popstate", syncPath);
    window.addEventListener("pageshow", syncPath);
    return () => {
      window.removeEventListener("popstate", syncPath);
      window.removeEventListener("pageshow", syncPath);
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
      setThemeFade(Math.min(1, Math.max(0, y / 160)));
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
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function syncTheme() {
      let saved: string | null = null;
      try { saved = window.localStorage.getItem("serazul-theme"); } catch { /* Theme still works when storage is unavailable. */ }
      const next = saved === "dark" || saved === "light" ? saved : media.matches ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      setDark(next === "dark");
    }
    syncTheme();
    setReady(true);
    const syncStorage = (event: StorageEvent) => { if (event.key === "serazul-theme" || event.key === null) syncTheme(); };
    media.addEventListener("change", syncTheme);
    window.addEventListener("storage", syncStorage);
    return () => { media.removeEventListener("change", syncTheme); window.removeEventListener("storage", syncStorage); };
  }, []);

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setDark(next === "dark");
    try { window.localStorage.setItem("serazul-theme", next); } catch { /* Use the chosen theme for this visit. */ }
  }

  function openMenu() {
    if (!dialog.current || dialog.current.open) return;
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setClosing(false);
    dialog.current.showModal();
  }

  function closeMenu() {
    if (!dialog.current?.open || timer.current) return;
    setClosing(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = setTimeout(() => {
      dialog.current?.close();
      document.body.style.overflow = previousOverflow.current;
      setClosing(false);
      timer.current = null;
    }, reduced ? 0 : 300);
  }

  useEffect(() => {
    // A mobile browser can restore this page from its back/forward cache
    // with an old modal dialog and body scroll lock still active.
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      if (dialog.current?.open) dialog.current.close();
      if (photoDialog.current?.open) photoDialog.current.close();
      document.body.style.overflow = previousOverflow.current;
      setClosing(false);
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1001px)");
    const resize = () => { if (desktop.matches && dialog.current?.open) closeMenu(); };
    desktop.addEventListener("change", resize);
    return () => {
      desktop.removeEventListener("change", resize);
      if (timer.current) clearTimeout(timer.current);
      if (dialog.current?.open) document.body.style.overflow = previousOverflow.current;
    };
  }, []);

  function follow(event: React.MouseEvent<HTMLAnchorElement>) {
    // Preserve normal browser behavior for new tabs and modified clicks.
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || event.currentTarget.target === "_blank") return;
    const destination = new URL(event.currentTarget.href);
    if (destination.origin !== window.location.origin) return;

    const current = new URL(window.location.href);
    const samePage = destination.pathname === current.pathname && destination.search === current.search;
    const menuOpen = Boolean(dialog.current?.open);
    // Desktop cross-page links work as native links; modal links must close
    // the dialog *before* changing pages or scrolling.
    if (!menuOpen && !samePage) return;
    event.preventDefault();

    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (menuOpen) {
      dialog.current?.close();
      document.body.style.overflow = previousOverflow.current;
    }
    setClosing(false);

    if (samePage) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const behavior = reduced ? "instant" : "smooth";
      const nextUrl = destination.pathname + destination.search + destination.hash;
      if (destination.href !== current.href) window.history.pushState(null, "", nextUrl);
      if (destination.hash) {
        const target = document.getElementById(decodeURIComponent(destination.hash.slice(1)));
        target?.scrollIntoView({ behavior, block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior });
      }
      return;
    }
    window.location.assign(destination.href);
  }

  return <>
    <header className={`site-header wrap${isAboutPage ? " about-page-header" : ""}`}>
      <div
        ref={islandRef}
        className={`wordmark site-island${islandState === "compact" ? " is-compact" : islandState === "rebound" ? " is-rebound" : ""}${islandScrolling ? " is-scrolling" : ""}${islandExpanded ? " is-expanded" : ""}`}
        onClick={event => {
          if (window.innerWidth > 1000) return;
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
                  : /^\/askme(?:\/|$)/.test(pathname) ? "Ask Me"
                  : "Home"}
              </span>
              <div className="island-utility-actions">
                {showTopAction && (
                  <button
                    type="button"
                    className="island-chip-btn"
                    onClick={() => {
                      setIslandExpanded(false);
                      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
                { href: "/gallery", label: "Gallery" },
                { href: "/get-in-touch", label: "Contact" },
                { href: "/askme", label: "Ask Me" },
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
      <div className="header-actions"><nav className="desktop-nav" aria-label="Main navigation">
        <a href="/" onClick={follow}>Home</a><a href="/aboutme">About me</a><a href="/get-in-touch" onClick={follow}>Get in touch</a><a href="/blog">Blog</a><a href="/gallery">Gallery</a>
      </nav><ThemeToggle dark={dark} ready={ready} onToggle={toggleTheme} fade={themeFade} /></div>
      <button className="menu-orb" onClick={openMenu} disabled={!ready} aria-haspopup="dialog" aria-controls="portfolio-menu" aria-label="Open menu"><MenuIcon /></button>
    </header>
    <dialog ref={dialog} id="portfolio-menu" className={`menu-dialog${closing ? " is-closing" : ""}`} aria-labelledby="menu-title" onCancel={e => { e.preventDefault(); closeMenu(); }}>
      <div className="menu-panel">
        <div className="wordmark menu-wordmark">{brand(true)}</div>
        <button className="menu-orb menu-close" onClick={() => closeMenu()} aria-label="Close menu" autoFocus><MenuIcon close /></button>
        <ThemeToggle dark={dark} ready={ready} onToggle={toggleTheme} inMenu />
        <h2 id="menu-title" className="sr-only">Explore Serazul’s portfolio</h2>
        <nav className="menu-links" aria-label="Portfolio navigation">
          <a onClick={follow} href="/aboutme"><span className="menu-item-label">About me</span><MenuSymbol name="about" /></a>
          <a href="/get-in-touch" onClick={follow}><span className="menu-item-label">Get in touch</span><MenuSymbol name="contact" /></a>
          <a href="/blog" onClick={follow}><span className="menu-item-label">Blog</span><MenuSymbol name="publication" /></a>
          <a onClick={follow} href="/gallery"><span className="menu-item-label">Gallery</span><MenuSymbol name="explore" /></a>
          <a href="/" onClick={follow}><span className="menu-item-label">HOME</span><MenuSymbol name="home" /></a>
          <span className="menu-note">Engineering Student with a purpose.</span>
        </nav>
        <span className="menu-watermark" aria-hidden="true">sh.</span>
      </div>
    </dialog>
    <dialog ref={photoDialog} id="profile-photo-viewer" className="profile-photo-viewer"
      aria-labelledby="profile-photo-title" onClose={finishPhotoClose}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="profile-photo-toolbar">
        <h2 id="profile-photo-title">Serazul Hoque <span>Profile picture</span></h2>
        <button type="button" className="profile-photo-close" autoFocus
          aria-label="Close profile picture" onClick={() => photoDialog.current?.close()}>
          <MenuIcon close />
        </button>
      </div>
      {viewedPhoto && !photoError && <img className="profile-photo-full" src={viewedPhoto}
        alt="Serazul Hoque’s profile picture" referrerPolicy="no-referrer"
        onError={() => setPhotoError(true)} />}
      {photoError && <p className="profile-photo-error" role="status">This photo couldn’t load. Close this viewer and refresh the page to try again.</p>}
    </dialog>
  </>;
}


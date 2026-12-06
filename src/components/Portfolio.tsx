import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";

// Motion tokens: one UI curve, one exit curve, three durations (matches global.css)
const EASE = [0.2, 0, 0, 1] as const;
const EASE_EXIT = [0.3, 0, 1, 1] as const;
const EASE_POP = [0.34, 1.3, 0.64, 1] as const; // the only overshoot, for the title
const T = { quick: 0.16, std: 0.28, slow: 0.45 };

// Library pieces enter top to bottom, 60ms apart (total stagger < 300ms)
const stack: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: T.slow, ease: EASE } },
};

export type Game = {
  slug: string;
  title: string;
  version: string;
  summary: string;
  cover: string;
  stack: string[];
  role?: string;
};

// sessionStorage can throw in some browsers/contexts, so wrap it.
const store = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch {} },
};

export default function Portfolio({ games }: { games: Game[] }) {
  const [started, setStarted] = useState(false);
  const [i, setI] = useState(0);
  // The row is a native scroller that snaps to each card. The selected project is
  // whichever card is centered, so what you see and what's selected always match.
  const scroller = useRef<HTMLDivElement | null>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const target = useRef<number | null>(null); // set while we're scrolling on purpose

  // Refs so the global listeners always see the latest values.
  const state = useRef({ started, i });
  state.current = { started, i };

  // Where to land: links from other pages say so in the URL (?view=home, ?view=projects&p=slug).
  // Otherwise restore what this tab was last looking at.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const view = q.get("view");
    const slugIdx = games.findIndex((g) => g.slug === q.get("p"));
    const saved = Number(store.get("lib:i"));
    if (view === "home") setStarted(false);
    else if (view === "projects") setStarted(true);
    else if (store.get("lib:started") === "1") setStarted(true);
    if (slugIdx >= 0) setI(slugIdx);
    else if (!Number.isNaN(saved) && saved < games.length) setI(saved);
    if (view) history.replaceState(null, "", "/");
  }, []);
  useEffect(() => { store.set("lib:i", String(i)); }, [i]);
  useEffect(() => { store.set("lib:started", started ? "1" : "0"); }, [started]);

  const centerOf = (idx: number) => {
    const el = cards.current[idx], row = scroller.current;
    return el && row ? el.offsetLeft + el.offsetWidth / 2 - row.clientWidth / 2 : 0;
  };

  // Scroll a card into the middle. Smooth for clicks and keys, instant when restoring.
  const goTo = useCallback((idx: number, smooth = true) => {
    const n = Math.max(0, Math.min(games.length - 1, idx));
    const row = scroller.current;
    setI(n);
    if (!row) return;
    target.current = n;
    row.scrollTo({ left: centerOf(n), behavior: smooth ? "smooth" : "auto" });
    window.clearTimeout((goTo as any).t);
    (goTo as any).t = window.setTimeout(() => (target.current = null), smooth ? 600 : 50);
  }, [games.length]);

  // When the row appears, jump straight to the remembered project.
  const attachRow = useCallback((node: HTMLDivElement | null) => {
    scroller.current = node;
    if (node) requestAnimationFrame(() => goTo(state.current.i, false));
  }, [goTo]);

  // While swiping or trackpad-scrolling, the centered card becomes the selected one.
  const onRowScroll = () => {
    const row = scroller.current;
    if (!row || target.current !== null) return;
    if ((onRowScroll as any).raf) return;
    (onRowScroll as any).raf = requestAnimationFrame(() => {
      (onRowScroll as any).raf = 0;
      const mid = row.scrollLeft + row.clientWidth / 2;
      let best = 0, bestDist = Infinity;
      cards.current.forEach((el, idx) => {
        if (!el) return;
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
        if (d < bestDist) { bestDist = d; best = idx; }
      });
      setI((p) => (p === best ? p : best));
    });
  };

  // Keep the selected card centered if the window changes size.
  useEffect(() => {
    const onResize = () => goTo(state.current.i, false);
    addEventListener("resize", onResize);
    return () => removeEventListener("resize", onResize);
  }, [goTo]);

  // ───── input: keyboard, wheel, touch, gamepad ─────
  useEffect(() => {
    const move = (d: number) => goTo(state.current.i + d);
    const open = () => {
      location.href = `/projects/${games[state.current.i].slug}`;
    };
    const start = () => setStarted(true);
    const back = () => setStarted(false);

    const onKey = (e: KeyboardEvent) => {
      // Let focused buttons and links handle their own Enter/Space
      const t = e.target as HTMLElement;
      if ((e.key === "Enter" || e.key === " ") && t.closest("button, a")) return;
      const { started } = state.current;
      if (!started) {
        if (["Enter", " ", "ArrowDown", "ArrowRight"].includes(e.key)) { e.preventDefault(); start(); }
        return;
      }
      if (e.key === "ArrowRight") move(1);
      else if (e.key === "ArrowLeft") move(-1);
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      else if (e.key === "Escape" || e.key === "Backspace") back();
    };

    // Sideways trackpad swipes scroll the row natively. A normal (vertical) mouse
    // wheel flick moves one card, so it can't fly through everything.
    let wheelLock = false;
    const onWheel = (e: WheelEvent) => {
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (state.current.started && sideways) return;
      const d = sideways ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 4 || wheelLock) return;
      wheelLock = true;
      setTimeout(() => (wheelLock = false), 380);
      if (!state.current.started) { if (d > 0) start(); return; }
      move(d > 0 ? 1 : -1);
    };

    // On the landing screen, swiping up opens the projects. In the library,
    // the row handles touch itself.
    let tx = 0, ty = 0;
    const onTouchStart = (e: TouchEvent) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; };
    const onTouchEnd = (e: TouchEvent) => {
      if (state.current.started) return;
      const dx = e.changedTouches[0].clientX - tx;
      const dy = e.changedTouches[0].clientY - ty;
      if (dy < -50 && Math.abs(dy) > Math.abs(dx)) start();
    };

    // Plug in an Xbox/PlayStation controller: D-pad or stick to browse, A to open, B to go back.
    let raf = 0;
    let prev: boolean[] = [];
    let stickReady = true;
    const poll = () => {
      const pad = navigator.getGamepads?.().find(Boolean);
      if (pad) {
        const pressed = (n: number) => !!pad.buttons[n]?.pressed && !prev[n];
        const x = pad.axes[0] ?? 0;
        if (!state.current.started) {
          if (pressed(0) || pressed(9)) start(); // A or Start
        } else {
          if (pressed(15)) move(1);
          if (pressed(14)) move(-1);
          if (pressed(0)) open();
          if (pressed(1)) back();
          if (stickReady && Math.abs(x) > 0.6) { move(x > 0 ? 1 : -1); stickReady = false; }
          if (Math.abs(x) < 0.3) stickReady = true;
        }
        prev = pad.buttons.map((b) => b.pressed);
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);

    addEventListener("keydown", onKey);
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("touchstart", onTouchStart, { passive: true });
    addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("keydown", onKey);
      removeEventListener("wheel", onWheel);
      removeEventListener("touchstart", onTouchStart);
      removeEventListener("touchend", onTouchEnd);
    };
  }, [games, goTo]);

  const g = games[i];
  const openCurrent = () => (location.href = `/projects/${g.slug}`);

  return (
    <>
    <motion.header
      className={`site-header${started ? " on-library" : ""}`}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: T.slow, ease: EASE, delay: 0.1 }}
    >
      <button className="brand" onClick={() => setStarted(false)} aria-label="Shan, home">
        <img className="brand-mark" src="/me-small.webp" alt="" width={32} height={32} />
        <span className="brand-name">Shan</span>
      </button>
      <nav className="site-links" aria-label="Main">
        <button className={!started ? "active" : ""} onClick={() => setStarted(false)}>Home</button>
        <button className={started ? "active" : ""} onClick={() => setStarted(true)}>Projects</button>
        <a href="/about">About</a>
        <a href="mailto:you@example.com">Contact</a>
      </nav>
    </motion.header>
    <AnimatePresence mode="wait">
      {!started ? (
        <motion.div
          key="title"
          className="landing"
          exit={{ opacity: 0, y: -32, transition: { duration: T.std, ease: EASE_EXIT } }}
        >
          <div className="landing-hero">
            <motion.h1
              className="wordmark"
              initial={{ opacity: 0, scale: 0.86, rotate: -10 }}
              animate={{ opacity: 1, scale: 1, rotate: -5 }}
              transition={{ duration: 0.7, ease: EASE_POP, delay: 0.15 }}
            >
              <span className="wm-small">shan's</span>
              <span className="wm-big">portfolio!</span>
            </motion.h1>
            <motion.p
              className="landing-intro"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: T.slow, ease: EASE, delay: 0.5 }}
            >
              CS student at CIIT in Quezon City. I design and build web apps, from accounting tools to book-discovery sites
            </motion.p>
            <motion.div
              className="landing-actions"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: T.slow, ease: EASE, delay: 0.58 }}
            >
              <button className="btn btn-primary" onClick={() => setStarted(true)}>
                View my projects
                <svg viewBox="0 0 24 24" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </button>
              <a className="btn btn-secondary" href="/about">About me</a>
            </motion.div>
          </div>

          <motion.button
            className="scroll-cue"
            onClick={() => setStarted(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: T.slow, ease: EASE, delay: 0.9 }}
          >
            <span className="cue-mouse">Scroll to browse</span>
            <span className="cue-touch">Swipe up to browse</span>
            <svg viewBox="0 0 24 24" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
          </motion.button>
        </motion.div>
      ) : (
        <motion.section
          key="library"
          className="library"
          initial="hidden"
          animate="show"
          exit={{ opacity: 0, transition: { duration: T.std, ease: EASE_EXIT } }}
          variants={stack}
        >
          <motion.div className="library-sky" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: T.slow, ease: EASE } } }} />
          <motion.div className="library-grass" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: T.slow, ease: EASE } } }} />

          <motion.div className="hero" variants={rise}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={g.slug}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: T.std, ease: EASE } }}
                exit={{ opacity: 0, transition: { duration: 0.1, ease: EASE_EXIT } }}
              >
                <h1>
                  {g.title}
                  <small>{g.version}</small>
                </h1>
                <p className="hero-summary">{g.summary}</p>
                <p className="hero-stack">
                  {[g.role, ...g.stack].filter(Boolean).join(" · ")}
                </p>
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <motion.div className="row-viewport" variants={rise}>
            <div className="row" ref={attachRow} onScroll={onRowScroll}>
              {games.map((game, idx) => {
                const active = idx === i;
                return (
                  <button
                    key={game.slug}
                    ref={(el) => { cards.current[idx] = el; }}
                    className={`card${active ? " active" : ""}`}
                    aria-label={active ? `Open ${game.title}` : `Show ${game.title}`}
                    onClick={() => (active ? openCurrent() : goTo(idx))}
                  >
                    <img src={game.cover} alt="" draggable={false} decoding="async" />
                    <span className="open-chip" aria-hidden>
                      View project
                      <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                    </span>
                  </button>
                );
              })}
            </div>

            <button className="row-arrow prev" aria-label="Previous project" disabled={i === 0} onClick={() => goTo(i - 1)}>
              <svg viewBox="0 0 24 24" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
            </button>
            <button className="row-arrow next" aria-label="Next project" disabled={i === games.length - 1} onClick={() => goTo(i + 1)}>
              <svg viewBox="0 0 24 24" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
            </button>
          </motion.div>

          <motion.div className="hints" variants={rise}>
            <button className="btn btn-primary" onClick={openCurrent}>
              View project
              <svg viewBox="0 0 24 24" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
            <div className="dots" role="tablist" aria-label="Projects">
              {games.map((game, idx) => (
                <button
                  key={game.slug}
                  role="tab"
                  aria-selected={idx === i}
                  aria-label={game.title}
                  className={idx === i ? "dot active" : "dot"}
                  onClick={() => goTo(idx)}
                />
              ))}
              <span className="dots-count">{i + 1} of {games.length}</span>
            </div>
            <p className="nav-hint">
              <span className="hint-mouse">Use <kbd>←</kbd> <kbd>→</kbd>, scroll, or click a project</span>
              <span className="hint-touch">Swipe or tap a project</span>
            </p>
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
    </>
  );
}

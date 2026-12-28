import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import RainyKeyboard from "../components/keyboard/Keyboard";
import TypingArea from "../components/TypingArea";

const INTRO_SEEN_KEY = "devtype_intro_seen";
const INTRO_SEQUENCE = [
  { char: "D", code: "KeyD", gap: 38 },
  { char: "E", code: "KeyE", gap: 26 },
  { char: "V", code: "KeyV", gap: 68 },
  { char: " ", code: "Space", gap: 58 },
  { char: "T", code: "KeyT", gap: 34 },
  { char: "Y", code: "KeyY", gap: 46 },
  { char: "P", code: "KeyP", gap: 28 },
  { char: "E", code: "KeyE", gap: 0 },
];

const BOOT_LINES_FULL = [
  { text: "loading words", delay: 0 },
  { text: "calibrating keys", delay: 290 },
  { text: "ready_", delay: 580 },
];

const BOOT_LINES_SHORT = [{ text: "ready_", delay: 0 }];

const DEFAULT_LANGUAGE = "js";
const DEFAULT_DIFFICULTY = "easy";

function hasSeenIntro() {
  try {
    return window.localStorage.getItem(INTRO_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen() {
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
}

function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Home() {
  const navigate = useNavigate();

  // idle -> fading -> typing -> pause -> boot -> reveal -> ready
  // (reduced motion: idle -> reduced-fade -> ready)
  const [phase, setPhase] = useState("idle");
  const [typedText, setTypedText] = useState("");
  const [autoKey, setAutoKey] = useState(null);
  const [bootLines, setBootLines] = useState([]);
  const [isShortBoot, setIsShortBoot] = useState(false);
  const [nextChar, setNextChar] = useState(undefined);
  const [virtualKey, setVirtualKey] = useState(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const timersRef = useRef([]);
  const virtualSeqRef = useRef(0);
  const ignoreSkipUntilRef = useRef(0);
  const titleRef = useRef(null);
  const kbRef = useRef(null);
  const flipSnapshotRef = useRef(null);
  const isIntroActiveRef = useRef(false);

  const isIntroActive = phase !== "idle" && phase !== "ready";
  isIntroActiveRef.current = isIntroActive;
  const showGameLayout = phase === "reveal" || phase === "ready";
  const showTypingArea = phase === "reveal" || phase === "ready";

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn, ms) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const captureFlipSnapshot = useCallback(() => {
    const titleEl = titleRef.current;
    const kbEl = kbRef.current;
    if (!titleEl || !kbEl) {
      flipSnapshotRef.current = null;
      return;
    }
    flipSnapshotRef.current = {
      title: titleEl.getBoundingClientRect(),
      kb: kbEl.getBoundingClientRect(),
    };
  }, []);

  const skipToGame = useCallback(() => {
    clearTimers();
    markIntroSeen();
    flipSnapshotRef.current = null;
    setAutoKey(null);
    setBootLines([]);
    setTypedText("DEV TYPE");
    setPhase("ready");
  }, [clearTimers]);

  // Run FLIP glide/slide when transitioning from boot -> reveal
  useLayoutEffect(() => {
    if (phase !== "reveal" || !flipSnapshotRef.current) return;

    const snapshot = flipSnapshotRef.current;
    flipSnapshotRef.current = null;
    const titleEl = titleRef.current;
    const kbEl = kbRef.current;

    const animateElement = (el, prevRect, scaleFrom = false) => {
      if (!el || !prevRect) return;
      const nextRect = el.getBoundingClientRect();
      const dx = prevRect.left + prevRect.width / 2 - (nextRect.left + nextRect.width / 2);
      const dy = prevRect.top + prevRect.height / 2 - (nextRect.top + nextRect.height / 2);
      const scale =
        scaleFrom && nextRect.height > 0
          ? Math.max(0.75, Math.min(2.6, prevRect.height / nextRect.height))
          : 1;

      el.style.transition = "none";
      el.style.transformOrigin = "center center";
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
      // Force layout before starting the glide transition
      el.getBoundingClientRect();
      el.style.transition = "transform 440ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = "translate3d(0, 0, 0) scale(1)";

      schedule(() => {
        el.style.transition = "";
        el.style.transform = "";
        el.style.transformOrigin = "";
      }, 460);
    };

    animateElement(titleEl, snapshot.title, true);
    animateElement(kbEl, snapshot.kb, false);
  }, [phase, schedule]);

  // Cleanup timers on unmount
  useEffect(() => clearTimers, [clearTimers]);

  // Skip on any keydown during intro (capture phase prevents leakage to TypingArea)
  useEffect(() => {
    if (!isIntroActive) return;

    const handleKeyDown = (e) => {
      if (!isIntroActiveRef.current) return;
      if (performance.now() < ignoreSkipUntilRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      skipToGame();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isIntroActive, skipToGame]);

  const startIntro = (e) => {
    if (phase !== "idle") return;
    e.stopPropagation();
    clearTimers();
    ignoreSkipUntilRef.current = performance.now() + 90;

    if (prefersReducedMotion()) {
      setPhase("reduced-fade");
      schedule(() => {
        markIntroSeen();
        setTypedText("DEV TYPE");
        setBootLines([]);
        setAutoKey(null);
        setPhase("ready");
      }, 240);
      return;
    }

    const shortBoot = hasSeenIntro();
    setIsShortBoot(shortBoot);
    setTypedText("");
    setBootLines([]);
    setAutoKey(null);
    setPhase("fading");

    // Step 1: disable & fade out button (and hero subtitle/title)
    let cursor = 190;

    // Step 2: keyboard auto-types "DEV TYPE" with slight human timing variance
    schedule(() => setPhase("typing"), cursor);
    let built = "";
    INTRO_SEQUENCE.forEach(({ char, code, gap }) => {
      const hold = 62 + Math.floor(Math.random() * 24);
      const jitter = gap > 0 ? Math.floor(Math.random() * 28) - 10 : 0;
      const pressAt = cursor;
      built += char;
      const nextText = built;

      schedule(() => {
        setAutoKey(code);
        setTypedText(nextText);
      }, pressAt);

      schedule(() => {
        setAutoKey(null);
      }, pressAt + hold);

      cursor = pressAt + hold + Math.max(18, gap + jitter);
    });

    // Step 3: short pause, then press Enter if present
    schedule(() => setPhase("pause"), cursor);
    cursor += 170;

    const hasEnterKey = Boolean(
      kbRef.current?.querySelector('button[aria-label="Enter"]')
    );
    if (hasEnterKey) {
      const enterAt = cursor;
      schedule(() => setAutoKey("Enter"), enterAt);
      schedule(() => setAutoKey(null), enterAt + 115);
      cursor = enterAt + 175;
    }

    // Step 4: terminal boot sequence (~0.9s first visit, ~0.36s after first visit)
    const lines = shortBoot ? BOOT_LINES_SHORT : BOOT_LINES_FULL;
    const bootDuration = shortBoot ? 360 : 900;
    const bootStart = cursor;

    schedule(() => {
      setPhase("boot");
      markIntroSeen();
    }, bootStart);

    lines.forEach(({ text, delay }) => {
      schedule(() => {
        setBootLines((prev) => [...prev, text]);
      }, bootStart + delay);
    });

    // Step 5: clear boot lines, glide "DEV TYPE" up, slide keyboard down, fade in typing area
    const revealAt = bootStart + bootDuration;
    schedule(() => {
      captureFlipSnapshot();
      setBootLines([]);
      setPhase("reveal");
    }, revealAt);

    schedule(() => {
      setPhase("ready");
    }, revealAt + 450);
  };

  const handleStageClick = (e) => {
    if (isIntroActive) {
      if (performance.now() < ignoreSkipUntilRef.current) return;
      skipToGame();
      return;
    }
    if (phase === "ready" && !e.target.closest("a, button")) {
      setFocusTrigger((n) => n + 1);
    }
  };

  const handleVirtualKey = useCallback((ch) => {
    virtualSeqRef.current += 1;
    setVirtualKey({ char: ch, seq: virtualSeqRef.current });
    setFocusTrigger((n) => n + 1);
  }, []);

  const handleComplete = useCallback(
    (metrics) => {
      navigate("/result", {
        state: {
          wpm: metrics.wpm,
          accuracy: metrics.accuracy,
          timeTaken: metrics.timeTaken,
          language: DEFAULT_LANGUAGE,
          difficulty: DEFAULT_DIFFICULTY,
        },
        replace: true,
      });
    },
    [navigate]
  );

  const stageClasses = [
    "home-container",
    `home-phase-${phase}`,
    showGameLayout && "home-game-layout",
    isIntroActive && "home-intro-active",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={stageClasses} onClick={handleStageClick}>
      <div className="home-text-center">
        {/* Hero / Typed Title / Top Logo */}
        <div
          className={`home-logo-slot${showGameLayout ? " is-logo" : ""}`}
        >
          <h1
            ref={titleRef}
            className={[
              "home-title",
              phase === "fading" && "is-fading-out",
              (phase === "typing" || phase === "pause" || phase === "boot") &&
                "is-typing-display",
              showGameLayout && "is-top-logo",
              phase === "reduced-fade" && "is-reduced-fading",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-label="Dev Type"
          >
            {phase === "idle" || phase === "fading" || phase === "reduced-fade" ? (
              "Dev Type"
            ) : (
              <>
                <span className="intro-typed-text">
                  {typedText.replace(/ /g, "\u00A0")}
                </span>
                {(phase === "typing" || phase === "pause") && (
                  <span className="intro-caret" aria-hidden="true" />
                )}
              </>
            )}
          </h1>

          {showGameLayout && (
            <Link
              to="/practice"
              className={`home-practice-link${phase === "ready" ? " is-visible" : ""}`}
              tabIndex={phase === "ready" ? 0 : -1}
              aria-hidden={phase !== "ready"}
            >
              Languages &rarr;
            </Link>
          )}
        </div>

        {/* Landing subtitle + Start button (fade out on click) */}
        {(phase === "idle" || phase === "fading" || phase === "reduced-fade") && (
          <div
            className={`home-hero-controls${
              phase === "fading" || phase === "reduced-fade" ? " is-hidden" : ""
            }`}
          >
            <p className="home-subtitle">
              Boost your Typing with a FUN game!
            </p>
            <button
              type="button"
              className="start-button"
              onClick={startIntro}
              disabled={phase !== "idle"}
            >
              START PLAYING &rarr;
            </button>
          </div>
        )}

        {/* Terminal boot lines (between typed "DEV TYPE" and keyboard) */}
        {phase === "boot" && (
          <div
            className={`intro-boot-terminal${isShortBoot ? " is-short" : ""}`}
            aria-live="polite"
          >
            {bootLines.map((line, i) => {
              const isReady = line.startsWith("ready");
              return (
                <div
                  key={`${line}-${i}`}
                  className={`intro-boot-line${isReady ? " is-ready" : ""}`}
                >
                  <span className="intro-boot-prompt">&gt;</span>{" "}
                  {isReady ? (
                    <>
                      ready
                      <span className="intro-boot-cursor">_</span>
                    </>
                  ) : (
                    line
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Typing area fades in between the top logo and bottom keyboard */}
        {showTypingArea && (
          <div
            className={`home-typing-slot${
              phase === "reveal" || phase === "ready" ? " is-visible" : ""
            }`}
          >
            <TypingArea
              language={DEFAULT_LANGUAGE}
              difficulty={DEFAULT_DIFFICULTY}
              onComplete={handleComplete}
              inputEnabled={phase === "ready"}
              onNextChar={setNextChar}
              virtualKey={virtualKey}
              focusTrigger={focusTrigger}
              compact
            />
          </div>
        )}

        {/* Existing RainyKeyboard reused throughout the intro and live game */}
        <div
          ref={kbRef}
          className={[
            "home-keyboard-wrapper",
            phase === "reduced-fade" && "is-reduced-fading",
            showGameLayout && "is-bottom-docked",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <RainyKeyboard
            nextChar={phase === "ready" ? nextChar : undefined}
            onKey={phase === "ready" ? handleVirtualKey : undefined}
            autoKey={isIntroActive ? autoKey : null}
            interactive={!isIntroActive}
          />
        </div>

        {/* Subtle skip cue during active intro */}
        {isIntroActive && phase !== "reduced-fade" && (
          <div className="intro-skip-hint">press any key or tap to skip</div>
        )}
      </div>
    </div>
  );
}

export default Home;

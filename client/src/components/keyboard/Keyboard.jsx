import { useEffect, useRef, useState } from "react";
import "./Keyboard.css";
import useKeySound from "./useKeySound";

// Each key: [event.code, label, character, shifted character, width in units]
const chars = (codes, plain, shifted) =>
  codes.map((c, i) => [c, plain[i].toUpperCase(), plain[i], shifted[i], 1]);
const letters = (s) => chars([...s].map((c) => "Key" + c), s.toLowerCase(), s);
const mod = (code, label, u, ch) => [code, label, ch, ch, u];

const ROWS = [
  [...chars(["Backquote", ..."1234567890".split("").map((d) => "Digit" + d), "Minus", "Equal"],
    "`1234567890-=", "~!@#$%^&*()_+"), mod("Backspace", "Back", 2)],
  [mod("Tab", "Tab", 1.5, "\t"), ...letters("QWERTYUIOP"),
  ...chars(["BracketLeft", "BracketRight"], "[]", "{}"), ["Backslash", "\\", "\\", "|", 1.5]],
  [mod("CapsLock", "Caps", 1.75), ...letters("ASDFGHJKL"),
  ...chars(["Semicolon", "Quote"], ";'", ':"'), mod("Enter", "Enter", 2.25, "\n")],
  [mod("ShiftLeft", "Shift", 2.25), ...letters("ZXCVBNM"),
  ...chars(["Comma", "Period", "Slash"], ",./", "<>?"), mod("ShiftRight", "Shift", 2.75)],
  [mod("ControlLeft", "Ctrl", 1.25), mod("MetaLeft", "Win", 1.25), mod("AltLeft", "Alt", 1.25),
  mod("Space", "", 6.25, " "), mod("AltRight", "Alt", 1.25), mod("Fn", "Fn", 1.25),
  mod("ContextMenu", "Menu", 1.25), mod("ControlRight", "Ctrl", 1.25)],
];

export default function RainyKeyboard({
  nextChar,
  onKey,
  autoKey = null,
  interactive = true,
}) {
  const [down, setDown] = useState({}); // code -> "hit" | "miss"
  const expected = useRef(nextChar);
  expected.current = nextChar;
  const playKeySound = useKeySound();

  useEffect(() => {
    if (!autoKey) return;
    playKeySound();
  }, [autoKey, playKeySound]);

  useEffect(() => {
    if (!interactive) {
      setDown({});
      return;
    }
    const press = (e) => {
      if (!e.repeat) playKeySound();
      const want = expected.current;
      const typed = e.key === "Enter" ? "\n" : e.key === "Tab" ? "\t" : e.key;
      const miss = want && typed.length === 1 && typed !== want;
      setDown((d) => ({ ...d, [e.code]: miss ? "miss" : "hit" }));
    };
    const release = (e) => {
      setDown(({ [e.code]: _, ...rest }) => rest);
    };
    const clear = () => setDown({});
    // Capture phase: runs before your game moves on to the next character
    window.addEventListener("keydown", press, true);
    window.addEventListener("keyup", release, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", press, true);
      window.removeEventListener("keyup", release, true);
      window.removeEventListener("blur", clear);
      setDown({});
    };
  }, [interactive, playKeySound]);

  const releasePointerKey = (code) => {
    setDown(({ [code]: _, ...rest }) => rest);
  };

  return (
    <div className="rk">
      {ROWS.map((row, i) => (
        <div className="rk-row" key={i}>
          {row.map(([code, label, ch, shifted, u]) => {
            const next =
              interactive && nextChar && (nextChar === ch || nextChar === shifted);
            const isMod = label.length > 1;
            const keyState = autoKey === code ? "hit" : down[code];
            return (
              <button
                key={code}
                type="button"
                tabIndex={-1}
                aria-label={label || "Space"}
                className={["rk-key", isMod && "mod", next && "next", keyState]
                  .filter(Boolean).join(" ")}
                style={{ "--u": u }}
                onPointerDown={(e) => {
                  e.preventDefault(); // keeps focus on your typing input
                  if (!interactive) return;
                  playKeySound();
                  const miss =
                    nextChar && ch && ch.length === 1 && ch !== nextChar;
                  setDown((d) => ({ ...d, [code]: miss ? "miss" : "hit" }));
                  if (ch) onKey?.(ch);
                  else if (code === "Backspace") onKey?.("Backspace");
                }}
                onPointerUp={() => releasePointerKey(code)}
                onPointerCancel={() => releasePointerKey(code)}
                onPointerLeave={() => releasePointerKey(code)}
              >
                {label}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
import React, { useEffect, useRef, useState } from "react";
import { Palette, Check } from "lucide-react";

const THEMES = [
  { id: "dusk", label: "Dusk", swatch: "#8b7bff", bg: "#241e3d" },
  { id: "midnight", label: "Midnight", swatch: "#4d9bff", bg: "#0f1a2e" },
  { id: "forest", label: "Forest", swatch: "#34c98a", bg: "#16231c" },
  { id: "rose", label: "Rose", swatch: "#ff6fa5", bg: "#2b1822" },
  { id: "light", label: "Light", swatch: "#8b7bff", bg: "#e9e4fb" },
];

export default function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState("dusk");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, []);

  const choose = (id: string) => {
    setTheme(id);
    document.documentElement.setAttribute("data-theme", id);
    try {
      localStorage.setItem("chatu-theme", id);
    } catch {}
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setTheme(document.documentElement.getAttribute("data-theme") || "dusk");
          setOpen((o) => !o);
        }}
        aria-label="Change color scheme"
        title="Color scheme"
        className="p-2.5 btn-soft touch-manipulation"
      >
        <Palette className="w-4 h-4 text-[var(--purple)]" />
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-3 w-52 p-3 clay !rounded-[1.4rem] z-40 pop-in">
          <h3 className="text-xs font-bold text-[var(--ink-soft)] uppercase tracking-wider mb-2 px-1">
            Color scheme
          </h3>
          <ul className="space-y-1.5">
            {THEMES.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => choose(t.id)}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold text-[var(--ink)] touch-manipulation ${
                    theme === t.id ? "field" : "hover:bg-white/5"
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full shrink-0 border-2 border-[var(--rim)] flex items-center justify-center"
                    style={{ background: `linear-gradient(135deg, ${t.bg} 50%, ${t.swatch} 50%)` }}
                  />
                  <span className="flex-1 text-left">{t.label}</span>
                  {theme === t.id && <Check className="w-4 h-4 text-[var(--purple)]" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

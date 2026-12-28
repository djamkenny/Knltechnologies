import { useEffect, useState } from "react";

const STORAGE_KEY = "oasis-theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    const isDark = stored === "dark";
    setDark(isDark);
    setReady(true);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      aria-pressed={dark}
      className="tabular flex items-center gap-2 border border-border px-2 py-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
    >
      <span
        className={`h-3 w-6 border border-border ${ready && dark ? "bg-primary/70" : "bg-muted"} relative`}
      >
        <span
          className={`absolute top-[1px] h-[9px] w-[9px] bg-foreground transition-all ${
            ready && dark ? "left-[13px]" : "left-[1px]"
          }`}
        />
      </span>
      {ready && dark ? "Dark" : "Light"}
    </button>
  );
}

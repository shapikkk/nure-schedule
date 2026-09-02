import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "theme";

/** Kept in sync with the pre-paint script in index.html. */
const BAR_COLOR: Record<Theme, string> = {
  light: "#fafafa", // zinc-50
  dark: "#09090b", // zinc-950
};

const readInitial = (): Theme => {
  if (typeof window === "undefined") return "dark";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
};

/**
 * Drives the `dark` class on <html> rather than a wrapper <div>, so `dark:`
 * variants reach <body> too. Without that the body keeps its light background
 * and shows through as white bars wherever the app shell doesn't cover the
 * viewport (mobile URL-bar collapse, overscroll bounce).
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readInitial);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    // Clears the inline value the pre-paint script sets, handing control back
    // to the --app-bg custom property.
    root.style.backgroundColor = "";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR_COLOR[theme]);
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  return { theme, toggleTheme };
}

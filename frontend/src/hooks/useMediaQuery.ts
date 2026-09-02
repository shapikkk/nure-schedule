import { useSyncExternalStore } from "react";

export function useMediaQuery(query: string) {
  const subscribe = (onChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  };
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Matches Tailwind's `md:` breakpoint — the desktop board starts here. */
export const useIsDesktop = () => useMediaQuery("(min-width: 768px)");

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const EXIT_MS = 220;
/** Past this many pixels (or a decisive flick) the drag becomes a dismissal. */
const DISMISS_PX = 90;
const DISMISS_VELOCITY = 0.5;
const INTERACTIVE = "button, a, input, select, textarea, [role='button']";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  /** Pinned to the bottom of the sheet, outside the scrolling body. */
  footer?: React.ReactNode;
  className?: string;
};

/**
 * Bottom sheet on phones, centered dialog from `sm:` up. Deliberately not a
 * native <select>/<dialog>: those give us the OS picker chrome we're trying to
 * get away from, and neither can be styled to match the app.
 */
export function Sheet({ open, onClose, title, children, footer, className }: SheetProps) {
  const [mounted, setMounted] = React.useState(open);
  const [visible, setVisible] = React.useState(false);
  const [dragY, setDragY] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ startY: number; startTime: number } | null>(null);
  const onCloseRef = React.useRef(onClose);

  React.useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  // Mount first, flip to visible on the next frame so the entry transition runs.
  React.useEffect(() => {
    if (open) {
      setMounted(true);
      setDragY(0);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    const id = setTimeout(() => setMounted(false), EXIT_MS);
    return () => clearTimeout(id);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;

    // Hand focus to the sheet and give it back to whatever opened it, so
    // keyboard and screen-reader users aren't left behind on the page.
    const opener = document.activeElement as HTMLElement | null;
    const focusTimer = setTimeout(() => {
      const target = panelRef.current?.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      (target ?? panelRef.current)?.focus({ preventScroll: true });
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    const { overflow, paddingRight } = document.body.style;
    // Compensate for the scrollbar we're about to remove, or desktop shifts.
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest(INTERACTIVE)) return;
    drag.current = { startY: e.clientY, startTime: performance.now() };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    // Downward only — dragging up shouldn't peel the sheet off the bottom edge.
    setDragY(Math.max(0, e.clientY - drag.current.startY));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const distance = e.clientY - drag.current.startY;
    const velocity = distance / Math.max(1, performance.now() - drag.current.startTime);
    drag.current = null;
    setDragging(false);
    if (distance > DISMISS_PX || velocity > DISMISS_VELOCITY) onClose();
    else setDragY(0);
  };

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <div
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-zinc-950/40 backdrop-blur-sm transition-opacity duration-200 dark:bg-zinc-950/60",
          visible ? "opacity-100" : "opacity-0",
        )}
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined }}
        className={cn(
          "absolute inset-x-0 bottom-0 flex max-h-[88svh] flex-col",
          "rounded-t-[1.75rem] border-t border-zinc-200/80 bg-white shadow-2xl",
          "dark:border-zinc-800 dark:bg-zinc-900",
          // From sm: up it stops being a sheet and becomes a centered dialog.
          "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[min(26rem,calc(100vw-2rem))] sm:max-h-[80vh]",
          "sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border",
          !dragging && "transition-transform duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
          visible ? "translate-y-0 sm:scale-100 sm:opacity-100" : "translate-y-full sm:translate-y-[-46%] sm:scale-95 sm:opacity-0",
          "sm:transition-all",
          className,
        )}
      >
        {/* The whole header is the drag target, not just the 4mm pill. */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="shrink-0 cursor-grab touch-none pt-3 pb-1 active:cursor-grabbing sm:cursor-default"
        >
          <div className="mx-auto h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700 sm:hidden" />
          {title && (
            <h2 className="px-5 pt-3 pb-1 text-[17px] font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {title}
            </h2>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">{children}</div>

        {footer && (
          <div className="shrink-0 border-t border-zinc-100 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-zinc-800">
            {footer}
          </div>
        )}
        {!footer && <div className="shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]" />}
      </div>
    </div>,
    document.body,
  );
}

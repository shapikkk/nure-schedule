import * as React from "react";
import { createPortal } from "react-dom";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

const EXIT_MS = 220;
const DISMISS_PX = 90;
const DISMISS_VELOCITY = 0.5;
const INTERACTIVE = "button, a, input, select, textarea, [role='button'], [role='tab']";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  subheader?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "auto" | "tall";
  initialFocus?: React.RefObject<HTMLElement | null>;
  className?: string;
};

export function Sheet({
  open,
  onClose,
  title,
  children,
  subheader,
  footer,
  size = "auto",
  initialFocus,
  className,
}: SheetProps) {
  const [mounted, setMounted] = React.useState(open);
  const [visible, setVisible] = React.useState(false);
  const [dragY, setDragY] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const [chrome, setChrome] = React.useState(0);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const topRef = React.useRef<HTMLDivElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ startY: number; startTime: number } | null>(null);
  const onCloseRef = React.useRef(onClose);
  const initialFocusRef = React.useRef(initialFocus);

  React.useLayoutEffect(() => {
    onCloseRef.current = onClose;
    initialFocusRef.current = initialFocus;
  });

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

  React.useLayoutEffect(() => {
    if (!mounted) return;
    const measure = () =>
      setChrome((topRef.current?.offsetHeight ?? 0) + (bottomRef.current?.offsetHeight ?? 0));
    measure();
    const observer = new ResizeObserver(measure);
    if (topRef.current) observer.observe(topRef.current);
    if (bottomRef.current) observer.observe(bottomRef.current);
    return () => observer.disconnect();
  }, [mounted, footer]);

  React.useEffect(() => {
    if (!open) return;

    const opener = document.activeElement as HTMLElement | null;
    const focusTimer = setTimeout(() => {
      const preferred = initialFocusRef.current?.current;
      const target =
        preferred ??
        panelRef.current?.querySelector<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
      (target ?? panelRef.current)?.focus({ preventScroll: true });
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    const { overflow, paddingRight } = document.body.style;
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

  const bodyHeight = `calc(var(--sheet-max) - ${chrome}px)`;

  return createPortal(
    <div
      className="fixed inset-0 z-[100]"
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === "string" ? title : undefined}
    >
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
          "absolute inset-x-0 bottom-0 flex flex-col outline-none [--sheet-max:calc(100svh-max(1.5rem,env(safe-area-inset-top)))]",
          size === "tall" ? "h-[var(--sheet-max)]" : "max-h-[var(--sheet-max)]",
          "rounded-t-[1.75rem] border-t border-zinc-200/80 bg-white shadow-2xl",
          "dark:border-zinc-800 dark:bg-zinc-900",
          "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border",
          size === "tall"
            ? "sm:w-[min(36rem,calc(100vw-2rem))] sm:[--sheet-max:min(44rem,85vh)]"
            : "sm:w-[min(26rem,calc(100vw-2rem))] sm:[--sheet-max:85vh]",
          !dragging && "transition-transform duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
          visible
            ? "translate-y-0 sm:scale-100 sm:opacity-100"
            : "translate-y-full sm:translate-y-[-46%] sm:scale-95 sm:opacity-0",
          "sm:transition-all",
          className,
        )}
      >
        <div ref={topRef} className="shrink-0">
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="cursor-grab touch-none pt-3 pb-1 active:cursor-grabbing sm:cursor-default sm:pt-4"
          >
            <div className="mx-auto h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden dark:bg-zinc-700" />
            {title && (
              <h2 className="px-5 pt-3 pb-1 text-[17px] font-bold tracking-tight text-zinc-900 sm:pt-0 dark:text-zinc-50">
                {title}
              </h2>
            )}
          </div>
          {subheader}
        </div>

        <ScrollArea
          className="min-h-0"
          style={{ "--sheet-body": bodyHeight, height: size === "tall" ? bodyHeight : undefined } as React.CSSProperties}
          viewportClassName="max-h-[var(--sheet-body)] overscroll-contain [&>div]:!block"
        >
          <div className="px-2 pb-2">{children}</div>
        </ScrollArea>

        <div ref={bottomRef} className="shrink-0">
          {footer ? (
            <div className="border-t border-zinc-100 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-zinc-800">
              {footer}
            </div>
          ) : (
            <div className="pb-[max(0.75rem,env(safe-area-inset-bottom))]" />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

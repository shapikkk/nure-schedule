import * as React from "react";
import { cn } from "@/lib/utils";
import { formatWeekdayShort, isSameDay, startOfDay } from "@/lib/date";

type Props = {
  dates: Date[];
  activeIndex: number;
  onSelect: (index: number) => void;
  /** Drives the density dots under each pill. */
  countFor: (date: Date) => number;
};

export function WeekStrip({ dates, activeIndex, onSelect, countFor }: Props) {
  const today = React.useMemo(() => startOfDay(new Date()), []);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const itemRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  // Follow the pager: keep the active pill on screen when it changes.
  React.useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [activeIndex]);

  return (
    <div
      ref={scrollerRef}
      className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto px-3 pb-1"
      role="tablist"
      aria-label="Дні"
    >
      {dates.map((date, i) => {
        const active = i === activeIndex;
        const isToday = isSameDay(date, today);
        const count = countFor(date);

        return (
          <button
            key={date.getTime()}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(i)}
            className={cn(
              "flex min-w-[3.25rem] flex-1 shrink-0 snap-center flex-col items-center gap-0.5 rounded-2xl px-2 py-2 transition-colors duration-200",
              active
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-500 active:bg-zinc-200/70 dark:text-zinc-400 dark:active:bg-zinc-800",
            )}
          >
            <span
              className={cn(
                "text-[10px] font-bold tracking-widest uppercase",
                active ? "opacity-70" : isToday ? "text-blue-500 dark:text-blue-400" : "opacity-80",
              )}
            >
              {formatWeekdayShort(date)}
            </span>
            <span
              className={cn(
                "text-[17px] leading-none font-bold tabular-nums",
                !active && isToday && "text-blue-600 dark:text-blue-400",
                !active && !isToday && "text-zinc-800 dark:text-zinc-200",
              )}
            >
              {date.getDate()}
            </span>
            {/* Up to three dots, then a bar — enough to read "busy" at a glance. */}
            <span className="mt-0.5 flex h-1 items-center gap-[3px]">
              {count > 3 ? (
                <span
                  className={cn(
                    "h-1 w-5 rounded-full",
                    active ? "bg-white/70 dark:bg-zinc-900/70" : "bg-zinc-300 dark:bg-zinc-600",
                  )}
                />
              ) : (
                Array.from({ length: count }).map((_, d) => (
                  <span
                    key={d}
                    className={cn(
                      "size-1 rounded-full",
                      active ? "bg-white/70 dark:bg-zinc-900/70" : "bg-zinc-300 dark:bg-zinc-600",
                    )}
                  />
                ))
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

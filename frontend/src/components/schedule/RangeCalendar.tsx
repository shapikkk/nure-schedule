import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  WEEKDAY_INITIALS,
  addDays,
  addMonths,
  formatMonthYear,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "@/lib/date";

export type DraftRange = { start: Date; end: Date | null };

type Preset = { label: string; build: () => DraftRange };

const PRESETS: Preset[] = [
  {
    label: "7 днів",
    build: () => ({ start: startOfDay(new Date()), end: addDays(new Date(), 6) }),
  },
  {
    label: "2 тижні",
    build: () => ({ start: startOfWeek(new Date()), end: addDays(startOfWeek(new Date()), 13) }),
  },
  {
    label: "Місяць",
    build: () => {
      const first = startOfMonth(new Date());
      return { start: first, end: addDays(addMonths(first, 1), -1) };
    },
  },
  {
    label: "Наст. місяць",
    build: () => {
      const first = addMonths(startOfMonth(new Date()), 1);
      return { start: first, end: addDays(addMonths(first, 1), -1) };
    },
  },
];

/** Six Monday-first rows, so the grid never reflows between months. */
const monthGrid = (month: Date) => {
  const first = startOfWeek(startOfMonth(month));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
};

type Props = {
  value: DraftRange;
  onChange: (next: DraftRange) => void;
};

export function RangeCalendar({ value, onChange }: Props) {
  const [month, setMonth] = React.useState(() => startOfMonth(value.start));
  const [hovered, setHovered] = React.useState<Date | null>(null);
  const today = React.useMemo(() => startOfDay(new Date()), []);

  const applyPreset = (preset: Preset) => {
    const next = preset.build();
    onChange(next);
    setMonth(startOfMonth(next.start));
  };

  const selectDay = (day: Date) => {
    // A completed range restarts; an open one closes (or moves the start back).
    if (!value.end && day >= value.start) onChange({ start: value.start, end: day });
    else onChange({ start: day, end: null });
  };

  // While only the start is picked, preview the range under the cursor.
  const end = value.end ?? (hovered && hovered > value.start ? hovered : null);

  return (
    <div className="px-3 pb-1">
      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => applyPreset(preset)}
            className="rounded-full bg-zinc-100 px-3.5 py-2 text-[13px] font-semibold text-zinc-700 transition-colors active:bg-zinc-200 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          aria-label="Попередній місяць"
          onClick={() => setMonth(addMonths(month, -1))}
          className="flex size-9 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 active:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          <ChevronLeft className="size-5" />
        </button>
        <span className="text-[15px] font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          {formatMonthYear(month)}
        </span>
        <button
          type="button"
          aria-label="Наступний місяць"
          onClick={() => setMonth(addMonths(month, 1))}
          className="flex size-9 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 active:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7">
        {WEEKDAY_INITIALS.map((name) => (
          <div
            key={name}
            className="py-1 text-center text-[11px] font-bold tracking-wider text-zinc-400 uppercase dark:text-zinc-500"
          >
            {name}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7" onPointerLeave={() => setHovered(null)}>
        {monthGrid(month).map((day) => {
          const outside = day.getMonth() !== month.getMonth();
          const isStart = isSameDay(day, value.start);
          const isEnd = end ? isSameDay(day, end) : false;
          const inside = !!end && day > value.start && day < end;
          const edge = isStart || isEnd;

          return (
            <div
              key={day.getTime()}
              className={cn(
                "relative flex justify-center py-0.5",
                // The connecting band lives on the wrapper so it can bleed
                // edge-to-edge between cells without gaps.
                (inside || (edge && !!end && !isSameDay(value.start, end))) &&
                  "before:absolute before:inset-y-0.5 before:bg-zinc-900/10 dark:before:bg-zinc-100/10",
                inside && "before:inset-x-0",
                edge && !!end && !isSameDay(value.start, end) && isStart && "before:inset-x-0 before:left-1/2",
                edge && !!end && !isSameDay(value.start, end) && isEnd && "before:inset-x-0 before:right-1/2",
              )}
            >
              <button
                type="button"
                onClick={() => selectDay(day)}
                onPointerEnter={() => setHovered(day)}
                className={cn(
                  "relative z-10 flex size-10 items-center justify-center rounded-full text-[14px] font-semibold transition-colors",
                  // A day from an adjacent month still reads normally once it's
                // inside the range -- greying it out hides half a spanning range.
                outside && !inside && !edge
                  ? "text-zinc-300 dark:text-zinc-700"
                  : outside
                    ? "text-zinc-500 dark:text-zinc-400"
                    : "text-zinc-700 dark:text-zinc-200",
                  !edge && "hover:bg-zinc-100 dark:hover:bg-zinc-800",
                  edge && "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900",
                  !edge && isSameDay(day, today) && "text-blue-600 dark:text-blue-400",
                )}
              >
                {day.getDate()}
                {isSameDay(day, today) && (
                  <span
                    className={cn(
                      "absolute bottom-1.5 size-1 rounded-full",
                      edge ? "bg-white dark:bg-zinc-900" : "bg-blue-500",
                    )}
                  />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

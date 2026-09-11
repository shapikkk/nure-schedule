import { CalendarOff } from "lucide-react";
import type { Lesson } from "@/app/api/schedule";
import { cn } from "@/lib/utils";
import { formatDayMonth, formatWeekdayLong, formatWeekdayShort, isSameDay, startOfDay } from "@/lib/date";
import { LessonCard, LessonCardSkeleton } from "./LessonCard";
import type { SubjectInfo } from "./legend";

type Props = {
  date: Date;
  lessons: Lesson[];
  nowMinutes: number | null;
  /** `page` fills a phone screen; `column` is one lane of the desktop board. */
  variant: "page" | "column";
  /** Abbreviation -> full course, built once from the legend. */
  subjects?: Record<string, SubjectInfo>;
  loading?: boolean;
  skeletonCards?: number;
};

export function DayColumn({
  date,
  lessons,
  nowMinutes,
  variant,
  subjects = {},
  loading = false,
  skeletonCards = 3,
}: Props) {
  const isToday = isSameDay(date, startOfDay(new Date()));
  const page = variant === "page";

  return (
    <div className={cn("flex flex-col", page ? "gap-3" : "w-full gap-4")}>
      {page ? (
        <div className="flex items-baseline gap-2 px-0.5">
          <h2 className="text-[15px] font-black tracking-tight text-zinc-900 uppercase dark:text-zinc-100">
            {formatWeekdayLong(date)}
          </h2>
          <span className="text-[13px] font-semibold text-zinc-400 dark:text-zinc-500">
            {formatDayMonth(date)}
          </span>
          {isToday && (
            <span className="ml-auto rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-bold tracking-wide text-blue-600 uppercase dark:text-blue-400">
              Сьогодні
            </span>
          )}
        </div>
      ) : (
        <div className="mb-2 flex flex-col px-1">
          <div className="flex items-center gap-3">
            <h2
              className={cn(
                "text-3xl leading-none font-black tracking-tighter uppercase",
                isToday ? "text-blue-600 dark:text-blue-400" : "text-zinc-900 dark:text-zinc-100",
              )}
            >
              {formatWeekdayShort(date)}
            </h2>
            <div className="h-px flex-1 bg-gradient-to-r from-zinc-200 to-transparent dark:from-zinc-800" />
          </div>
          <span className="mt-1.5 ml-0.5 text-[12px] font-bold tracking-widest text-zinc-500 uppercase dark:text-zinc-400">
            {formatDayMonth(date)}
          </span>
        </div>
      )}

      {loading ? (
        <div className="pointer-events-none flex flex-col gap-3" aria-hidden>
          {Array.from({ length: skeletonCards }, (_, i) => (
            <LessonCardSkeleton key={i} index={i} />
          ))}
        </div>
      ) : lessons.length === 0 ? (
        <div
          className={cn(
            "flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-200 text-zinc-400 dark:border-zinc-800 dark:text-zinc-600",
            page ? "py-14" : "py-8",
          )}
        >
          <CalendarOff className={cn(page ? "size-7" : "size-5", "opacity-60")} />
          <span className="text-[13px] font-medium">Немає занять</span>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {lessons.map((lesson, i) => (
            <LessonCard
              key={`${lesson.time}-${i}`}
              lesson={lesson}
              nowMinutes={nowMinutes}
              subject={subjects[lesson.subject]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

import { Coffee } from "lucide-react";
import type { Lesson } from "@/app/api/schedule";
import { cn } from "@/lib/utils";
import {
  formatDayMonth,
  formatDuration,
  formatWeekdayLong,
  formatWeekdayShort,
  isSameDay,
  pluralize,
  startOfDay,
  toMinutes,
} from "@/lib/date";
import { LessonCard, LessonCardSkeleton, type LessonContext } from "./LessonCard";

const MIN_BREAK = 40;

type Props = {
  date: Date;
  lessons: Lesson[];
  nowMinutes: number | null;
  variant: "page" | "column";
  context: LessonContext;
  loading?: boolean;
  skeletonCards?: number;
};

const lessonCount = (count: number) => `${count} ${pluralize(count, "пара", "пари", "пар")}`;

export function DayColumn({ date, lessons, nowMinutes, variant, context, loading = false, skeletonCards = 3 }: Props) {
  const isToday = isSameDay(date, startOfDay(new Date()));
  const page = variant === "page";

  return (
    <section className="flex flex-col gap-3" aria-label={`${formatWeekdayLong(date)}, ${formatDayMonth(date)}`}>
      {page ? (
        <div className="flex items-center gap-2 px-0.5">
          <h2 className="text-[15px] font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            {formatWeekdayLong(date)}
          </h2>
          <span className="text-[13px] font-medium text-zinc-400 dark:text-zinc-500">
            {formatDayMonth(date)}
            {!loading && lessons.length > 0 && ` · ${lessonCount(lessons.length)}`}
          </span>
          {isToday && <TodayPill className="ml-auto" />}
        </div>
      ) : (
        <div className="flex items-center gap-3 px-0.5">
          <div
            className={cn(
              "flex size-11 shrink-0 flex-col items-center justify-center rounded-xl leading-none",
              isToday
                ? "bg-blue-500 text-white shadow-md shadow-blue-500/25"
                : "bg-white text-zinc-900 ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-800",
            )}
          >
            <span className={cn("text-[10px] font-bold uppercase", isToday ? "text-white/80" : "text-zinc-400")}>
              {formatWeekdayShort(date)}
            </span>
            <span className="mt-0.5 text-[17px] font-bold tabular-nums">{date.getDate()}</span>
          </div>
          <div className="min-w-0">
            <h2
              className={cn(
                "truncate text-[15px] leading-tight font-bold tracking-tight",
                isToday ? "text-blue-600 dark:text-blue-400" : "text-zinc-900 dark:text-zinc-100",
              )}
            >
              {formatWeekdayLong(date)}
            </h2>
            <span className="block truncate text-[12px] font-medium text-zinc-400 dark:text-zinc-500">
              {formatDayMonth(date)}
              {!loading && lessons.length > 0 && ` · ${lessonCount(lessons.length)}`}
            </span>
          </div>
        </div>
      )}

      {loading ? (
        <div className="pointer-events-none flex flex-col gap-2.5" aria-hidden>
          {Array.from({ length: skeletonCards }, (_, i) => (
            <LessonCardSkeleton key={i} index={i} />
          ))}
        </div>
      ) : lessons.length === 0 ? (
        <div
          className={cn(
            "flex items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-200 text-[13px] font-medium text-zinc-400 dark:border-zinc-800 dark:text-zinc-500",
            page ? "py-12" : "py-6",
          )}
        >
          <Coffee className="size-4 opacity-70" />
          Немає занять
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {lessons.map((lesson, i) => {
            const previous = lessons[i - 1];
            const gapStart = previous ? toMinutes(previous.end) : null;
            const gapEnd = toMinutes(lesson.start);
            const gap = gapStart !== null && gapEnd !== null ? gapEnd - gapStart : 0;
            return (
              <div key={`${lesson.start}-${lesson.subject}-${lesson.type}-${i}`} className="flex flex-col gap-2.5">
                {gap >= MIN_BREAK && (
                  <div className="flex items-center gap-2 px-1 text-[12px] font-medium text-zinc-400 dark:text-zinc-500">
                    <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                    Вікно {formatDuration(gap)}
                    <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                  </div>
                )}
                <LessonCard lesson={lesson} nowMinutes={nowMinutes} context={context} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function TodayPill({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-bold tracking-wide text-blue-600 uppercase dark:text-blue-400",
        className,
      )}
    >
      Сьогодні
    </span>
  );
}

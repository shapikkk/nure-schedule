import { MapPin, User, Video } from "lucide-react";
import type { Lesson } from "@/app/api/schedule";
import { cn } from "@/lib/utils";
import { typeStyle } from "./lessonType";
import type { SubjectInfo } from "./legend";

/** "08:00 - 09:20" → minutes since midnight, or null if unparseable. */
const toMinutes = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

const splitTime = (time: string) => {
  const [rawStart, rawEnd] = time.split("-").map((s) => s.trim());
  return { start: rawStart ?? time, end: rawEnd ?? "" };
};

type LessonState = "past" | "now" | "upcoming";

/** `nowMinutes` is null on any day that isn't today — no progress to show. */
function lessonState(lesson: Lesson, nowMinutes: number | null): LessonState {
  if (nowMinutes === null) return "upcoming";
  const { start, end } = splitTime(lesson.time);
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === null || to === null) return "upcoming";
  if (nowMinutes >= to) return "past";
  if (nowMinutes >= from) return "now";
  return "upcoming";
}

type Props = {
  lesson: Lesson;
  nowMinutes: number | null;
  /** Resolved from the legend; absent when the abbreviation can't be expanded. */
  subject?: SubjectInfo;
};

export function LessonCard({ lesson, nowMinutes, subject }: Props) {
  const style = typeStyle(lesson.type);
  const { start, end } = splitTime(lesson.time);
  const state = lessonState(lesson, nowMinutes);
  const isOnline = (lesson.auditory || "").toLowerCase().includes("дист");
  const hasRoom = lesson.auditory && lesson.auditory !== "—";

  const from = toMinutes(start);
  const to = toMinutes(end);
  const progress =
    state === "now" && from !== null && to !== null && to > from
      ? Math.min(1, Math.max(0, (nowMinutes! - from) / (to - from)))
      : 0;

  return (
    <article
      className={cn(
        "relative flex overflow-hidden rounded-2xl bg-white ring-1 shadow-sm transition-all duration-300 dark:bg-zinc-900/60",
        state === "now"
          ? "ring-2 ring-blue-500/70 shadow-blue-500/10 shadow-lg"
          : "ring-zinc-200/70 dark:ring-zinc-800",
        // Past lessons recede rather than disappear — still readable, clearly done.
        state === "past" && "opacity-55 saturate-50",
      )}
    >
      <div className={cn("w-1 shrink-0", style.rail)} aria-hidden />

      <div className="min-w-0 flex-1 p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="shrink-0">
            <div className="text-[17px] leading-none font-bold tracking-tight tabular-nums text-zinc-900 dark:text-zinc-50">
              {start}
            </div>
            {end && (
              <div className="mt-1 text-[12px] leading-none font-medium tabular-nums text-zinc-400 dark:text-zinc-500">
                до {end}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {state === "now" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                <span className="size-1.5 animate-pulse rounded-full bg-white" />
                Зараз
              </span>
            )}
            {lesson.type && (
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase",
                  style.badge,
                )}
                title={style.label}
              >
                {lesson.type}
              </span>
            )}
          </div>
        </div>

        <h3 className="mt-2.5 text-[15px] leading-snug font-semibold text-balance text-zinc-900 dark:text-zinc-100">
          {subject?.title ?? lesson.subject}
        </h3>

        {/* Keep the abbreviation visible once the title has replaced it -- it's
            what the printed timetable and everyone's group chat actually use. */}
        {subject && (
          <div className="mt-1 text-[12px] font-semibold tracking-wide text-zinc-400 dark:text-zinc-500">
            {lesson.subject}
          </div>
        )}

        {(hasRoom || subject?.teacher) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {hasRoom && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-1 text-[12px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {isOnline ? <Video className="size-3.5 opacity-70" /> : <MapPin className="size-3.5 opacity-70" />}
                {isOnline ? "Дистанційно" : lesson.auditory}
              </span>
            )}
            {subject?.teacher && (
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-1 text-[12px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                <User className="size-3.5 shrink-0 opacity-70" />
                <span className="truncate">{subject.teacher}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {state === "now" && (
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-500/15">
          <div
            className="h-full bg-blue-500 transition-[width] duration-1000"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      )}
    </article>
  );
}

import { MapPin, User, Video } from "lucide-react";
import type { Lesson } from "@/app/api/schedule";
import { SkeletonText, skeletonFill } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { typeStyle } from "./lessonType";
import type { SubjectInfo } from "./legend";

const CARD = "relative flex overflow-hidden rounded-2xl bg-white ring-1 shadow-sm dark:bg-zinc-900/60";
const BODY = "min-w-0 flex-1 p-3.5";
const TOP_ROW = "flex items-start justify-between gap-3";
const BADGES = "flex shrink-0 items-center gap-1.5";
const START = "text-[17px] leading-none font-bold tracking-tight tabular-nums";
const END = "mt-1 text-[12px] leading-none font-medium tabular-nums";
const TYPE_BADGE = "rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase";
const TITLE = "mt-2.5 text-[15px] leading-snug font-semibold text-balance";
const ABBR = "mt-1 text-[12px] font-semibold tracking-wide";
const CHIPS = "mt-2.5 flex flex-wrap items-center gap-1.5";
const CHIP = "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium";
const CHIP_COLORS = "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";
const CHIP_ICON = "size-3.5 shrink-0";

const SKELETON_LESSONS = [
  { start: "07:45", end: "09:20", type: "Лк", title: "Архітектура комп'ютерів", abbr: "АК", room: "285", teacher: "Прізвище І. П." },
  { start: "09:30", end: "11:05", type: "Пз", title: "Комп'ютерні мережі", abbr: "КМ", room: "161", teacher: "Прізвище І. П." },
  { start: "11:15", end: "12:50", type: "Лб", title: "Мікроконтролери", abbr: "МК", room: "Дистанційно", teacher: "Прізвище І. П." },
];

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
        CARD,
        "transition-all duration-300",
        state === "now"
          ? "ring-2 ring-blue-500/70 shadow-blue-500/10 shadow-lg"
          : "ring-zinc-200/70 dark:ring-zinc-800",
        // Past lessons recede rather than disappear — still readable, clearly done.
        state === "past" && "opacity-55 saturate-50",
      )}
    >
      <div className={cn("w-1 shrink-0", style.rail)} aria-hidden />

      <div className={BODY}>
        <div className={TOP_ROW}>
          <div className="shrink-0">
            <div className={cn(START, "text-zinc-900 dark:text-zinc-50")}>{start}</div>
            {end && <div className={cn(END, "text-zinc-400 dark:text-zinc-500")}>до {end}</div>}
          </div>

          <div className={BADGES}>
            {state === "now" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                <span className="size-1.5 animate-pulse rounded-full bg-white" />
                Зараз
              </span>
            )}
            {lesson.type && (
              <span className={cn(TYPE_BADGE, style.badge)} title={style.label}>
                {lesson.type}
              </span>
            )}
          </div>
        </div>

        <h3 className={cn(TITLE, "text-zinc-900 dark:text-zinc-100")}>{subject?.title ?? lesson.subject}</h3>

        {/* Keep the abbreviation visible once the title has replaced it -- it's
            what the printed timetable and everyone's group chat actually use. */}
        {subject && <div className={cn(ABBR, "text-zinc-400 dark:text-zinc-500")}>{lesson.subject}</div>}

        {(hasRoom || subject?.teacher) && (
          <div className={CHIPS}>
            {hasRoom && (
              <span className={cn(CHIP, CHIP_COLORS)}>
                {isOnline ? (
                  <Video className={cn(CHIP_ICON, "opacity-70")} />
                ) : (
                  <MapPin className={cn(CHIP_ICON, "opacity-70")} />
                )}
                {isOnline ? "Дистанційно" : lesson.auditory}
              </span>
            )}
            {subject?.teacher && (
              <span className={cn(CHIP, CHIP_COLORS, "min-w-0")}>
                <User className={cn(CHIP_ICON, "opacity-70")} />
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

export function LessonCardSkeleton({ index }: { index: number }) {
  const sample = SKELETON_LESSONS[index % SKELETON_LESSONS.length];

  return (
    <div className={cn(CARD, "ring-zinc-200/70 dark:ring-zinc-800")}>
      <div className="w-1 shrink-0 bg-zinc-200 dark:bg-zinc-800" />

      <div className={BODY}>
        <div className={TOP_ROW}>
          <div className="shrink-0">
            <div className={START}>
              <SkeletonText>{sample.start}</SkeletonText>
            </div>
            <div className={END}>
              <SkeletonText>до {sample.end}</SkeletonText>
            </div>
          </div>

          <div className={BADGES}>
            <span className={cn(TYPE_BADGE, skeletonFill)}>{sample.type}</span>
          </div>
        </div>

        <div className={TITLE}>
          <SkeletonText>{sample.title}</SkeletonText>
        </div>

        <div className={ABBR}>
          <SkeletonText>{sample.abbr}</SkeletonText>
        </div>

        <div className={CHIPS}>
          <span className={cn(CHIP, skeletonFill)}>
            <span className={CHIP_ICON} />
            {sample.room}
          </span>
          <span className={cn(CHIP, skeletonFill, "min-w-0")}>
            <span className={CHIP_ICON} />
            <span className="truncate">{sample.teacher}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

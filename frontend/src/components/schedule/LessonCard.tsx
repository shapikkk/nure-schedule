import { MapPin, User, Users, Video } from "lucide-react";
import type { Lesson, TargetKind, TeacherRef } from "@/app/api/schedule";
import { SkeletonText, skeletonFill } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toMinutes } from "@/lib/date";
import { typeStyle } from "./lessonType";

const CARD = "relative flex overflow-hidden rounded-2xl bg-white ring-1 shadow-xs dark:bg-zinc-900/70";
const BODY = "min-w-0 flex-1 px-3.5 pt-3 pb-3.5";
const TOP_ROW = "flex items-center justify-between gap-2";
const TIME_ROW = "flex min-w-0 items-baseline gap-1.5 tabular-nums";
const START = "text-[16px] leading-none font-bold tracking-tight";
const END = "text-[13px] leading-none font-medium";
const BADGES = "flex shrink-0 items-center gap-1.5";
const TYPE_BADGE = "rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-bold tracking-wide uppercase";
const TITLE = "mt-2 text-[15px] leading-snug font-semibold text-pretty";
const META = "mt-0.5 truncate text-[12px] leading-5 font-medium";
const CHIPS = "mt-2.5 flex flex-wrap items-center gap-1.5";
const CHIP = "inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] leading-4 font-medium";
const CHIP_STATIC = "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";
const CHIP_LINK =
  "bg-zinc-100 text-zinc-700 transition-colors hover:bg-zinc-200 active:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 dark:active:bg-zinc-600 focus-visible:ring-2 focus-visible:ring-blue-500/50 outline-none";
const CHIP_ICON = "size-3.5 shrink-0 opacity-60";

const SKELETON_LESSONS = [
  { start: "07:45", end: "09:20", type: "Лк", title: "Архітектура комп'ютерів", meta: "АК · Лекція · 1 пара", room: "Дистанційно", who: "Прізвище І. П." },
  { start: "09:30", end: "11:05", type: "Пз", title: "Комп'ютерні мережі", meta: "КМ · Практична · 2 пара", room: "285", who: "Прізвище І. П." },
  { start: "11:15", end: "12:50", type: "Лб", title: "Мікроконтролери", meta: "МК · Лабораторна · 3 пара", room: "Дистанційно", who: "Прізвище І. П." },
];

type LessonState = "past" | "now" | "upcoming";

function lessonState(lesson: Lesson, nowMinutes: number | null): LessonState {
  if (nowMinutes === null) return "upcoming";
  const from = toMinutes(lesson.start);
  const to = toMinutes(lesson.end);
  if (from === null || to === null) return "upcoming";
  if (nowMinutes >= to) return "past";
  if (nowMinutes >= from) return "now";
  return "upcoming";
}

export type LessonContext = {
  kind: TargetKind;
  titles: Record<string, string>;
  onTeacher: (teacher: TeacherRef) => void;
  groupId: (name: string) => number | undefined;
  onGroup: (id: number) => void;
};

type Props = {
  lesson: Lesson;
  nowMinutes: number | null;
  context: LessonContext;
};

export function LessonCard({ lesson, nowMinutes, context }: Props) {
  const style = typeStyle(lesson.type);
  const state = lessonState(lesson, nowMinutes);
  const title = context.titles[lesson.subject];

  const from = toMinutes(lesson.start);
  const to = toMinutes(lesson.end);
  const progress =
    state === "now" && from !== null && to !== null && to > from
      ? Math.min(1, Math.max(0, (nowMinutes! - from) / (to - from)))
      : 0;

  const meta = [title ? lesson.subject : null, lesson.type ? style.label : null, lesson.pair ? `${lesson.pair} пара` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <article
      className={cn(
        CARD,
        "transition-[opacity,box-shadow] duration-300",
        state === "now" ? "shadow-lg ring-2 shadow-blue-500/10 ring-blue-500/70" : "ring-zinc-200/80 dark:ring-zinc-800",
        state === "past" && "opacity-60",
      )}
    >
      <div className={cn("w-1 shrink-0", style.rail)} aria-hidden />

      <div className={BODY}>
        <div className={TOP_ROW}>
          <div className={TIME_ROW}>
            <span className={cn(START, "text-zinc-900 dark:text-zinc-50")}>{lesson.start}</span>
            {lesson.end && <span className={cn(END, "text-zinc-400 dark:text-zinc-500")}>– {lesson.end}</span>}
          </div>

          <div className={BADGES}>
            {state === "now" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500 px-2 py-0.5 text-[11px] leading-4 font-bold tracking-wide text-white uppercase">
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

        <h3 className={cn(TITLE, "text-zinc-900 dark:text-zinc-100")}>{title ?? lesson.subject}</h3>
        {meta && <div className={cn(META, "text-zinc-500 dark:text-zinc-400")}>{meta}</div>}

        <div className={CHIPS}>
          <span className={cn(CHIP, CHIP_STATIC)}>
            {lesson.online && lesson.rooms.length === 0 ? (
              <Video className={CHIP_ICON} />
            ) : (
              <MapPin className={CHIP_ICON} />
            )}
            <span className="truncate">
              {lesson.rooms.length > 0
                ? `${lesson.rooms.join(", ")}${lesson.online ? " · онлайн" : ""}`
                : lesson.online
                  ? "Дистанційно"
                  : "Аудиторію не вказано"}
            </span>
          </span>

          {context.kind === "group"
            ? lesson.teachers.map((teacher) => (
                <button
                  key={teacher.id}
                  type="button"
                  onClick={() => context.onTeacher(teacher)}
                  title={`Розклад: ${teacher.name}`}
                  className={cn(CHIP, CHIP_LINK)}
                >
                  <User className={CHIP_ICON} />
                  <span className="truncate">{teacher.name}</span>
                </button>
              ))
            : lesson.groups.map((name) => {
                const id = context.groupId(name);
                return id ? (
                  <button
                    key={name}
                    type="button"
                    onClick={() => context.onGroup(id)}
                    title={`Розклад групи ${name}`}
                    className={cn(CHIP, CHIP_LINK)}
                  >
                    <Users className={CHIP_ICON} />
                    <span className="truncate">{name}</span>
                  </button>
                ) : (
                  <span key={name} className={cn(CHIP, CHIP_STATIC)}>
                    <Users className={CHIP_ICON} />
                    <span className="truncate">{name}</span>
                  </span>
                );
              })}
        </div>
      </div>

      {state === "now" && (
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-500/15">
          <div className="h-full bg-blue-500 transition-[width] duration-1000" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
    </article>
  );
}

export function LessonCardSkeleton({ index }: { index: number }) {
  const sample = SKELETON_LESSONS[index % SKELETON_LESSONS.length];

  return (
    <div className={cn(CARD, "ring-zinc-200/80 dark:ring-zinc-800")}>
      <div className="w-1 shrink-0 bg-zinc-200 dark:bg-zinc-800" />

      <div className={BODY}>
        <div className={TOP_ROW}>
          <div className={TIME_ROW}>
            <span className={START}>
              <SkeletonText>{sample.start}</SkeletonText>
            </span>
            <span className={END}>
              <SkeletonText>– {sample.end}</SkeletonText>
            </span>
          </div>
          <div className={BADGES}>
            <span className={cn(TYPE_BADGE, skeletonFill)}>{sample.type}</span>
          </div>
        </div>

        <div className={TITLE}>
          <SkeletonText>{sample.title}</SkeletonText>
        </div>
        <div className={META}>
          <SkeletonText>{sample.meta}</SkeletonText>
        </div>

        <div className={CHIPS}>
          <span className={cn(CHIP, skeletonFill)}>
            <span className="size-3.5 shrink-0" />
            {sample.room}
          </span>
          <span className={cn(CHIP, skeletonFill)}>
            <span className="size-3.5 shrink-0" />
            <span className="truncate">{sample.who}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

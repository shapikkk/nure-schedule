import { CalendarDays, ExternalLink } from "lucide-react";
import type { LegendItem, TargetKind, TeacherRef } from "@/app/api/schedule";
import { SkeletonText, skeletonFill } from "@/components/ui/skeleton";
import { teacherProfileUrl } from "@/lib/target";
import { cn } from "@/lib/utils";
import { typeRank, typeStyle } from "./lessonType";

const GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
const CARD = "flex flex-col gap-3 rounded-2xl bg-white p-4 ring-1 ring-zinc-200/80 dark:bg-zinc-900/70 dark:ring-zinc-800";
const HEAD = "flex items-start gap-2.5";
const ABBR = "shrink-0 rounded-md px-2 py-0.5 text-[12px] leading-5 font-bold";
const TITLE = "min-w-0 pt-px text-[14px] leading-snug font-semibold";
const ROWS = "flex flex-col gap-2";
const ROW = "flex items-start gap-2";
const TYPE = "mt-1 w-12 shrink-0 rounded-md py-0.5 text-center text-[11px] leading-4 font-bold uppercase";
const TEACHERS = "flex min-w-0 flex-1 flex-wrap gap-x-1 gap-y-1.5";
const TEACHER_ITEM = "inline-flex max-w-full min-w-0 items-center";
const TEACHER =
  "inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] leading-4 font-medium";
const PROFILE = "flex size-6 shrink-0 items-center justify-center rounded-md";
const LINK_FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50";

const SAMPLES = [
  { abbr: "АК", title: "Архітектура комп'ютерів", rows: [["Лк", "Прізвище І. П."], ["Лб", "Прізвище І. П."]] },
  { abbr: "КМ", title: "Комп'ютерні мережі", rows: [["Лк", "Прізвище І. П."], ["Лб", "Прізвище І. П."]] },
  { abbr: "ПрPyt", title: "Програмування на Python", rows: [["Лк", "Прізвище І. П."]] },
];

type Props = {
  kind: TargetKind;
  legend: LegendItem[];
  loading: boolean;
  onTeacher: (teacher: TeacherRef) => void;
};

export function LegendSection({ kind, legend, loading, onTeacher }: Props) {
  return (
    <section className="mt-10 px-4 lg:mt-12 lg:px-6">
      <h2 className="mb-1 text-[20px] font-bold tracking-tight text-zinc-900 lg:text-[22px] dark:text-zinc-100">
        {kind === "group" ? "Предмети та викладачі" : "Дисципліни викладача"}
      </h2>
      <p className="mb-4 text-[13px] text-zinc-500 dark:text-zinc-400">
        {kind === "group"
          ? "Натисніть на викладача, щоб побачити його розклад, наприклад лабораторні з іншими групами. Іконка ↗ відкриває профіль на nure.ua."
          : "Натисніть на групу в картці заняття, щоб відкрити її розклад."}
      </p>

      {loading ? (
        <div className={cn(GRID, "pointer-events-none")} aria-hidden>
          {Array.from({ length: Math.max(3, Math.min(legend.length, 9)) }, (_, i) => {
            const sample = SAMPLES[i % SAMPLES.length];
            return (
              <div key={i} className={CARD}>
                <div className={HEAD}>
                  <span className={cn(ABBR, skeletonFill)}>{sample.abbr}</span>
                  <span className={TITLE}>
                    <SkeletonText>{sample.title}</SkeletonText>
                  </span>
                </div>
                {kind === "group" && (
                  <div className={ROWS}>
                    {sample.rows.map(([type, name]) => (
                      <div key={type} className={ROW}>
                        <span className={cn(TYPE, skeletonFill)}>{type}</span>
                        <span className={TEACHERS}>
                          <span className={TEACHER_ITEM}>
                            <span className={cn(TEACHER, skeletonFill)}>
                              <span className="size-3.5 shrink-0" />
                              {name}
                            </span>
                            <span className={PROFILE} />
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : legend.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 py-10 text-center text-[13px] font-medium text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
          У цьому періоді немає дисциплін
        </div>
      ) : (
        <div className={GRID}>
          {legend.map((item) => (
            <article key={item.shortName} className={CARD}>
              <div className={HEAD}>
                <span className={cn(ABBR, "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200")}>
                  {item.shortName}
                </span>
                {item.title && item.title !== item.shortName ? (
                  <h3 className={cn(TITLE, "text-zinc-900 dark:text-zinc-100")}>{item.title}</h3>
                ) : (
                  <h3 className={cn(TITLE, "text-zinc-400 dark:text-zinc-500")}>Повна назва не вказана</h3>
                )}
              </div>

              {item.parts.length > 0 && (
                <div className={ROWS}>
                  {[...item.parts]
                    .sort((a, b) => typeRank(a.type) - typeRank(b.type))
                    .map((part, i) => {
                      const style = typeStyle(part.type);
                      return (
                        <div key={`${part.type}-${i}`} className={ROW}>
                          <span className={cn(TYPE, style.badge)} title={style.label}>
                            {part.type}
                          </span>
                          <div className={TEACHERS}>
                            {part.teachers.length === 0 ? (
                              <span className="py-1 text-[13px] text-zinc-400 dark:text-zinc-500">Не вказано</span>
                            ) : (
                              part.teachers.map((teacher) => (
                                <span key={teacher.id} className={TEACHER_ITEM}>
                                  <button
                                    type="button"
                                    onClick={() => onTeacher(teacher)}
                                    title={`Розклад: ${teacher.name}`}
                                    className={cn(
                                      TEACHER,
                                      LINK_FOCUS,
                                      "text-zinc-700 transition-colors hover:bg-zinc-100 active:bg-zinc-200 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:active:bg-zinc-700",
                                    )}
                                  >
                                    <CalendarDays className="size-3.5 shrink-0 text-zinc-400" />
                                    <span className="truncate">{teacher.name}</span>
                                  </button>
                                  <a
                                    href={teacherProfileUrl(teacher.name)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Профіль ${teacher.name} на nure.ua`}
                                    title="Профіль на nure.ua"
                                    className={cn(
                                      PROFILE,
                                      LINK_FOCUS,
                                      "text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-blue-600 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-blue-400",
                                    )}
                                  >
                                    <ExternalLink className="size-3.5" />
                                  </a>
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { getSchedule, type Lesson, type LegendItem, type ScheduleData } from "../api/schedule";
import { apiUrl } from "@/constants/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SkeletonText, skeletonFill } from "@/components/ui/skeleton";
import { DayColumn } from "@/components/schedule/DayColumn";
import { DayPager } from "@/components/schedule/DayPager";
import { PeriodSheet } from "@/components/schedule/PeriodSheet";
import { ScheduleHeader } from "@/components/schedule/ScheduleHeader";
import { WeekStrip } from "@/components/schedule/WeekStrip";
import { buildSubjectIndex } from "@/components/schedule/legend";
import {
  matchPreset,
  presetView,
  stepView,
  viewBounds,
  viewDates,
  type View,
} from "@/components/schedule/view";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useTheme } from "@/hooks/useTheme";
import { formatDate, isSameDay, parseUADate, startOfDay, toKey } from "@/lib/date";
import { cn } from "@/lib/utils";

/** Survives remounts (StrictMode, route changes) — not a persistence layer. */
const scheduleCache: Record<string, ScheduleData> = {};

const groupId = import.meta.env.VITE_GROUP_ID || "";

const TEACHER_RE = /([А-ЯІЄЇҐ][а-яієїґ'’-]+ [А-ЯІЄЇҐ]\.\s?[А-ЯІЄЇҐ]\.)/g;

const LEGEND_GRID = "grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";
const LEGEND_CARD = "border-none py-0 ring-1 ring-zinc-200/60 dark:bg-zinc-900/50 dark:ring-zinc-800";
const LEGEND_CONTENT = "flex flex-col gap-2.5 p-4";
const LEGEND_BADGE = "border-none px-2.5 py-0.5 text-sm font-bold";
const LEGEND_TEXT = "text-[13px] leading-relaxed font-medium";

const LEGEND_SAMPLES: LegendItem[] = [
  {
    shortName: "АК",
    fullName: "Архітектура комп'ютерів : Лк (32) - КІУКІу-25-1;КІУКІу-25-2, Прізвище І. П.:",
  },
  {
    shortName: "КМ",
    fullName: "Комп'ютерні мережі : Лк (24) - КІУКІ-24-1,2,3,4;КІУКІу-25-1;КІУКІу-25-2, Прізвище І. П.:",
  },
  {
    shortName: "ПрPyt",
    fullName: "Програмування на Python : Лк (28) - КІУКІ-24-3;КІУКІу-25-2, Прізвище І. П.:",
  },
];
const LEGEND_SKELETON = Array.from({ length: 6 }, (_, i) => LEGEND_SAMPLES[i % LEGEND_SAMPLES.length]);

const formatLegendText = (text: string) => {
  if (!text) return null;
  return text.split(TEACHER_RE).map((part, index) =>
    index % 2 === 1 ? (
      <a
        key={index}
        href={`https://nure.ua/?s=${encodeURIComponent(part.trim())}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 underline decoration-blue-500/30 underline-offset-4 transition-colors hover:decoration-blue-500 dark:text-blue-400"
      >
        {part}
      </a>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
};

export default function Home() {
  const { theme, toggleTheme } = useTheme();
  const isDesktop = useIsDesktop();

  const [view, setView] = useState<View>(() => presetView("current_week"));
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [legend, setLegend] = useState<LegendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeDay, setActiveDay] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetOnCalendar, setSheetOnCalendar] = useState(false);

  const [groupName, setGroupName] = useState(() => localStorage.getItem("groupNameStr") || "");

  // Minutes since midnight, for the "зараз" state on today's cards.
  const [nowMinutes, setNowMinutes] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!groupId) return;
    fetch(`${apiUrl}/group/${groupId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.name) {
          setGroupName(data.name);
          localStorage.setItem("groupNameStr", data.name);
        }
      })
      .catch(() => {});
  }, []);

  const bounds = useMemo(() => viewBounds(view), [view]);
  const firstDate = formatDate(bounds.start);
  const lastDate = formatDate(bounds.end);

  // Bumping this re-runs the fetch effect without changing the view.
  const [reloadToken, setReloadToken] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    if (!groupId || !groupName) return;

    const cacheKey = `${groupId}_${firstDate}_${lastDate}_${groupName}`;
    const cached = scheduleCache[cacheKey];
    const id = ++requestId.current;

    if (cached) {
      // Stale-while-revalidate: paint instantly, refresh underneath.
      setLessons(cached.lessons);
      setLegend(cached.legend);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    getSchedule(groupId, firstDate, lastDate, groupName)
      .then((data) => {
        scheduleCache[cacheKey] = data;
        if (id !== requestId.current) return; // A newer period won the race.
        setLessons(data.lessons);
        setLegend(data.legend);
        setError(null);
      })
      .catch((e: unknown) => {
        if (id !== requestId.current) return;
        if (!cached) {
          setLessons([]);
          setLegend([]);
        }
        setError(e instanceof Error ? e.message : "Не вдалося завантажити розклад");
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
  }, [firstDate, lastDate, groupName, reloadToken]);

  const lessonsByDate = useMemo(() => {
    const groups: Record<string, Lesson[]> = {};
    for (const lesson of lessons) {
      const key = toKey(parseUADate(lesson.date));
      (groups[key] ??= []).push(lesson);
    }
    return groups;
  }, [lessons]);

  const lessonsOn = useCallback((date: Date) => lessonsByDate[toKey(date)] ?? [], [lessonsByDate]);

  const skeletonCards = useMemo(() => {
    const busiest = Math.max(0, ...Object.values(lessonsByDate).map((day) => day.length));
    return busiest > 0 ? busiest : undefined;
  }, [lessonsByDate]);

  // Expands the cards' abbreviations ("*АдРВ") into real course titles.
  const subjects = useMemo(() => buildSubjectIndex(legend), [legend]);

  const dates = useMemo(() => viewDates(view, (d) => lessonsOn(d).length > 0), [view, lessonsOn]);

  // Land on today when the period contains it, otherwise on its first day.
  useEffect(() => {
    const today = startOfDay(new Date());
    const todayIndex = dates.findIndex((d) => isSameDay(d, today));
    setActiveDay(todayIndex >= 0 ? todayIndex : 0);
    // Only re-home when the period itself changes, not on every data refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDate, lastDate, dates.length]);

  const showsToday = useMemo(
    () => dates.some((d) => isSameDay(d, startOfDay(new Date()))),
    [dates],
  );

  const activeIndex = Math.min(activeDay, Math.max(0, dates.length - 1));
  const nowFor = (date: Date) => (isSameDay(date, startOfDay(new Date())) ? nowMinutes : null);

  const openPeriodSheet = (onCalendar: boolean) => {
    setSheetOnCalendar(onCalendar);
    setSheetOpen(true);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      {/* Header and day strip share one sticky shell: on a phone they are the
          only navigation, so they must never scroll out of reach. */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-zinc-50/85 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/85">
        <div className="mx-auto w-full max-w-[1800px]">
          <ScheduleHeader
            groupName={groupName}
            view={view}
            onStep={(direction) => setView((v) => stepView(v, direction))}
            onOpenPeriod={() => openPeriodSheet(matchPreset(view) === "custom")}
            onResetToToday={() => setView(presetView("current_week"))}
            showReset={!showsToday}
            theme={theme}
            onToggleTheme={toggleTheme}
          />

          {!isDesktop && dates.length > 0 && (
            <WeekStrip
              dates={dates}
              activeIndex={activeIndex}
              onSelect={setActiveDay}
              countFor={(d) => lessonsOn(d).length}
            />
          )}
        </div>
      </header>

      {error && (
        <div className="mx-auto w-full max-w-[1800px] px-4 pt-3">
          <div className="flex items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-red-800 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25">
            <AlertCircle className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 text-[13px] font-medium">{error}</span>
            <button
              type="button"
              onClick={() => setReloadToken((t) => t + 1)}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-red-100 px-3 py-1.5 text-[13px] font-semibold transition-colors hover:bg-red-200 dark:bg-red-500/15 dark:hover:bg-red-500/25"
            >
              <RefreshCw className="size-3.5" />
              Ще раз
            </button>
          </div>
        </div>
      )}

      <main
        aria-busy={loading}
        className="mx-auto w-full max-w-[1800px] flex-1 pt-4 pb-[max(3rem,env(safe-area-inset-bottom))]"
      >
        {!loading && dates.length === 0 ? (
          <EmptyPeriod onPick={() => openPeriodSheet(false)} />
        ) : isDesktop ? (
          <div
            className={`flex gap-6 px-6 pb-4 ${
              view.mode === "range" ? "flex-wrap" : "no-scrollbar overflow-x-auto"
            }`}
          >
            {dates.map((date) => (
              <div key={date.getTime()} className="w-[280px] shrink-0 lg:w-[240px] xl:w-[260px] 2xl:w-[300px]">
                <DayColumn
                  date={date}
                  lessons={lessonsOn(date)}
                  nowMinutes={nowFor(date)}
                  variant="column"
                  subjects={subjects}
                  loading={loading}
                  skeletonCards={skeletonCards}
                />
              </div>
            ))}
          </div>
        ) : (
          <>
            <DayPager
              dates={dates}
              activeIndex={activeIndex}
              onActiveChange={setActiveDay}
              renderDay={(date) => (
                <DayColumn
                  date={date}
                  lessons={lessonsOn(date)}
                  nowMinutes={nowFor(date)}
                  variant="page"
                  subjects={subjects}
                  loading={loading}
                  skeletonCards={skeletonCards}
                />
              )}
            />
            {dates.length > 1 && (
              <p className="mt-4 text-center text-[12px] font-medium text-zinc-400 dark:text-zinc-600">
                Гортайте вліво або вправо, щоб змінити день
              </p>
            )}
          </>
        )}

        <section className="mt-10 px-4 md:mt-14 md:px-6">
          <h2 className="mb-4 text-xl font-black tracking-tight text-zinc-900 md:mb-6 md:text-3xl dark:text-zinc-100">
            Предмети та викладачі
          </h2>

          {loading ? (
            <div className={cn(LEGEND_GRID, "pointer-events-none")} aria-hidden>
              {(legend.length > 0 ? legend : LEGEND_SKELETON).map((item, i) => (
                <LegendCardSkeleton key={i} item={item} />
              ))}
            </div>
          ) : legend.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 py-10 text-center text-[13px] font-medium text-zinc-400 dark:border-zinc-800 dark:text-zinc-600">
              Немає інформації про предмети
            </div>
          ) : (
            <div className={LEGEND_GRID}>
              {legend.map((item, i) => (
                <Card
                  key={i}
                  className={cn(
                    LEGEND_CARD,
                    "transition-all duration-300 hover:ring-zinc-300 dark:hover:ring-zinc-700",
                  )}
                >
                  <CardContent className={LEGEND_CONTENT}>
                    <div className="inline-flex w-max">
                      <Badge
                        variant="secondary"
                        className={cn(LEGEND_BADGE, "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200")}
                      >
                        {item.shortName}
                      </Badge>
                    </div>
                    <p className={cn(LEGEND_TEXT, "text-zinc-600 dark:text-zinc-400")}>
                      {formatLegendText(item.fullName)}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>

      <PeriodSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        view={view}
        onPickPreset={(id) => setView(presetView(id))}
        onPickRange={(start, end) => setView({ mode: "range", start, end })}
        openOnCalendar={sheetOnCalendar}
      />
    </div>
  );
}

function EmptyPeriod({ onPick }: { onPick: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <p className="text-[14px] font-medium text-zinc-500 dark:text-zinc-400">
        У цьому періоді немає днів для показу
      </p>
      <Button onClick={onPick} variant="outline" className="h-10 px-5">
        Обрати інший період
      </Button>
    </div>
  );
}

function LegendCardSkeleton({ item }: { item: LegendItem }) {
  return (
    <Card className={LEGEND_CARD}>
      <CardContent className={LEGEND_CONTENT}>
        <div className="inline-flex w-max">
          <Badge variant="secondary" className={cn(LEGEND_BADGE, skeletonFill)}>
            {item.shortName}
          </Badge>
        </div>
        <p className={LEGEND_TEXT}>
          <SkeletonText>{item.fullName}</SkeletonText>
        </p>
      </CardContent>
    </Card>
  );
}

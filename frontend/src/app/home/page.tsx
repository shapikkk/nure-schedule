import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, CalendarSearch, CloudOff, ExternalLink, RefreshCw } from "lucide-react";
import {
  getGroups,
  getSchedule,
  getTeachers,
  type Lesson,
  type LegendItem,
  type ScheduleData,
  type Target,
  type TeacherEntry,
  type TeacherRef,
} from "../api/schedule";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DayColumn } from "@/components/schedule/DayColumn";
import { DayPager } from "@/components/schedule/DayPager";
import { LegendSection } from "@/components/schedule/LegendSection";
import type { LessonContext } from "@/components/schedule/LessonCard";
import { PeriodSheet } from "@/components/schedule/PeriodSheet";
import { ScheduleHeader } from "@/components/schedule/ScheduleHeader";
import { TargetSheet } from "@/components/schedule/TargetSheet";
import { TypeFilter } from "@/components/schedule/TypeFilter";
import { WeekStrip } from "@/components/schedule/WeekStrip";
import { typeRank } from "@/components/schedule/lessonType";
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
import { formatDate, formatDateTime, isSameDay, parseUADate, startOfDay, toKey } from "@/lib/date";
import {
  pushRecent,
  readMyGroup,
  readRecents,
  sameTarget,
  targetFromParams,
  targetSearch,
  teacherProfileUrl,
  writeMyGroup,
  type NamedTarget,
} from "@/lib/target";

const scheduleCache: Record<string, ScheduleData> = {};

const COLUMN_MIN = 200;
const COLUMN_GAP = 16;
const BOARD_PADDING = 48;
const MAX_ROW_DAYS = 7;
const NARROW_COLUMN_MAX = 440;

const minutesNow = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

export default function Home() {
  const { theme, toggleTheme } = useTheme();
  const isDesktop = useIsDesktop();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const shellRef = useRef<HTMLDivElement>(null);

  const [myGroup, setMyGroup] = useState<NamedTarget>(readMyGroup);
  const [recents, setRecents] = useState<NamedTarget[]>(readRecents);
  const [names, setNames] = useState<Record<string, string>>({});

  const paramTarget = targetFromParams(params);
  const targetKind = paramTarget?.kind ?? "group";
  const targetId = paramTarget?.id ?? myGroup.id;
  const target = useMemo<Target>(() => ({ kind: targetKind, id: targetId }), [targetKind, targetId]);
  const targetKey = `${target.kind}_${target.id}`;
  const isMyGroup = sameTarget(target, myGroup);

  const [view, setView] = useState<View>(() => presetView("current_week"));
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [legend, setLegend] = useState<LegendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [staleSince, setStaleSince] = useState<number | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);

  const [activeDay, setActiveDay] = useState(0);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [periodOnCalendar, setPeriodOnCalendar] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);

  const [nowMinutes, setNowMinutes] = useState(minutesNow);
  useEffect(() => {
    const id = setInterval(() => setNowMinutes(minutesNow()), 30_000);
    return () => clearInterval(id);
  }, []);

  const targetName =
    names[targetKey] ??
    recents.find((item) => sameTarget(item, target))?.name ??
    (isMyGroup ? myGroup.name : "");

  useEffect(() => {
    document.title = targetName ? `${targetName} · Розклад НУРЕ` : "Розклад НУРЕ";
  }, [targetName]);

  const bounds = useMemo(() => viewBounds(view), [view]);
  const firstDate = formatDate(bounds.start);
  const lastDate = formatDate(bounds.end);

  const [reloadToken, setReloadToken] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const cacheKey = `${targetKey}_${firstDate}_${lastDate}`;
    const cached = scheduleCache[cacheKey];
    const id = ++requestId.current;

    if (cached) {
      setLessons(cached.lessons);
      setLegend(cached.legend);
      setStaleSince(cached.stale ? cached.updatedAt : null);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    getSchedule(target, firstDate, lastDate)
      .then((data) => {
        scheduleCache[cacheKey] = data;
        if (data.name) {
          setNames((prev) => (prev[targetKey] === data.name ? prev : { ...prev, [targetKey]: data.name }));
          setRecents(pushRecent({ ...target, name: data.name }));
          if (target.kind === "group" && target.id === readMyGroup().id && readMyGroup().name !== data.name) {
            const updated = { ...target, name: data.name };
            writeMyGroup(updated);
            setMyGroup(updated);
          }
        }
        if (id !== requestId.current) return;
        setLessons(data.lessons);
        setLegend(data.legend);
        setStaleSince(data.stale ? data.updatedAt : null);
        setError(null);
      })
      .catch((e: unknown) => {
        if (id !== requestId.current) return;
        if (!cached) {
          setLessons([]);
          setLegend([]);
          setStaleSince(null);
        }
        setError(e instanceof Error ? e.message : "Не вдалося завантажити розклад");
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
  }, [target, targetKey, firstDate, lastDate, reloadToken]);

  useEffect(() => {
    setTypeFilter(null);
    if (shellRef.current) shellRef.current.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
  }, [targetKey]);

  const [groupIndex, setGroupIndex] = useState<Map<string, number> | null>(null);
  const [teacherInfo, setTeacherInfo] = useState<Map<number, TeacherEntry> | null>(null);

  useEffect(() => {
    if (target.kind !== "teacher") return;
    getGroups()
      .then((groups) => setGroupIndex(new Map(groups.map((g) => [g.name, g.id]))))
      .catch(() => {});
    getTeachers()
      .then((teachers) => setTeacherInfo(new Map(teachers.map((t) => [t.id, t]))))
      .catch(() => {});
  }, [target.kind]);

  const goTo = useCallback(
    (next: Target, name?: string) => {
      if (name) setNames((prev) => ({ ...prev, [`${next.kind}_${next.id}`]: name }));
      const search = targetSearch(next, myGroup);
      navigate({ search }, { replace: search === `?${params.toString()}` || (!search && !params.toString()) });
    },
    [myGroup, navigate, params],
  );

  const pickGroup = (group: NamedTarget) => {
    writeMyGroup(group);
    setMyGroup(group);
    setRecents(pushRecent(group));
    navigate({ search: "" }, { replace: !params.toString() });
  };

  const types = useMemo(
    () => [...new Set(lessons.map((l) => l.type).filter(Boolean))].sort((a, b) => typeRank(a) - typeRank(b)),
    [lessons],
  );
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const lesson of lessons) counts[lesson.type] = (counts[lesson.type] ?? 0) + 1;
    return counts;
  }, [lessons]);
  const activeType = target.kind === "teacher" && typeFilter && types.includes(typeFilter) ? typeFilter : null;

  const visibleLessons = useMemo(
    () => (activeType ? lessons.filter((l) => l.type === activeType) : lessons),
    [lessons, activeType],
  );

  const lessonsByDate = useMemo(() => {
    const groups: Record<string, Lesson[]> = {};
    for (const lesson of visibleLessons) {
      const key = toKey(parseUADate(lesson.date));
      (groups[key] ??= []).push(lesson);
    }
    return groups;
  }, [visibleLessons]);

  const lessonsOn = useCallback((date: Date) => lessonsByDate[toKey(date)] ?? [], [lessonsByDate]);

  const skeletonCards = useMemo(() => {
    const busiest = Math.max(0, ...Object.values(lessonsByDate).map((day) => day.length));
    return busiest > 0 ? Math.min(busiest, 6) : undefined;
  }, [lessonsByDate]);

  const shownLegend = useMemo(() => {
    if (loading) return legend;
    const present = new Set(lessons.map((l) => l.subject));
    return legend.filter((item) => present.has(item.shortName));
  }, [legend, lessons, loading]);

  const titles = useMemo(() => {
    const index: Record<string, string> = {};
    for (const item of legend) if (item.title && item.title !== item.shortName) index[item.shortName] = item.title;
    return index;
  }, [legend]);

  const openTeacher = useCallback((teacher: TeacherRef) => goTo({ kind: "teacher", id: teacher.id }, teacher.name), [goTo]);

  const context = useMemo<LessonContext>(
    () => ({
      kind: target.kind,
      titles,
      onTeacher: openTeacher,
      groupId: (name) => groupIndex?.get(name),
      onGroup: (id) => goTo({ kind: "group", id }),
    }),
    [target.kind, titles, openTeacher, groupIndex, goTo],
  );

  const dates = useMemo(() => viewDates(view, (d) => lessonsOn(d).length > 0), [view, lessonsOn]);

  useEffect(() => {
    const today = startOfDay(new Date());
    const todayIndex = dates.findIndex((d) => isSameDay(d, today));
    setActiveDay(todayIndex >= 0 ? todayIndex : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDate, lastDate, dates.length]);

  const showsToday = useMemo(() => dates.some((d) => isSameDay(d, startOfDay(new Date()))), [dates]);

  const activeIndex = Math.min(activeDay, Math.max(0, dates.length - 1));
  const nowFor = (date: Date) => (isSameDay(date, startOfDay(new Date())) ? nowMinutes : null);

  const openPeriodSheet = (onCalendar: boolean) => {
    setPeriodOnCalendar(onCalendar);
    setPeriodOpen(true);
  };

  const teacher = target.kind === "teacher" ? teacherInfo?.get(target.id) : undefined;
  const wrapBoard = dates.length > MAX_ROW_DAYS;

  const content = (
    <div className="flex min-h-[100dvh] flex-col text-zinc-900 dark:text-zinc-50">
      <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-zinc-50/85 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/85">
        <div className="mx-auto w-full max-w-2xl lg:max-w-[1800px]">
          <ScheduleHeader
            targetKind={target.kind}
            targetName={targetName}
            isMyGroup={isMyGroup}
            myGroupName={myGroup.name}
            onOpenTarget={() => setTargetOpen(true)}
            onGoHome={() => goTo(myGroup)}
            view={view}
            onStep={(direction) => setView((v) => stepView(v, direction))}
            onOpenPeriod={() => openPeriodSheet(matchPreset(view) === "custom")}
            onResetToToday={() => setView(presetView("current_week"))}
            showReset={!showsToday}
            theme={theme}
            onToggleTheme={toggleTheme}
          />

          {!isDesktop && dates.length > 1 && (
            <WeekStrip
              dates={dates}
              activeIndex={activeIndex}
              onSelect={setActiveDay}
              countFor={(d) => lessonsOn(d).length}
            />
          )}
        </div>
      </header>

      <main
        aria-busy={loading}
        className="mx-auto w-full max-w-2xl flex-1 pt-4 lg:max-w-[1800px] pb-[max(3rem,env(safe-area-inset-bottom))] lg:pt-5"
      >
        {error && (
          <div className="mb-4 px-4 lg:px-6">
            <div
              role="alert"
              className="flex items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-red-800 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25"
            >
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

        {staleSince !== null && !error && (
          <div className="mb-4 px-4 lg:px-6">
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/25"
            >
              <CloudOff className="mt-px size-5 shrink-0" />
              <span className="min-w-0 flex-1 text-[13px] leading-5 font-medium">
                CIST зараз не відповідає. Показано збережений розклад станом на {formatDateTime(staleSince)}, тож
                останніх змін тут може не бути.
              </span>
              <button
                type="button"
                onClick={() => setReloadToken((t) => t + 1)}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-[13px] font-semibold transition-colors hover:bg-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25"
              >
                <RefreshCw className="size-3.5" />
                Оновити
              </button>
            </div>
          </div>
        )}

        {target.kind === "teacher" && (
          <div className="mb-4 flex flex-col gap-3 px-4 lg:mb-6 lg:flex-row lg:items-center lg:justify-between lg:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
                  {teacher?.fullName ?? targetName}
                </div>
                {teacher?.department && (
                  <div className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">{teacher.department}</div>
                )}
              </div>
              {targetName && (
                <a
                  href={teacherProfileUrl(targetName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold text-zinc-700 ring-1 ring-zinc-200 transition-colors outline-none hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-blue-500/50 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-800 dark:hover:bg-zinc-800"
                >
                  Профіль на nure.ua
                  <ExternalLink className="size-3.5 opacity-60" />
                </a>
              )}
            </div>
            <TypeFilter
              types={types}
              counts={typeCounts}
              total={lessons.length}
              value={activeType}
              onChange={setTypeFilter}
            />
          </div>
        )}

        {!loading && dates.length === 0 ? (
          <EmptyPeriod onPick={() => openPeriodSheet(false)} />
        ) : isDesktop ? (
          wrapBoard ? (
            <div
              className="grid gap-x-4 gap-y-8 px-6"
              style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${COLUMN_MIN + 40}px, 1fr))` }}
            >
              {dates.map((date) => (
                <DayColumn
                  key={date.getTime()}
                  date={date}
                  lessons={lessonsOn(date)}
                  nowMinutes={nowFor(date)}
                  variant="column"
                  context={context}
                  loading={loading}
                  skeletonCards={skeletonCards}
                />
              ))}
            </div>
          ) : (
            <ScrollArea scrollbars="horizontal" type="auto" viewportClassName="[&>div]:!block">
              <div
                className="grid items-start gap-4 px-6 pt-1 pb-4"
                style={{
                  gridTemplateColumns: `repeat(${dates.length}, minmax(${COLUMN_MIN}px, 1fr))`,
                  minWidth: dates.length * COLUMN_MIN + (dates.length - 1) * COLUMN_GAP + BOARD_PADDING,
                  maxWidth: dates.length < 4 ? dates.length * NARROW_COLUMN_MAX + BOARD_PADDING : undefined,
                }}
              >
                {dates.map((date) => (
                  <DayColumn
                    key={date.getTime()}
                    date={date}
                    lessons={lessonsOn(date)}
                    nowMinutes={nowFor(date)}
                    variant="column"
                    context={context}
                    loading={loading}
                    skeletonCards={skeletonCards}
                  />
                ))}
              </div>
            </ScrollArea>
          )
        ) : (
          <div>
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
                  context={context}
                  loading={loading}
                  skeletonCards={skeletonCards}
                />
              )}
            />
          </div>
        )}

        <LegendSection kind={target.kind} legend={shownLegend} loading={loading} onTeacher={openTeacher} />
      </main>
    </div>
  );

  return (
    <>
      {isDesktop ? (
        <ScrollArea className="h-dvh" viewportRef={shellRef} viewportClassName="[&>div]:!block">
          {content}
        </ScrollArea>
      ) : (
        content
      )}

      <PeriodSheet
        open={periodOpen}
        onClose={() => setPeriodOpen(false)}
        view={view}
        onPickPreset={(id) => setView(presetView(id))}
        onPickRange={(start, end) => setView({ mode: "range", start, end })}
        openOnCalendar={periodOnCalendar}
      />

      <TargetSheet
        open={targetOpen}
        onClose={() => setTargetOpen(false)}
        current={{ ...target, name: targetName }}
        myGroup={myGroup}
        recents={recents}
        onPickGroup={pickGroup}
        onPickTeacher={(t) => goTo(t, t.name)}
      />
    </>
  );
}

function EmptyPeriod({ onPick }: { onPick: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <CalendarSearch className="size-8 text-zinc-300 dark:text-zinc-600" />
      <p className="text-[14px] font-medium text-zinc-500 dark:text-zinc-400">У цьому періоді немає днів для показу</p>
      <Button onClick={onPick} variant="outline" className="h-10 px-5">
        Обрати інший період
      </Button>
    </div>
  );
}

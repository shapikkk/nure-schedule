import * as React from "react";
import { AlertCircle, Check, ChevronDown, GraduationCap, History, RefreshCw, Search, Users, X } from "lucide-react";
import {
  getGroups,
  getTeachers,
  type GroupEntry,
  type TargetKind,
  type TeacherEntry,
} from "@/app/api/schedule";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { searchEntries } from "@/lib/search";
import { sameTarget, type NamedTarget } from "@/lib/target";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  current: NamedTarget;
  myGroup: NamedTarget;
  recents: NamedTarget[];
  onPickGroup: (group: NamedTarget) => void;
  onPickTeacher: (teacher: NamedTarget) => void;
};

type Directory<T> = { items: T[] | null; error: string | null; reload: () => void };

function useDirectory<T>(load: () => Promise<T[]>, enabled: boolean): Directory<T> {
  const [items, setItems] = React.useState<T[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!enabled || items) return;
    let cancelled = false;
    setError(null);
    load()
      .then((result) => {
        if (!cancelled) setItems(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Не вдалося завантажити список");
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, items, load, attempt]);

  return { items, error, reload: () => setAttempt((n) => n + 1) };
}

const groupYear = (name: string) => Number(/-(\d{2})-\d+$/.exec(name)?.[1] ?? 0);

function sections<T>(items: T[], key: (item: T) => string, sort?: (a: T, b: T) => number) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const name = key(item) || "Інше";
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(item);
  }
  return [...map.entries()]
    .map(([name, list]) => ({ name, items: sort ? [...list].sort(sort) : list }))
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));
}

const finePointer = () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;

export function TargetSheet({ open, onClose, current, myGroup, recents, onPickGroup, onPickTeacher }: Props) {
  const [tab, setTab] = React.useState<TargetKind>(current.kind);
  const [query, setQuery] = React.useState("");
  const [expanded, setExpanded] = React.useState<string | null | undefined>(undefined);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setTab(current.kind);
    setQuery("");
    setExpanded(undefined);
  }, [open, current.kind]);

  const groups = useDirectory<GroupEntry>(getGroups, open);
  const teachers = useDirectory<TeacherEntry>(getTeachers, open && tab === "teacher");
  const directory = tab === "group" ? groups : teachers;

  const groupSections = React.useMemo(
    () =>
      sections(
        groups.items ?? [],
        (g) => g.faculty,
        (a, b) => groupYear(b.name) - groupYear(a.name) || a.name.localeCompare(b.name, "uk", { numeric: true }),
      ),
    [groups.items],
  );
  const teacherSections = React.useMemo(() => sections(teachers.items ?? [], (t) => t.department), [teachers.items]);

  const results = React.useMemo(() => {
    if (!query.trim()) return null;
    return tab === "group"
      ? searchEntries(groups.items ?? [], query, (g) => g.faculty)
      : searchEntries(teachers.items ?? [], query, (t) => `${t.fullName} ${t.department}`);
  }, [query, tab, groups.items, teachers.items]);

  const autoSection = React.useMemo(() => {
    if (current.kind !== tab) return null;
    if (tab === "group") return groups.items?.find((g) => g.id === current.id)?.faculty ?? null;
    return teachers.items?.find((t) => t.id === current.id)?.department ?? null;
  }, [current, tab, groups.items, teachers.items]);
  const openSection = expanded === undefined ? autoSection : expanded;

  const pick = (target: NamedTarget) => {
    if (target.kind === "group") onPickGroup(target);
    else onPickTeacher(target);
    onClose();
  };

  const tabRecents = recents.filter((item) => item.kind === tab && !sameTarget(item, myGroup)).slice(0, 5);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const first = results?.[0];
    if (first) pick({ kind: tab, id: first.id, name: first.name });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Чий розклад показати?"
      size="tall"
      initialFocus={finePointer() ? inputRef : undefined}
      subheader={
        <div className="flex flex-col gap-2.5 px-4 pt-2 pb-3">
          <div role="tablist" aria-label="Тип розкладу" className="grid grid-cols-2 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
            {(
              [
                ["group", "Групи", Users],
                ["teacher", "Викладачі", GraduationCap],
              ] as const
            ).map(([kind, label, Icon]) => (
              <button
                key={kind}
                type="button"
                role="tab"
                aria-selected={tab === kind}
                onClick={() => {
                  setTab(kind);
                  setExpanded(undefined);
                }}
                className={cn(
                  "flex h-9 items-center justify-center gap-2 rounded-lg text-[14px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
                  tab === kind
                    ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50"
                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200",
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} role="search" className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
            <input
              ref={inputRef}
              type="search"
              inputMode="search"
              enterKeyHint="go"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === "group" ? "Назва групи, напр. КІУКІу-25-1" : "Прізвище викладача"}
              aria-label={tab === "group" ? "Пошук групи" : "Пошук викладача"}
              className="h-11 w-full rounded-xl border border-zinc-200 bg-white pr-10 pl-9 text-[16px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Очистити пошук"
                className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
              >
                <X className="size-4" />
              </button>
            )}
          </form>
        </div>
      }
    >
      {directory.error && !directory.items ? (
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <AlertCircle className="size-6 text-red-500" />
          <p className="text-[14px] text-zinc-600 dark:text-zinc-300">{directory.error}</p>
          <button
            type="button"
            onClick={directory.reload}
            className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-4 py-2 text-[13px] font-semibold text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            <RefreshCw className="size-3.5" />
            Спробувати ще раз
          </button>
        </div>
      ) : results ? (
        !directory.items ? (
          <ListSkeleton />
        ) : results.length === 0 ? (
          <p className="px-4 py-12 text-center text-[14px] text-zinc-500 dark:text-zinc-400">
            Нічого не знайдено за запитом «{query.trim()}»
          </p>
        ) : (
          <ul className="flex flex-col">
            {results.map((entry) => (
              <li key={entry.id}>
                <Row
                  kind={tab}
                  name={entry.name}
                  detail={"faculty" in entry ? entry.faculty : `${entry.fullName} · ${entry.department}`}
                  selected={sameTarget(current, { kind: tab, id: entry.id })}
                  mine={tab === "group" && entry.id === myGroup.id}
                  onClick={() => pick({ kind: tab, id: entry.id, name: entry.name })}
                />
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className="flex flex-col gap-4">
          {(tab === "group" || tabRecents.length > 0) && (
            <div>
              <SectionLabel icon={<History className="size-3.5" />}>
                {tab === "group" ? "Моя та нещодавні" : "Нещодавні"}
              </SectionLabel>
              <ul className="flex flex-col">
                {tab === "group" && (
                  <li>
                    <Row
                      kind="group"
                      name={myGroup.name}
                      detail="Моя група"
                      selected={sameTarget(current, myGroup)}
                      mine
                      onClick={() => pick(myGroup)}
                    />
                  </li>
                )}
                {tabRecents.map((item) => (
                  <li key={`${item.kind}-${item.id}`}>
                    <Row
                      kind={item.kind}
                      name={item.name}
                      detail="Нещодавно переглянуто"
                      selected={sameTarget(current, item)}
                      onClick={() => pick(item)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <SectionLabel>{tab === "group" ? "Факультети" : "Кафедри"}</SectionLabel>
            {!directory.items ? (
              <ListSkeleton />
            ) : (
              <ul className="flex flex-col gap-0.5">
                {(tab === "group" ? groupSections : teacherSections).map((section) => {
                  const isOpen = openSection === section.name;
                  return (
                    <li key={section.name}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setExpanded(isOpen ? null : section.name)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors outline-none hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-blue-500/50 dark:hover:bg-zinc-800/70"
                      >
                        <span className="min-w-0 flex-1 text-[14px] leading-snug font-medium text-zinc-800 dark:text-zinc-200">
                          {section.name}
                        </span>
                        <span className="shrink-0 text-[12px] font-medium text-zinc-400 tabular-nums">
                          {section.items.length}
                        </span>
                        <ChevronDown
                          className={cn("size-4 shrink-0 text-zinc-400 transition-transform", isOpen && "rotate-180")}
                        />
                      </button>

                      {isOpen &&
                        (tab === "group" ? (
                          <div className="grid grid-cols-2 gap-1.5 px-2 pt-1 pb-3 min-[400px]:grid-cols-3 sm:grid-cols-4">
                            {(section.items as GroupEntry[]).map((group) => {
                              const selected = sameTarget(current, { kind: "group", id: group.id });
                              return (
                                <button
                                  key={group.id}
                                  type="button"
                                  onClick={() => pick({ kind: "group", id: group.id, name: group.name })}
                                  className={cn(
                                    "truncate rounded-lg px-2 py-2 text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
                                    selected
                                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                                      : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700",
                                  )}
                                >
                                  {group.name}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <ul className="flex flex-col pb-2 pl-2">
                            {(section.items as TeacherEntry[]).map((teacher) => (
                              <li key={teacher.id}>
                                <Row
                                  kind="teacher"
                                  name={teacher.name}
                                  detail={teacher.fullName}
                                  selected={sameTarget(current, { kind: "teacher", id: teacher.id })}
                                  onClick={() => pick({ kind: "teacher", id: teacher.id, name: teacher.name })}
                                />
                              </li>
                            ))}
                          </ul>
                        ))}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function SectionLabel({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 px-3 pt-1 pb-1.5 text-[11px] font-bold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
      {icon}
      {children}
    </div>
  );
}

type RowProps = {
  kind: TargetKind;
  name: string;
  detail: string;
  selected: boolean;
  mine?: boolean;
  onClick: () => void;
};

function Row({ kind, name, detail, selected, mine, onClick }: RowProps) {
  const Icon = kind === "teacher" ? GraduationCap : Users;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected || undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
        selected ? "bg-zinc-100 dark:bg-zinc-800" : "hover:bg-zinc-100 active:bg-zinc-200 dark:hover:bg-zinc-800/70",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl",
          kind === "teacher"
            ? "bg-violet-500/15 text-violet-600 dark:text-violet-400"
            : "bg-blue-500/15 text-blue-600 dark:text-blue-400",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2">
          <span className="truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">{name}</span>
          {mine && (
            <span className="shrink-0 rounded-full bg-blue-500/10 px-1.5 py-px text-[10px] font-bold tracking-wide text-blue-600 uppercase dark:text-blue-400">
              Моя
            </span>
          )}
        </span>
        <span className="truncate text-[12px] text-zinc-500 dark:text-zinc-400">{detail}</span>
      </span>
      {selected && <Check className="size-5 shrink-0 text-zinc-900 dark:text-zinc-100" />}
    </button>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-1 px-3 py-1" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-1.5">
          <Skeleton className="size-9 rounded-xl" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

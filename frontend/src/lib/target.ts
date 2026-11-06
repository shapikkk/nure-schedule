import type { Target, TargetKind } from "@/app/api/schedule";

export type NamedTarget = Target & { name: string };

export const DEFAULT_GROUP: NamedTarget = { kind: "group", id: 11881848, name: "КІУКІу-25-1" };

const MY_GROUP_KEY = "myGroup";
const RECENTS_KEY = "recentTargets";
const RECENTS_LIMIT = 8;

const isKind = (value: unknown): value is TargetKind => value === "group" || value === "teacher";

const isNamedTarget = (value: unknown): value is NamedTarget => {
  const candidate = value as NamedTarget | null;
  return (
    !!candidate &&
    isKind(candidate.kind) &&
    Number.isInteger(candidate.id) &&
    candidate.id > 0 &&
    typeof candidate.name === "string"
  );
};

const readJson = (key: string): unknown => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeJson = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
};

export const sameTarget = (a: Target, b: Target) => a.kind === b.kind && a.id === b.id;

export function readMyGroup(): NamedTarget {
  const stored = readJson(MY_GROUP_KEY);
  return isNamedTarget(stored) && stored.kind === "group" ? stored : DEFAULT_GROUP;
}

export function writeMyGroup(group: NamedTarget) {
  writeJson(MY_GROUP_KEY, { kind: "group", id: group.id, name: group.name });
}

export function readRecents(): NamedTarget[] {
  const stored = readJson(RECENTS_KEY);
  return Array.isArray(stored) ? stored.filter(isNamedTarget) : [];
}

export function pushRecent(target: NamedTarget): NamedTarget[] {
  const next = [target, ...readRecents().filter((item) => !sameTarget(item, target))].slice(0, RECENTS_LIMIT);
  writeJson(RECENTS_KEY, next);
  return next;
}

export function targetFromParams(params: URLSearchParams): Target | null {
  for (const kind of ["teacher", "group"] as const) {
    const raw = params.get(kind);
    if (raw && /^\d{1,12}$/.test(raw)) return { kind, id: Number(raw) };
  }
  return null;
}

export function targetSearch(target: Target, myGroup: Target): string {
  return sameTarget(target, myGroup) ? "" : `?${target.kind}=${target.id}`;
}

export const teacherProfileUrl = (name: string) => `https://nure.ua/?s=${encodeURIComponent(name.trim())}`;

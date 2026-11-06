import { apiUrl } from "@/constants/api";

export type TargetKind = "group" | "teacher";

export type Target = {
  kind: TargetKind;
  id: number;
};

export type TeacherRef = {
  id: number;
  name: string;
};

export type Lesson = {
  date: string;
  time: string;
  start: string;
  end: string;
  pair: number | null;
  subject: string;
  type: string;
  rooms: string[];
  online: boolean;
  groups: string[];
  teachers: TeacherRef[];
};

export type LegendPart = {
  type: string;
  hours: number;
  groups: string[];
  teachers: TeacherRef[];
};

export type LegendItem = {
  shortName: string;
  title: string;
  parts: LegendPart[];
};

export type ScheduleData = {
  name: string;
  lessons: Lesson[];
  legend: LegendItem[];
  stale: boolean;
  updatedAt: number | null;
};

export type GroupEntry = {
  id: number;
  name: string;
  faculty: string;
};

export type TeacherEntry = {
  id: number;
  name: string;
  fullName: string;
  department: string;
};

async function request<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(`${apiUrl}${path}`);
  for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value);

  let res: Response;
  try {
    res = await fetch(url.toString());
  } catch {
    throw new Error("Немає з'єднання з сервером");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Помилка сервера (${res.status})`);
  }
  return data as T;
}

export async function getSchedule(target: Target, firstDate: string, lastDate: string): Promise<ScheduleData> {
  const data = await request<Partial<ScheduleData>>("/schedule", {
    [target.kind === "teacher" ? "teacherId" : "groupId"]: String(target.id),
    firstDate,
    lastDate,
  });
  return {
    name: data.name ?? "",
    lessons: data.lessons ?? [],
    legend: data.legend ?? [],
    stale: data.stale ?? false,
    updatedAt: data.updatedAt ?? null,
  };
}

let groupsPromise: Promise<GroupEntry[]> | null = null;
let teachersPromise: Promise<TeacherEntry[]> | null = null;

export function getGroups(): Promise<GroupEntry[]> {
  groupsPromise ??= request<{ groups: GroupEntry[] }>("/groups")
    .then((data) => data.groups)
    .catch((err) => {
      groupsPromise = null;
      throw err;
    });
  return groupsPromise;
}

export function getTeachers(): Promise<TeacherEntry[]> {
  teachersPromise ??= request<{ teachers: TeacherEntry[] }>("/teachers")
    .then((data) => data.teachers)
    .catch((err) => {
      teachersPromise = null;
      throw err;
    });
  return teachersPromise;
}

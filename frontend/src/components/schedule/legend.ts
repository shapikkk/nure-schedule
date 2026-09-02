import type { LegendItem } from "@/app/api/schedule";

export type SubjectInfo = {
  /** Full course title, e.g. "Архітектура комп'ютерів". */
  title: string;
  /** "Росінський Д. М." — joined when a course lists several. */
  teacher: string;
};

const TEACHER_RE = /[А-ЯІЄЇҐ][а-яієїґ'’-]+\s+[А-ЯІЄЇҐ]\.\s?[А-ЯІЄЇҐ]\./g;

/**
 * Legend rows arrive as one dense string, e.g.
 *   "Архітектура комп'ютерів : Лк (32) - КІУКІу-25-1;КІУКІу-25-2, Росінський Д. М.:"
 * The part before " : " is the course title; trailing "Прізвище І. П." runs are
 * the teachers. Anything that doesn't fit the shape is skipped rather than
 * guessed at, so a card falls back to its abbreviation.
 */
export const parseLegendEntry = (fullName: string): SubjectInfo | null => {
  if (!fullName) return null;

  const [rawTitle] = fullName.split(" : ");
  const title = (rawTitle ?? "").replace(/^\*+/, "").trim();
  if (!title || title === fullName.trim()) return null;

  const teachers = [...new Set(fullName.match(TEACHER_RE) ?? [])];
  return { title, teacher: teachers.join(", ") };
};

export const buildSubjectIndex = (legend: LegendItem[]): Record<string, SubjectInfo> => {
  const index: Record<string, SubjectInfo> = {};
  for (const item of legend) {
    const parsed = parseLegendEntry(item.fullName);
    if (parsed) index[item.shortName] = parsed;
  }
  return index;
};

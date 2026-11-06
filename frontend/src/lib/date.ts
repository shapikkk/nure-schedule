export const pad = (n: number) => n.toString().padStart(2, "0");

/** Backend wire format: DD.MM.YYYY */
export const formatDate = (date: Date) =>
  `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;

/** ISO-ish key used for identity/comparison: YYYY-MM-DD */
export const toKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const fromKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const parseUADate = (dateStr: string) => {
  const [dd, mm, yyyy] = dateStr.split(".");
  return new Date(Number(yyyy), Number(mm) - 1, Number(dd));
};

export const startOfDay = (date: Date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const addDays = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return startOfDay(d);
};

/** Monday-based week start. */
export const startOfWeek = (date: Date) => {
  const d = startOfDay(date);
  const dayOfWeek = d.getDay() || 7;
  return addDays(d, 1 - dayOfWeek);
};

export const startOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

export const addMonths = (date: Date, months: number) =>
  new Date(date.getFullYear(), date.getMonth() + months, 1);

export const isSameDay = (a: Date, b: Date) => toKey(a) === toKey(b);

export const diffInDays = (a: Date, b: Date) =>
  Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86_400_000);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const weekdayShort = new Intl.DateTimeFormat("uk-UA", { weekday: "short" });
const weekdayLong = new Intl.DateTimeFormat("uk-UA", { weekday: "long" });
const dayMonth = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long" });
const dayMonthShort = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short" });
const monthOnly = new Intl.DateTimeFormat("uk-UA", { month: "long" });

/** "Пн" */
export const formatWeekdayShort = (date: Date) =>
  capitalize(weekdayShort.format(date).replace(".", ""));

/** "Понеділок" */
export const formatWeekdayLong = (date: Date) => capitalize(weekdayLong.format(date));

/** "3 вересня" */
export const formatDayMonth = (date: Date) => dayMonth.format(date);

/** "3 вер." */
export const formatDayMonthShort = (date: Date) => dayMonthShort.format(date);

/** "Вересень 2026" — built from parts because uk-UA appends a " р." suffix. */
export const formatMonthYear = (date: Date) =>
  `${capitalize(monthOnly.format(date))} ${date.getFullYear()}`;

/** "1 — 6 вересня" for a range, collapsing a shared month. */
export const formatRange = (start: Date, end: Date) => {
  if (isSameDay(start, end)) return formatDayMonth(start);
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()} — ${formatDayMonth(end)}`;
  }
  return `${formatDayMonthShort(start)} — ${formatDayMonthShort(end)}`;
};

/** Ukrainian weekday initials, Monday first — for calendar grid headers. */
export const WEEKDAY_INITIALS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

export const toMinutes = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} хв`;
  return rest === 0 ? `${hours} год` : `${hours} год ${rest} хв`;
};

export const pluralize = (count: number, one: string, few: string, many: string) => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
};

const dateTime = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export const formatDateTime = (timestamp: number) => dateTime.format(new Date(timestamp));

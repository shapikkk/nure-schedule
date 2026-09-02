import {
  addDays,
  diffInDays,
  formatDayMonth,
  formatRange,
  isSameDay,
  startOfDay,
  startOfWeek,
} from "@/lib/date";

/**
 * The whole header is driven by this one value. A preset ("Сьогодні",
 * "Наступний тиждень") is just a shorthand for producing one of these, which is
 * what lets the ‹ › stepper keep working past the preset the user picked.
 */
export type View =
  | { mode: "day"; anchor: Date }
  | { mode: "week"; anchor: Date }
  | { mode: "range"; start: Date; end: Date };

export type PresetId = "today" | "tomorrow" | "current_week" | "next_week" | "custom";

export const presetView = (id: Exclude<PresetId, "custom">): View => {
  const today = startOfDay(new Date());
  switch (id) {
    case "today":
      return { mode: "day", anchor: today };
    case "tomorrow":
      return { mode: "day", anchor: addDays(today, 1) };
    case "current_week":
      return { mode: "week", anchor: startOfWeek(today) };
    case "next_week":
      return { mode: "week", anchor: addDays(startOfWeek(today), 7) };
  }
};

/** The inclusive [first, last] the API is asked for. */
export const viewBounds = (view: View): { start: Date; end: Date } => {
  if (view.mode === "range") return { start: view.start, end: view.end };
  if (view.mode === "day") return { start: view.anchor, end: view.anchor };
  return { start: view.anchor, end: addDays(view.anchor, 6) };
};

/** ‹ › steps by the view's own unit, so the arrows always mean something. */
export const stepView = (view: View, direction: 1 | -1): View => {
  if (view.mode === "day") return { mode: "day", anchor: addDays(view.anchor, direction) };
  if (view.mode === "week") return { mode: "week", anchor: addDays(view.anchor, 7 * direction) };
  const span = diffInDays(view.end, view.start) + 1;
  return {
    mode: "range",
    start: addDays(view.start, span * direction),
    end: addDays(view.end, span * direction),
  };
};

/** Which preset row gets the checkmark — null once the user has stepped away. */
export const matchPreset = (view: View): PresetId | null => {
  if (view.mode === "range") return "custom";
  const today = startOfDay(new Date());
  if (view.mode === "day") {
    if (isSameDay(view.anchor, today)) return "today";
    if (isSameDay(view.anchor, addDays(today, 1))) return "tomorrow";
    return null;
  }
  const thisMonday = startOfWeek(today);
  if (isSameDay(view.anchor, thisMonday)) return "current_week";
  if (isSameDay(view.anchor, addDays(thisMonday, 7))) return "next_week";
  return null;
};

/** Big line in the header, e.g. "Поточний тиждень" or "Тиждень 15 — 20 вересня". */
export const viewTitle = (view: View): string => {
  const preset = matchPreset(view);
  switch (preset) {
    case "today":
      return "Сьогодні";
    case "tomorrow":
      return "Завтра";
    case "current_week":
      return "Поточний тиждень";
    case "next_week":
      return "Наступний тиждень";
  }
  if (view.mode === "day") return formatDayMonth(view.anchor);
  if (view.mode === "week") return "Тиждень";
  return "Обрані дати";
};

/** Muted second line: the concrete dates behind the title. */
export const viewSubtitle = (view: View): string => {
  const { start, end } = viewBounds(view);
  return formatRange(start, end);
};

/**
 * Days rendered as columns/pages. Mon–Fri always show (an empty weekday is
 * information); weekends only appear when something is actually scheduled.
 */
export const viewDates = (view: View, hasLessons: (date: Date) => boolean): Date[] => {
  const { start, end } = viewBounds(view);
  const dates: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const weekday = d.getDay();
    const isWeekend = weekday === 0 || weekday === 6;
    if (!isWeekend || hasLessons(d) || view.mode === "day") dates.push(d);
    if (dates.length > 400) break;
  }
  return dates;
};

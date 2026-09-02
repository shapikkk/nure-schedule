import * as React from "react";
import { CalendarRange, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { RangeCalendar, type DraftRange } from "./RangeCalendar";
import { formatRange, startOfDay } from "@/lib/date";
import { matchPreset, viewBounds, type PresetId, type View } from "./view";
import { cn } from "@/lib/utils";

const PRESET_ROWS: { id: Exclude<PresetId, "custom">; label: string; hint: string }[] = [
  { id: "today", label: "Сьогодні", hint: "Один день" },
  { id: "tomorrow", label: "Завтра", hint: "Один день" },
  { id: "current_week", label: "Поточний тиждень", hint: "Пн — Сб" },
  { id: "next_week", label: "Наступний тиждень", hint: "Пн — Сб" },
];

type Props = {
  open: boolean;
  onClose: () => void;
  view: View;
  onPickPreset: (id: Exclude<PresetId, "custom">) => void;
  onPickRange: (start: Date, end: Date) => void;
  /** Open straight into the calendar, e.g. when editing an existing range. */
  openOnCalendar?: boolean;
};

export function PeriodSheet({ open, onClose, view, onPickPreset, onPickRange, openOnCalendar }: Props) {
  const [step, setStep] = React.useState<"presets" | "calendar">("presets");
  const [draft, setDraft] = React.useState<DraftRange>(() => {
    const { start, end } = viewBounds(view);
    return { start, end };
  });

  // Reset to the requested entry point every time the sheet is opened.
  React.useEffect(() => {
    if (!open) return;
    setStep(openOnCalendar ? "calendar" : "presets");
    const { start, end } = viewBounds(view);
    setDraft({ start, end });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, openOnCalendar]);

  const active = matchPreset(view);
  const calendarStep = step === "calendar";

  const apply = () => {
    onPickRange(startOfDay(draft.start), startOfDay(draft.end ?? draft.start));
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        calendarStep ? (
          <span className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep("presets")}
              aria-label="Назад"
              className="-ml-2 flex size-8 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="size-5" />
            </button>
            Оберіть період
          </span>
        ) : (
          "Показати розклад"
        )
      }
      footer={
        calendarStep ? (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold tracking-widest text-zinc-400 uppercase dark:text-zinc-500">
                Обрано
              </div>
              <div className="truncate text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">
                {draft.end ? formatRange(draft.start, draft.end) : "Оберіть кінцеву дату"}
              </div>
            </div>
            <Button onClick={apply} className="h-11 shrink-0 px-6 font-semibold">
              Застосувати
            </Button>
          </div>
        ) : undefined
      }
    >
      {calendarStep ? (
        <RangeCalendar value={draft} onChange={setDraft} />
      ) : (
        <div className="flex flex-col gap-1 px-2 pb-2">
          {PRESET_ROWS.map((row) => {
            const selected = active === row.id;
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => {
                  onPickPreset(row.id);
                  onClose();
                }}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors",
                  selected
                    ? "bg-zinc-100 dark:bg-zinc-800"
                    : "hover:bg-zinc-50 active:bg-zinc-100 dark:hover:bg-zinc-800/60 dark:active:bg-zinc-800",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">{row.label}</div>
                  <div className="text-[13px] text-zinc-500 dark:text-zinc-400">{row.hint}</div>
                </div>
                {selected && <Check className="size-5 shrink-0 text-zinc-900 dark:text-zinc-100" />}
              </button>
            );
          })}

          <div className="my-1 h-px bg-zinc-100 dark:bg-zinc-800" />

          <button
            type="button"
            onClick={() => setStep("calendar")}
            className={cn(
              "flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors",
              active === "custom"
                ? "bg-zinc-100 dark:bg-zinc-800"
                : "hover:bg-zinc-50 active:bg-zinc-100 dark:hover:bg-zinc-800/60 dark:active:bg-zinc-800",
            )}
          >
            <CalendarRange className="size-5 shrink-0 text-zinc-500 dark:text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">Обрані дати</div>
              <div className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
                {active === "custom" ? formatRange(draft.start, draft.end ?? draft.start) : "Довільний діапазон"}
              </div>
            </div>
            <ChevronRight className="size-5 shrink-0 text-zinc-400 dark:text-zinc-500" />
          </button>
        </div>
      )}
    </Sheet>
  );
}

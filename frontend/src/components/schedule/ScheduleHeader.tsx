import { ChevronDown, ChevronLeft, ChevronRight, Moon, RotateCcw, Sun } from "lucide-react";
import type { Theme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";
import { viewSubtitle, viewTitle, type View } from "./view";

type Props = {
  groupName: string;
  view: View;
  onStep: (direction: 1 | -1) => void;
  onOpenPeriod: () => void;
  onResetToToday: () => void;
  /** Shows the "back to today" affordance only when it would do something. */
  showReset: boolean;
  theme: Theme;
  onToggleTheme: () => void;
};

export function ScheduleHeader({
  groupName,
  view,
  onStep,
  onOpenPeriod,
  onResetToToday,
  showReset,
  theme,
  onToggleTheme,
}: Props) {
  return (
    <div className="flex flex-col gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 md:px-6 md:pt-3">
      <div className="flex items-center gap-2">
        <img src="/favicon.svg" alt="" className="size-6 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          {groupName || "Завантаження…"}
        </span>

        {showReset && (
          <button
            type="button"
            onClick={onResetToToday}
            className="flex h-9 items-center gap-1.5 rounded-full bg-zinc-100 px-3 text-[13px] font-semibold text-zinc-700 transition-colors active:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:active:bg-zinc-700"
          >
            <RotateCcw className="size-3.5" />
            Сьогодні
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Світла тема" : "Темна тема"}
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 active:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          {theme === "dark" ? <Moon className="size-5" /> : <Sun className="size-5" />}
        </button>
      </div>

      {/* Stepper: the common "next week" move costs one tap, no sheet. */}
      <div className="flex items-center gap-1">
        <StepButton direction={-1} onStep={onStep} />

        <button
          type="button"
          onClick={onOpenPeriod}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-center rounded-2xl px-3 py-1.5 transition-colors",
            "hover:bg-zinc-100 active:bg-zinc-200 dark:hover:bg-zinc-800 dark:active:bg-zinc-700",
          )}
        >
          <span className="flex max-w-full items-center gap-1">
            <span className="truncate text-[15px] font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {viewTitle(view)}
            </span>
            <ChevronDown className="size-4 shrink-0 text-zinc-400" />
          </span>
          <span className="truncate text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
            {viewSubtitle(view)}
          </span>
        </button>

        <StepButton direction={1} onStep={onStep} />
      </div>
    </div>
  );
}

function StepButton({ direction, onStep }: { direction: 1 | -1; onStep: (d: 1 | -1) => void }) {
  const Icon = direction === -1 ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={() => onStep(direction)}
      aria-label={direction === -1 ? "Попередній період" : "Наступний період"}
      className="flex size-10 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 active:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:active:bg-zinc-700"
    >
      <Icon className="size-5" />
    </button>
  );
}

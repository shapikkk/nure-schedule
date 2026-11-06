import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Moon,
  Sun,
  Users,
} from "lucide-react";
import type { TargetKind } from "@/app/api/schedule";
import type { Theme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";
import { viewSubtitle, viewTitle, type View } from "./view";

type Props = {
  targetKind: TargetKind;
  targetName: string;
  isMyGroup: boolean;
  myGroupName: string;
  onOpenTarget: () => void;
  onGoHome: () => void;
  view: View;
  onStep: (direction: 1 | -1) => void;
  onOpenPeriod: () => void;
  onResetToToday: () => void;
  showReset: boolean;
  theme: Theme;
  onToggleTheme: () => void;
};

const ICON_BUTTON =
  "flex size-10 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors outline-none hover:bg-zinc-200/60 focus-visible:ring-2 focus-visible:ring-blue-500/50 active:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:active:bg-zinc-700";

export function ScheduleHeader({
  targetKind,
  targetName,
  isMyGroup,
  myGroupName,
  onOpenTarget,
  onGoHome,
  view,
  onStep,
  onOpenPeriod,
  onResetToToday,
  showReset,
  theme,
  onToggleTheme,
}: Props) {
  const TargetIcon = targetKind === "teacher" ? GraduationCap : Users;
  const caption = targetKind === "teacher" ? "Викладач" : isMyGroup ? "Моя група" : "Група";

  const resetButton = showReset && (
    <button
      type="button"
      onClick={onResetToToday}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-blue-500/10 px-3 text-[13px] font-semibold text-blue-600 transition-colors outline-none hover:bg-blue-500/15 focus-visible:ring-2 focus-visible:ring-blue-500/50 active:bg-blue-500/20 dark:text-blue-400"
    >
      <CalendarDays className="size-4" />
      Сьогодні
    </button>
  );

  const themeButton = (
    <button
      type="button"
      onClick={onToggleTheme}
      aria-label={theme === "dark" ? "Увімкнути світлу тему" : "Увімкнути темну тему"}
      title={theme === "dark" ? "Світла тема" : "Темна тема"}
      className={ICON_BUTTON}
    >
      {theme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );

  return (
    <div className="flex flex-col gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 lg:flex-row lg:items-center lg:gap-4 lg:px-6 lg:py-3">
      <div className="flex min-w-0 items-center gap-1 lg:flex-1">
        {!isMyGroup && (
          <button
            type="button"
            onClick={onGoHome}
            aria-label={`Повернутися до групи ${myGroupName}`}
            title={`До групи ${myGroupName}`}
            className={cn(ICON_BUTTON, "-ml-1")}
          >
            <ArrowLeft className="size-5" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenTarget}
          aria-label={`${caption}: ${targetName || "завантаження"}. Змінити`}
          className="group flex min-w-0 items-center gap-2.5 rounded-2xl py-1 pr-2 pl-1 text-left transition-colors outline-none hover:bg-zinc-200/60 focus-visible:ring-2 focus-visible:ring-blue-500/50 active:bg-zinc-200 lg:max-w-md dark:hover:bg-zinc-800/80 dark:active:bg-zinc-800"
        >
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl",
              targetKind === "teacher"
                ? "bg-violet-500/15 text-violet-600 dark:text-violet-400"
                : "bg-blue-500/15 text-blue-600 dark:text-blue-400",
            )}
          >
            <TargetIcon className="size-[18px]" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[11px] leading-4 font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              {caption}
            </span>
            <span className="flex min-w-0 items-center gap-1">
              <span className="truncate text-[16px] leading-5 font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {targetName || "Завантаження…"}
              </span>
              <ChevronDown className="size-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-y-px" />
            </span>
          </span>
        </button>

        <div className="ml-auto flex shrink-0 items-center gap-1 lg:hidden">
          {resetButton}
          {themeButton}
        </div>
      </div>

      <div className="flex items-center gap-1 rounded-2xl bg-zinc-200/50 p-1 lg:w-[22rem] dark:bg-zinc-900">
        <StepButton direction={-1} onStep={onStep} />
        <button
          type="button"
          onClick={onOpenPeriod}
          className="flex min-w-0 flex-1 flex-col items-center rounded-xl px-2 py-1 transition-colors outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-blue-500/50 active:bg-white dark:hover:bg-zinc-800 dark:active:bg-zinc-800"
        >
          <span className="flex max-w-full items-center gap-1">
            <span className="truncate text-[14px] leading-5 font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {viewTitle(view)}
            </span>
            <ChevronDown className="size-3.5 shrink-0 text-zinc-400" />
          </span>
          <span className="truncate text-[12px] leading-4 font-medium text-zinc-500 dark:text-zinc-400">
            {viewSubtitle(view)}
          </span>
        </button>
        <StepButton direction={1} onStep={onStep} />
      </div>

      <div className="hidden shrink-0 items-center justify-end gap-1 lg:flex lg:flex-1">
        {resetButton}
        {themeButton}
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
      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-zinc-600 transition-colors outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-blue-500/50 active:bg-white dark:text-zinc-300 dark:hover:bg-zinc-800 dark:active:bg-zinc-800"
    >
      <Icon className="size-5" />
    </button>
  );
}

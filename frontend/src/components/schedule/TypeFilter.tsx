import { cn } from "@/lib/utils";
import { typeStyle } from "./lessonType";

type Props = {
  types: string[];
  counts: Record<string, number>;
  total: number;
  value: string | null;
  onChange: (type: string | null) => void;
};

const CHIP =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50";

export function TypeFilter({ types, counts, total, value, onChange }: Props) {
  if (types.length < 2) return null;

  const options: { key: string | null; label: string; count: number; dot?: string }[] = [
    { key: null, label: "Усі", count: total },
    ...types.map((type) => {
      const style = typeStyle(type);
      return { key: type, label: style.plural === "Інші" ? type : style.plural, count: counts[type] ?? 0, dot: style.dot };
    }),
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Тип заняття"
      className="no-scrollbar -mx-4 -my-1 flex gap-1.5 overflow-x-auto px-4 py-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
    >
      {options.map((option) => {
        const active = option.key === value;
        return (
          <button
            key={option.key ?? "all"}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.key)}
            className={cn(
              CHIP,
              active
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:bg-zinc-800",
            )}
          >
            {option.dot && <span className={cn("size-2 rounded-full", option.dot)} />}
            {option.label}
            <span className={cn("tabular-nums", active ? "opacity-60" : "text-zinc-400 dark:text-zinc-500")}>
              {option.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

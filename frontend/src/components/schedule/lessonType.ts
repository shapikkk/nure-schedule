export type TypeStyle = {
  label: string;
  plural: string;
  rail: string;
  badge: string;
  dot: string;
};

const NEUTRAL: TypeStyle = {
  label: "Заняття",
  plural: "Інші",
  rail: "bg-zinc-300 dark:bg-zinc-700",
  badge: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  dot: "bg-zinc-400",
};

const STYLES: { match: string[]; style: TypeStyle }[] = [
  {
    match: ["лк", "лек"],
    style: {
      label: "Лекція",
      plural: "Лекції",
      rail: "bg-amber-400 dark:bg-amber-500",
      badge: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
      dot: "bg-amber-500",
    },
  },
  {
    match: ["пз", "прак"],
    style: {
      label: "Практична",
      plural: "Практичні",
      rail: "bg-orange-500",
      badge: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
      dot: "bg-orange-500",
    },
  },
  {
    match: ["лб", "лаб"],
    style: {
      label: "Лабораторна",
      plural: "Лабораторні",
      rail: "bg-blue-500",
      badge: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
      dot: "bg-blue-500",
    },
  },
  {
    match: ["ісп", "isp", "екз"],
    style: {
      label: "Іспит",
      plural: "Іспити",
      rail: "bg-red-500",
      badge: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
      dot: "bg-red-500",
    },
  },
  {
    match: ["зал", "zal"],
    style: {
      label: "Залік",
      plural: "Заліки",
      rail: "bg-cyan-500",
      badge: "bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300",
      dot: "bg-cyan-500",
    },
  },
  {
    match: ["кнс", "конс"],
    style: {
      label: "Консультація",
      plural: "Консультації",
      rail: "bg-purple-500",
      badge: "bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300",
      dot: "bg-purple-500",
    },
  },
];

export const typeRank = (type?: string): number => {
  if (!type) return STYLES.length;
  const t = type.toLowerCase();
  const index = STYLES.findIndex(({ match }) => match.some((m) => t.includes(m)));
  return index === -1 ? STYLES.length : index;
};

export const typeStyle = (type?: string): TypeStyle => {
  if (!type) return NEUTRAL;
  const t = type.toLowerCase();
  return STYLES.find(({ match }) => match.some((m) => t.includes(m)))?.style ?? NEUTRAL;
};

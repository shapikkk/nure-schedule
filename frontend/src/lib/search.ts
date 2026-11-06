const FOLD: Record<string, string> = {
  "і": "и",
  "ї": "и",
  "ы": "и",
  "й": "и",
  "є": "е",
  "э": "е",
  "ё": "е",
  "ґ": "г",
  "a": "а",
  "b": "в",
  "c": "с",
  "e": "е",
  "h": "н",
  "i": "и",
  "k": "к",
  "m": "м",
  "o": "о",
  "p": "р",
  "t": "т",
  "x": "х",
  "y": "у",
};

export const normalizeSearch = (text: string) =>
  Array.from(text.toLowerCase().replace(/[\s\-–—'’ʼ`".,_()]/g, ""), (char) => FOLD[char] ?? char).join("");

type Searchable = { name: string };

export function searchEntries<T extends Searchable>(
  entries: T[],
  query: string,
  extra: (entry: T) => string = () => "",
  limit = 60,
): T[] {
  const needle = normalizeSearch(query);
  if (!needle) return [];

  const ranked: { entry: T; rank: number }[] = [];
  for (const entry of entries) {
    const name = normalizeSearch(entry.name);
    let rank = -1;
    if (name.startsWith(needle)) rank = 0;
    else if (name.includes(needle)) rank = 1;
    else if (normalizeSearch(extra(entry)).includes(needle)) rank = 2;
    if (rank >= 0) ranked.push({ entry, rank });
  }

  return ranked
    .sort((a, b) => a.rank - b.rank || a.entry.name.localeCompare(b.entry.name, "uk", { numeric: true }))
    .slice(0, limit)
    .map(({ entry }) => entry);
}

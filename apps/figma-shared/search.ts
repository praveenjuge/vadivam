import { editDistance } from "./names";

export interface SearchEntry {
  name: string;
  compact: string;
  words: string;
  tags: readonly string[];
  categories: readonly string[];
  categoryTitles: readonly string[];
}

export interface SearchOptions {
  category?: string;
  looseNames?: boolean;
  typos?: boolean;
  shortestFirst?: boolean;
}

export function nameFields(
  name: string,
): Pick<SearchEntry, "name" | "compact" | "words"> {
  return {
    name,
    compact: name.replace(/-/g, ""),
    words: name.replace(/-/g, " "),
  };
}

export function searchTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

const nameTerm = (term: string, { looseNames }: SearchOptions) =>
  looseNames ? term.replace(/[^a-z0-9-]/g, "") : term;

function termRank(
  entry: SearchEntry,
  term: string,
  options: SearchOptions,
): number {
  const name = nameTerm(term, options);
  const compactTerm = options.looseNames ? name.replace(/-/g, "") : term;
  if (compactTerm) {
    if (entry.name === name || entry.compact === compactTerm) return 0;
    if (entry.name.startsWith(name) || entry.compact.startsWith(compactTerm))
      return 1;
    if (
      entry.name.includes(name) ||
      entry.words.includes(name) ||
      entry.compact.includes(compactTerm)
    )
      return 2;
  }
  const words = name && name !== term ? [term, name] : [term];
  if (entry.tags.some((tag) => words.some((word) => tag.startsWith(word))))
    return 3;
  if (entry.tags.some((tag) => words.some((word) => tag.includes(word))))
    return 4;
  if (
    entry.categoryTitles.some((title) =>
      words.some((word) => title.includes(word)),
    )
  )
    return 5;
  if (!options.typos) return -1;
  const limit = compactTerm.length >= 7 ? 2 : 1;
  return compactTerm.length >= 3 &&
    editDistance(entry.compact, compactTerm, limit) <= limit
    ? 6
    : -1;
}

export function rankEntry(
  entry: SearchEntry,
  terms: readonly string[],
  options: SearchOptions = {},
): number {
  if (options.category && !entry.categories.includes(options.category))
    return -1;
  if (terms.length === 0) return 0;
  const nameTerms = terms.map((term) => nameTerm(term, options));
  const joined = nameTerms.join("-");
  if (
    terms.length > 1 &&
    nameTerms.every(Boolean) &&
    entry.name.includes(joined)
  ) {
    return entry.name === joined ? 0 : entry.name.startsWith(joined) ? 1 : 2;
  }
  let rank = 0;
  for (const term of terms) {
    const termRanked = termRank(entry, term, options);
    if (termRanked < 0) return -1;
    rank = Math.max(rank, termRanked);
  }
  return rank;
}

export function searchIcons<Entry extends SearchEntry>(
  entries: readonly Entry[],
  query: string,
  options: SearchOptions = {},
): Entry[] {
  const terms = searchTerms(query);
  const ranked: Array<{ entry: Entry; rank: number }> = [];
  for (const entry of entries) {
    const rank = rankEntry(entry, terms, options);
    if (rank >= 0) ranked.push({ entry, rank });
  }
  const byLength = options.shortestFirst && terms.length > 0;
  return ranked
    .sort(
      (left, right) =>
        left.rank - right.rank ||
        (byLength ? left.entry.name.length - right.entry.name.length : 0),
    )
    .map(({ entry }) => entry);
}

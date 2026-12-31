import { nameFields, type SearchEntry } from "../../../../figma-shared/search";
import { fetchJson } from "./paths";

type IndexRow = [
  name: string,
  tags: string[],
  categories: string,
  chunk: number,
];

export type SearchIndex = {
  categories: Record<string, string>;
  chunks: { outline: string; solid: string }[];
  icons: IndexRow[];
};

export const loadIndex = (url: string) => fetchJson<SearchIndex>(url);

export function indexedFields(
  [name, tags, ids]: IndexRow,
  index: SearchIndex,
): SearchEntry {
  const categories = ids.split(" ");
  return {
    ...nameFields(name),
    tags,
    categories,
    categoryTitles: categories.map((id) =>
      (index.categories[id] ?? id).toLowerCase(),
    ),
  };
}

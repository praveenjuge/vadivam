import { nameFields, type SearchEntry } from "../../../../figma-shared/search";
import { defaultStyle, iconPagePath, type IconStyle } from "../site";
import { drawPaths, loadPaths, markStyle, readPaths } from "./paths";

export type Entry = SearchEntry & {
  tile: HTMLAnchorElement;
  clone?: HTMLAnchorElement;
  chunk: HTMLElement;
  drawings: Partial<Record<IconStyle, string[]>>;
};

export const nameOf = (tile: Element | null) =>
  tile?.getAttribute("aria-label") ?? "";

export const tileFrom = (event: Event) =>
  (event.target as HTMLElement).closest<HTMLAnchorElement>(".icon-tiles > a");

export const isPlainClick = (event: MouseEvent) =>
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
  event.button === 0;

export const inView = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
};

export function createGrid(element: HTMLElement, signal: AbortSignal) {
  const entriesByChunk = new Map(
    Array.from(
      element.querySelectorAll<HTMLElement>(":scope > .icon-chunk"),
      (chunk): [HTMLElement, Entry[]] => [
        chunk,
        Array.from(
          chunk.querySelectorAll<HTMLAnchorElement>(":scope > a"),
          (tile) => ({
            tile,
            chunk,
            ...nameFields(nameOf(tile)),
            tags: [],
            categories: [],
            categoryTitles: [],
            drawings: {},
          }),
        ),
      ],
    ),
  );
  const chunks = [...entriesByChunk.keys()];
  const entries = [...entriesByChunk.values()].flat();
  const entryByName = new Map(entries.map((entry) => [entry.name, entry]));

  let style = defaultStyle;
  const load = async (chunk: HTMLElement, wanted: IconStyle = style) => {
    if (wanted === defaultStyle) return;
    const paths = await loadPaths(chunk.dataset[wanted] ?? "");
    for (const entry of entriesByChunk.get(chunk) ?? [])
      entry.drawings[wanted] = paths[entry.name];
  };

  const paths = (entry: Entry) => {
    entry.drawings[defaultStyle] ??= readPaths(entry.tile);
    return entry.drawings[style];
  };

  const paint = (tile: HTMLAnchorElement, entry: Entry) => {
    const painting = style;
    if ((tile.dataset.style ?? defaultStyle) === painting) return;
    const drawn = paths(entry);
    if (!drawn) {
      load(entry.chunk).then(
        () => paint(tile, entry),
        () => {},
      );
      return;
    }
    drawPaths(tile.firstElementChild!, drawn);
    markStyle(tile, painting);
    tile.setAttribute("href", iconPagePath(entry.name, painting));
  };
  const paintChunk = (chunk: HTMLElement) => {
    for (const entry of entriesByChunk.get(chunk) ?? [])
      paint(entry.tile, entry);
  };
  const chunksInView = () => chunks.filter(inView);

  const nearChunks = new Set<HTMLElement>();
  const observer = new IntersectionObserver(
    (observed) => {
      for (const item of observed) {
        const chunk = item.target as HTMLElement;
        if (!item.isIntersecting) nearChunks.delete(chunk);
        else {
          nearChunks.add(chunk);
          paintChunk(chunk);
        }
      }
    },
    { rootMargin: "50% 0px" },
  );
  for (const chunk of chunks) observer.observe(chunk);
  signal.addEventListener("abort", () => observer.disconnect());

  return {
    element,
    entries,
    entryByName,
    get style() {
      return style;
    },
    setStyle(next: IconStyle) {
      style = next;
      for (const chunk of new Set([...chunksInView(), ...nearChunks]))
        paintChunk(chunk);
    },
    paths,
    paint,
    load,
    chunksInView,
  };
}

export type Grid = ReturnType<typeof createGrid>;

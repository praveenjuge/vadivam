import { nameFields, type SearchEntry } from "../../../../figma-shared/search";
import { iconPagePath, type IconStyle } from "../site";

export type Entry = SearchEntry & {
  card: HTMLAnchorElement;
  clone?: HTMLAnchorElement;
  chunk: number;
  outline?: string[];
  solid?: string[];
};

export const nameOf = (card: Element | null) =>
  card?.getAttribute("aria-label") ?? "";

export const cardFrom = (event: Event) =>
  (event.target as HTMLElement).closest<HTMLAnchorElement>(".icon-chunk > a");

export const inView = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
};

const fetchJson = (url: string) =>
  fetch(url).then((response) =>
    response.ok
      ? response.json()
      : Promise.reject(new Error(`HTTP ${response.status}`)),
  );

const pathData = (tile: Element) =>
  Array.from(
    tile.querySelectorAll("path"),
    (path) => path.getAttribute("d") ?? "",
  );

const svgPath = (d: string) => {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  return path;
};

export function createGrid(gridElement: HTMLElement, signal: AbortSignal) {
  const chunkElements = Array.from(
    gridElement.querySelectorAll<HTMLElement>(":scope > .icon-chunk"),
  );
  const chunkEntries: Entry[][] = chunkElements.map((chunkElement, chunk) =>
    Array.from(
      chunkElement.querySelectorAll<HTMLAnchorElement>(":scope > a"),
      (card) => ({
        card,
        chunk,
        ...nameFields(nameOf(card)),
        tags: [],
        categories: [],
        categoryTitles: [],
      }),
    ),
  );
  const entries = chunkEntries.flat();
  const entryByName = new Map(entries.map((entry) => [entry.name, entry]));

  let style: IconStyle = "outline";
  const solidLoads = new Map<number, Promise<void>>();
  const loadSolidChunk = (chunk: number) => {
    let promise = solidLoads.get(chunk);
    if (!promise) {
      promise = fetchJson(chunkElements[chunk]?.dataset.solid ?? "")
        .then((paths: string[][]) => {
          chunkEntries[chunk]?.forEach(
            (entry, index) => (entry.solid = paths[index]),
          );
        })
        .catch((error) => {
          solidLoads.delete(chunk);
          throw error;
        });
      solidLoads.set(chunk, promise);
    }
    return promise;
  };

  const paths = (entry: Entry) => {
    entry.outline ??= pathData(entry.card);
    return style === "solid" ? entry.solid : entry.outline;
  };

  const paint = (tile: HTMLAnchorElement, entry: Entry) => {
    const painting = style;
    if ((tile.dataset.style ?? "outline") === painting) return;
    const drawn = paths(entry);
    if (!drawn) {
      loadSolidChunk(entry.chunk).then(
        () => paint(tile, entry),
        () => {},
      );
      return;
    }
    tile.firstElementChild?.replaceChildren(...drawn.map(svgPath));
    if (painting === "solid") tile.dataset.style = "solid";
    else delete tile.dataset.style;
    tile.setAttribute("href", iconPagePath(entry.name, painting));
  };
  const paintChunk = (chunk: number) => {
    for (const entry of chunkEntries[chunk] ?? []) paint(entry.card, entry);
  };
  const chunksInView = () =>
    chunkElements.flatMap((chunkElement, chunk) =>
      inView(chunkElement) ? [chunk] : [],
    );

  const nearChunks = new Set<number>();
  const chunkObserver = new IntersectionObserver(
    (observed) => {
      for (const item of observed) {
        const chunk = chunkElements.indexOf(item.target as HTMLElement);
        if (!item.isIntersecting) nearChunks.delete(chunk);
        else {
          nearChunks.add(chunk);
          paintChunk(chunk);
        }
      }
    },
    { rootMargin: "50% 0px" },
  );
  for (const chunkElement of chunkElements) chunkObserver.observe(chunkElement);
  signal.addEventListener("abort", () => chunkObserver.disconnect());

  return {
    element: gridElement,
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
    loadSolidChunk,
    chunksInView,
  };
}

export type Grid = ReturnType<typeof createGrid>;

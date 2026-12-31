import { nameFields, type SearchEntry } from "../../../../figma-shared/search";
import { iconPagePath, type IconStyle } from "../site";
import { drawPaths, loadPaths, markStyle, readPaths } from "./paths";

export type Entry = SearchEntry & {
  tile: HTMLAnchorElement;
  clone?: HTMLAnchorElement;
  group: HTMLElement;
  outline?: string[];
  solid?: string[];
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
  const entriesByGroup = new Map(
    Array.from(
      element.querySelectorAll<HTMLElement>(":scope > .icon-group"),
      (group): [HTMLElement, Entry[]] => [
        group,
        Array.from(
          group.querySelectorAll<HTMLAnchorElement>(".icon-tiles > a"),
          (tile) => ({
            tile,
            group,
            ...nameFields(nameOf(tile)),
            tags: [],
            categories: [],
            categoryTitles: [],
          }),
        ),
      ],
    ),
  );
  const groups = [...entriesByGroup.keys()];
  const entries = [...entriesByGroup.values()].flat();
  const entryByName = new Map(entries.map((entry) => [entry.name, entry]));

  let style: IconStyle = "outline";
  const loadSolid = async (group: HTMLElement) => {
    const paths = await loadPaths(group.dataset.solid ?? "");
    for (const entry of entriesByGroup.get(group) ?? [])
      entry.solid = paths[entry.name];
  };

  const paths = (entry: Entry) => {
    entry.outline ??= readPaths(entry.tile);
    return style === "solid" ? entry.solid : entry.outline;
  };

  const paint = (tile: HTMLAnchorElement, entry: Entry) => {
    const painting = style;
    if ((tile.dataset.style ?? "outline") === painting) return;
    const drawn = paths(entry);
    if (!drawn) {
      loadSolid(entry.group).then(
        () => paint(tile, entry),
        () => {},
      );
      return;
    }
    drawPaths(tile.firstElementChild!, drawn);
    markStyle(tile, painting);
    tile.setAttribute("href", iconPagePath(entry.name, painting));
  };
  const paintGroup = (group: HTMLElement) => {
    for (const entry of entriesByGroup.get(group) ?? [])
      paint(entry.tile, entry);
  };
  const groupsInView = () => groups.filter(inView);

  const nearGroups = new Set<HTMLElement>();
  const observer = new IntersectionObserver(
    (observed) => {
      for (const item of observed) {
        const group = item.target as HTMLElement;
        if (!item.isIntersecting) nearGroups.delete(group);
        else {
          nearGroups.add(group);
          paintGroup(group);
        }
      }
    },
    { rootMargin: "50% 0px" },
  );
  for (const group of groups) observer.observe(group);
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
      for (const group of new Set([...groupsInView(), ...nearGroups]))
        paintGroup(group);
    },
    paths,
    paint,
    loadSolid,
    groupsInView,
  };
}

export type Grid = ReturnType<typeof createGrid>;

import {
  defaultStyle,
  setUrlParams,
  styleParam,
  type IconStyle,
} from "../site";
import { inView, type Entry, type Grid } from "./grid";
import type { Search } from "./search";

const choices = (group: HTMLElement) =>
  Array.from(group.querySelectorAll<HTMLInputElement>("input"));

export function onStyleChoice(
  group: HTMLElement,
  listener: (style: IconStyle) => void,
) {
  group.addEventListener("change", (event) =>
    listener((event.target as HTMLInputElement).value as IconStyle),
  );
}

export function showStyle(group: HTMLElement, style: IconStyle) {
  for (const input of choices(group)) input.checked = input.value === style;
}

export function createStyleSwitch(
  grid: Grid,
  search: Search,
  drawnEntry: () => Entry,
) {
  const group = document.querySelector<HTMLElement>("#iconStyle")!;
  const listeners = new Set<() => void>();
  let requestedStyle = defaultStyle;

  const setStyle = async (style: IconStyle, { updateUrl = true } = {}) => {
    requestedStyle = style;
    showStyle(group, style);
    if (style === grid.style) return;
    const resultsInView = search
      .shown()
      .filter((entry) => entry.clone && inView(entry.clone));
    const needed = new Set([
      ...grid.chunksInView(),
      ...resultsInView.map((entry) => entry.chunk),
      drawnEntry().chunk,
    ]);
    try {
      await Promise.all(Array.from(needed, (chunk) => grid.load(chunk, style)));
    } catch {
      if (requestedStyle === style) {
        requestedStyle = grid.style;
        showStyle(group, grid.style);
      }
      return;
    }
    if (requestedStyle !== style) return;
    grid.setStyle(style);
    for (const entry of search.shown()) search.tileOf(entry);
    for (const listener of listeners) listener();
    if (updateUrl) setUrlParams({ style: styleParam(style) });
  };

  onStyleChoice(group, setStyle);
  for (const input of choices(group))
    input.parentElement!.addEventListener(
      "pointerenter",
      () => {
        for (const chunk of grid.chunksInView())
          grid.load(chunk, input.value as IconStyle).catch(() => {});
      },
      { once: true },
    );

  return {
    setStyle,
    onChange(listener: () => void) {
      listeners.add(listener);
    },
  };
}

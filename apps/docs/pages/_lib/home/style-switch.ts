import { setUrlParams, styleParam, type IconStyle } from "../site";
import { inView, type Entry, type Grid } from "./grid";
import type { Search } from "./search";

export function createStyleSwitch(
  grid: Grid,
  search: Search,
  drawnEntry: () => Entry | undefined,
) {
  const button = document.querySelector<HTMLButtonElement>("#iconStyle")!;
  const listeners = new Set<() => void>();
  let requestedStyle: IconStyle = "outline";

  const setStyle = async (style: IconStyle, { updateUrl = true } = {}) => {
    requestedStyle = style;
    if (style === grid.style) return;
    if (style === "solid") {
      const resultsInView = search
        .shown()
        .filter((entry) => entry.clone && inView(entry.clone));
      const needed = new Set([
        ...grid.chunksInView(),
        ...resultsInView.map((entry) => entry.chunk),
      ]);
      const drawn = drawnEntry();
      if (drawn) needed.add(drawn.chunk);
      try {
        await Promise.all(Array.from(needed, grid.loadSolidChunk));
      } catch {
        if (requestedStyle === style) requestedStyle = grid.style;
        return;
      }
      if (requestedStyle !== style) return;
    }
    grid.setStyle(style);
    for (const entry of search.shown()) search.cloneOf(entry);
    button.setAttribute("aria-checked", String(style === "solid"));
    for (const listener of listeners) listener();
    if (updateUrl) setUrlParams({ style: styleParam(style) });
  };

  button.addEventListener("click", () =>
    setStyle(requestedStyle === "solid" ? "outline" : "solid"),
  );
  button.addEventListener(
    "pointerenter",
    () => {
      for (const chunk of grid.chunksInView())
        grid.loadSolidChunk(chunk).catch(() => {});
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

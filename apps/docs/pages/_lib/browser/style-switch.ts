import { setUrlParams, styleParam, type IconStyle } from "../site";
import { inView, type Entry, type Grid } from "./grid";
import type { Search } from "./search";

export function createStyleSwitch(
  grid: Grid,
  search: Search,
  drawnEntry: () => Entry,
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
        ...grid.groupsInView(),
        ...resultsInView.map((entry) => entry.group),
      ]);
      needed.add(drawnEntry().group);
      try {
        await Promise.all(Array.from(needed, grid.loadSolid));
      } catch {
        if (requestedStyle === style) requestedStyle = grid.style;
        return;
      }
      if (requestedStyle !== style) return;
    }
    grid.setStyle(style);
    for (const entry of search.shown()) search.tileOf(entry);
    button.textContent = style === "solid" ? "Show outline" : "Show solid";
    for (const listener of listeners) listener();
    if (updateUrl) setUrlParams({ style: styleParam(style) });
  };

  button.addEventListener("click", () =>
    setStyle(requestedStyle === "solid" ? "outline" : "solid"),
  );
  button.addEventListener(
    "pointerenter",
    () => {
      for (const group of grid.groupsInView())
        grid.loadSolid(group).catch(() => {});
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

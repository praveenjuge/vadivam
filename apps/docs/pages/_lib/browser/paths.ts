import {
  layerAttributes,
  layerText,
} from "../../../../../scripts/icon-styles.mjs";
import { iconPagePath, styleParam, type IconStyle } from "../site";

export type PathsByName = Record<string, string[]>;

const loads = new Map<string, Promise<PathsByName>>();

export const fetchJson = <T>(url: string): Promise<T> =>
  fetch(url).then((response) =>
    response.ok
      ? response.json()
      : Promise.reject(new Error(`HTTP ${response.status}`)),
  );

export function loadPaths(url: string): Promise<PathsByName> {
  let load = loads.get(url);
  if (!load) {
    load = fetchJson<PathsByName>(url).catch((error) => {
      loads.delete(url);
      throw error;
    });
    loads.set(url, load);
  }
  return load;
}

export const readPaths = (svg: Element) =>
  Array.from(svg.querySelectorAll("path"), (path): string =>
    layerText({
      d: path.getAttribute("d") ?? "",
      fill: path.getAttribute("fill"),
      opacity: path.getAttribute("opacity"),
    }),
  );

const isFilledTone = (layer: string) => layer.startsWith("fill:");

/** One style's drawing from a `Glyph`, given the outline it was served with. */
export function carriedPaths(
  svg: SVGElement,
  style: IconStyle,
  outline: string[],
): string[] {
  const carried = svg.dataset[style]?.split("|") ?? outline;
  return carried.length === 1 && isFilledTone(carried[0]!)
    ? [...carried, ...outline]
    : carried;
}

export const outlinePaths = (glyph: SVGElement) =>
  glyph.dataset.outline?.split("|") ??
  readPaths(glyph).filter((layer) => !isFilledTone(layer));

export function drawPaths(svg: Element, paths: string[]) {
  svg.replaceChildren(
    ...paths.map((layer) => {
      const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      for (const [name, value] of Object.entries(layerAttributes(layer)))
        path.setAttribute(name, String(value));
      return path;
    }),
  );
}

/** Keeps the glyphs that carry every style, and the links to icon pages, in the picked style. */
export function followStyle(root: ParentNode) {
  const links = root.querySelectorAll<HTMLAnchorElement>("[data-icon-link]");
  const glyphs = Array.from(
    root.querySelectorAll<SVGElement>("svg[data-flips]"),
    (svg) => ({ svg, outline: readPaths(svg) }),
  );
  return (style: IconStyle) => {
    for (const link of links)
      link.setAttribute("href", iconPagePath(link.dataset.iconLink!, style));
    for (const { svg, outline } of glyphs) {
      drawPaths(svg, carriedPaths(svg, style, outline));
      markStyle(svg, style);
    }
  };
}

export function markStyle(element: HTMLElement | SVGElement, style: IconStyle) {
  const marked = styleParam(style);
  if (marked) element.dataset.style = marked;
  else delete element.dataset.style;
}

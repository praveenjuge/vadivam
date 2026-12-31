import {
  layerAttributes,
  layerText,
} from "../../../../../scripts/icon-styles.mjs";
import { styleParam, type IconStyle } from "../site";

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

export function markStyle(element: HTMLElement | SVGElement, style: IconStyle) {
  const marked = styleParam(style);
  if (marked) element.dataset.style = marked;
  else delete element.dataset.style;
}

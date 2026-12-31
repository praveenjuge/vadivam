import type { IconStyle } from "../site";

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
  Array.from(
    svg.querySelectorAll("path"),
    (path) => path.getAttribute("d") ?? "",
  );

export function drawPaths(svg: Element, paths: string[]) {
  svg.replaceChildren(
    ...paths.map((d) => {
      const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      path.setAttribute("d", d);
      return path;
    }),
  );
}

export function markStyle(element: HTMLElement | SVGElement, style: IconStyle) {
  if (style === "solid") element.dataset.style = style;
  else delete element.dataset.style;
}

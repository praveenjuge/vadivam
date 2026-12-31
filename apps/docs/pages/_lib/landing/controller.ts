import { searchIcons, searchTerms } from "../../../../figma-shared/search";
import { createCard } from "../browser/card";
import { isPlainClick, nameOf, tileFrom } from "../browser/grid";
import {
  indexedFields,
  loadIndex,
  type SearchIndex,
} from "../browser/index-data";
import { drawPaths, loadPaths, markStyle, readPaths } from "../browser/paths";
import { copyText } from "../icon-tools";
import { flashLabel, iconPagePath, type IconStyle } from "../site";
import { loopKolam } from "./kolam-loop";

type Drawing = {
  category: string;
  outline: string[];
  solid: () => Promise<string[]>;
};

const maxResults = 48;

const find = <T extends Element>(selector: string) =>
  document.querySelector<T>(selector)!;

async function loadSearch(url: string) {
  const index = await loadIndex(url);
  return {
    chunks: index.chunks,
    entries: index.icons.map((row) => ({
      ...indexedFields(row, index),
      chunk: row[3],
    })),
  };
}

export function startLanding(signal: AbortSignal) {
  const section = find<HTMLElement>("#icons");
  const shelves = find<HTMLElement>("#shelves");
  const results = find<HTMLElement>("#shelfResults");
  const resultTiles = find<HTMLElement>("#shelfResults .icon-tiles");
  const none = find<HTMLElement>("#noResults");
  const count = find<HTMLElement>("#resultCount");
  const search = find<HTMLInputElement>("#iconSearch");
  const clear = find<HTMLButtonElement>("#iconSearchClear");
  const styleButton = find<HTMLButtonElement>("#iconStyle");
  const flip = find<HTMLButtonElement>("[data-flip]");
  const browse = find<HTMLAnchorElement>("#browseAll");
  const browseLabel = find<HTMLElement>("#browseAll [data-label]");
  const card = createCard(find<HTMLElement>("#iconCard"), signal);

  let style: IconStyle = "outline";
  let picked = "sun";

  const drawings = new Map<string, Drawing>();
  const pool: string[] = [];
  for (const tile of shelves.querySelectorAll<HTMLAnchorElement>("a")) {
    const svg = tile.querySelector<SVGElement>("svg")!;
    const solid = svg.dataset.solid?.split("|") ?? [];
    pool.push(nameOf(tile));
    drawings.set(nameOf(tile), {
      category: "",
      outline: readPaths(svg),
      solid: async () => solid,
    });
  }

  const paint = async (svg: SVGElement, name: string) => {
    const drawing = drawings.get(name);
    if (!drawing) return;
    const painting = style;
    svg.dataset.icon = name;
    svg.closest("a")?.setAttribute("href", iconPagePath(name, painting));
    const paths =
      painting === "solid" ? await drawing.solid() : drawing.outline;
    if (svg.dataset.icon !== name || painting !== style) return;
    drawPaths(svg, paths);
    markStyle(svg, painting);
  };

  const showPicked = async () => {
    const name = picked;
    const drawing = drawings.get(name)!;
    const showing = style;
    const paths = showing === "solid" ? await drawing.solid() : drawing.outline;
    if (name !== picked || showing !== style) return;
    card.show({ name, category: drawing.category, paths, style });
    for (const tile of section.querySelectorAll(".icon-tiles > a"))
      if (nameOf(tile) === name) tile.setAttribute("aria-current", "true");
      else tile.removeAttribute("aria-current");
  };

  const kolamRoot = find<HTMLElement>("#kolam");
  loopKolam(kolamRoot, pool, paint, signal);

  const flippable = Array.from(
    document.querySelectorAll<SVGElement>("#landing svg[data-solid]"),
    (svg) => ({
      svg,
      outline: readPaths(svg),
      solid: svg.dataset.solid!.split("|"),
    }),
  );
  const setStyle = (next: IconStyle) => {
    style = next;
    for (const { svg, ...paths } of flippable) {
      drawPaths(svg, paths[style]);
      markStyle(svg, style);
    }
    for (const dot of kolamRoot.querySelectorAll<HTMLAnchorElement>("a"))
      paint(dot.querySelector("svg")!, dot.dataset.name ?? "").catch(() => {});
    for (const tile of resultTiles.children) {
      const name = nameOf(tile);
      paint(tile.querySelector("svg")!, name).catch(() => {});
    }
    for (const tile of section.querySelectorAll<HTMLAnchorElement>(
      ".icon-tiles > a",
    ))
      tile.setAttribute("href", iconPagePath(nameOf(tile), style));
    styleButton.textContent = style === "solid" ? "Show outline" : "Show solid";
    flip.setAttribute("aria-checked", String(style === "solid"));
    flip.querySelector("[data-flip-name]")!.textContent =
      style === "solid" ? "Solid" : "Outline";
    updateBrowse();
    showPicked();
  };
  const toggleStyle = () => setStyle(style === "solid" ? "outline" : "solid");
  styleButton.addEventListener("click", toggleStyle);
  flip.addEventListener("click", toggleStyle);

  const pickFrom = (event: MouseEvent, name: string) => {
    if (!isPlainClick(event) || !drawings.has(name)) return false;
    event.preventDefault();
    picked = name;
    showPicked();
    return true;
  };
  section.addEventListener("click", (event) => {
    const tile = tileFrom(event);
    if (tile && pickFrom(event, nameOf(tile))) card.float();
  });
  const scrollTo = (element: Element, block: ScrollLogicalPosition) =>
    element.scrollIntoView({
      block,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  kolamRoot.addEventListener("click", (event) => {
    const dot = (event.target as HTMLElement).closest("a");
    if (dot && pickFrom(event, dot.dataset.name ?? ""))
      scrollTo(section, "start");
  });

  find<HTMLElement>("#findIcon").addEventListener("click", (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    search.focus({ preventScroll: true });
    scrollTo(search, "center");
  });

  let loading: ReturnType<typeof loadSearch> | undefined;
  const ready = () =>
    (loading ??= loadSearch(search.dataset.index ?? "").catch((error) => {
      loading = undefined;
      throw error;
    }));

  let matched = 0;
  const catalogUrl = () => {
    const params = new URLSearchParams();
    const query = search.value.trim();
    if (query) params.set("q", query);
    if (style !== "outline") params.set("style", style);
    return `/icons${params.size ? `?${params}` : ""}`;
  };
  const updateBrowse = () => {
    browse.setAttribute("href", catalogUrl());
    browseLabel.textContent =
      matched > maxResults
        ? `See all ${matched.toLocaleString("en-US")} matches`
        : (browseLabel.dataset.rest ??= browseLabel.textContent ?? "");
  };

  const addDrawing = async (
    name: string,
    { outline, solid }: SearchIndex["chunks"][number],
    category: string,
  ) => {
    if (drawings.has(name)) return;
    const paths = (await loadPaths(outline))[name];
    if (paths)
      drawings.set(name, {
        category,
        outline: paths,
        solid: async () => (await loadPaths(solid))[name] ?? paths,
      });
  };
  const tileFor = (name: string) => {
    const tile = document.createElement("a");
    tile.setAttribute("aria-label", name);
    tile.title = name;
    tile.dataset.astroPrefetch = "false";
    if (name === picked) tile.setAttribute("aria-current", "true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "glyph");
    tile.append(svg);
    paint(svg, name).catch(() => {});
    return tile;
  };

  const runSearch = async () => {
    const query = search.value;
    clear.hidden = !query;
    updateBrowse();
    if (searchTerms(query).length === 0) {
      matched = 0;
      shelves.hidden = false;
      results.hidden = none.hidden = true;
      count.textContent = "";
      updateBrowse();
      return;
    }
    const { entries, chunks } = await ready();
    const matches = searchIcons(entries, query);
    const shown = matches.slice(0, maxResults);
    await Promise.all(
      shown.map(({ name, chunk, categories }) =>
        addDrawing(name, chunks[chunk]!, categories[0]!),
      ),
    );
    if (search.value !== query) return;
    matched = matches.length;
    resultTiles.replaceChildren(...shown.map(({ name }) => tileFor(name)));
    shelves.hidden = true;
    results.hidden = matched === 0;
    none.hidden = matched > 0;
    count.textContent = `${matched} icons`;
    updateBrowse();
  };
  const searchNow = () => {
    // Offline or blocked: Enter still opens the full page.
    runSearch().catch(() => {});
  };
  search.addEventListener("focus", () => ready().catch(() => {}), {
    once: true,
  });
  search.addEventListener("input", searchNow);
  search.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && search.value.trim())
      location.assign(catalogUrl());
  });
  clear.addEventListener("click", () => {
    search.value = "";
    searchNow();
    search.focus();
  });
  if (search.value) searchNow();

  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-copy-text]",
  ))
    button.addEventListener("click", () =>
      flashLabel(
        button,
        copyText(button.dataset.copyText ?? ""),
        button.dataset.copied,
      ),
    );
  const prompt = find<HTMLTextAreaElement>("#agentPromptText");
  find<HTMLButtonElement>("#agentPromptCopy").addEventListener(
    "click",
    (event) => {
      const copy = copyText(prompt.value);
      copy.catch(() => {
        prompt.hidden = false;
        prompt.focus();
        prompt.select();
      });
      flashLabel(
        event.currentTarget as HTMLElement,
        copy,
        "Copied. Paste it into your agent",
      );
    },
  );
}

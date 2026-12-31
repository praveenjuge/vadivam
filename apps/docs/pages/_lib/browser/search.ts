import { searchIcons, searchTerms } from "../../../../figma-shared/search";
import { setUrlParams } from "../site";
import type { Entry, Grid } from "./grid";
import { indexedFields, loadIndex as fetchIndex } from "./index-data";

const batchSize = 120;

export function createSearch(grid: Grid, signal: AbortSignal) {
  const search = document.querySelector<HTMLInputElement>("#iconSearch")!;
  const searchClear =
    document.querySelector<HTMLButtonElement>("#iconSearchClear")!;
  const categorySelect =
    document.querySelector<HTMLSelectElement>("#iconCategory")!;
  const resultCount = document.querySelector<HTMLElement>("#resultCount")!;
  const results = document.querySelector<HTMLElement>("#iconResults")!;
  const emptyState = document.querySelector<HTMLElement>("#emptyState")!;
  const emptyQuery = document.querySelector<HTMLElement>("#emptyQuery")!;

  let indexPromise: Promise<void> | null = null;
  const loadIndex = () =>
    (indexPromise ??= fetchIndex(search.dataset.index ?? "")
      .then((index) => {
        for (const row of index.icons) {
          const entry = grid.entryByName.get(row[0]);
          if (entry) Object.assign(entry, indexedFields(row, index));
        }
      })
      .catch(() => {
        indexPromise = null;
      }));

  let matches: Entry[] | null = null;
  let renderedCount = 0;
  const sentinel = document.createElement("div");
  sentinel.setAttribute("aria-hidden", "true");

  const cloneOf = (entry: Entry) => {
    if (!entry.clone) {
      entry.clone = entry.tile.cloneNode(true) as HTMLAnchorElement;
      entry.clone.setAttribute("aria-current", "false");
    }
    grid.paint(entry.clone, entry);
    return entry.clone;
  };

  const renderBatch = (size: number) => {
    if (!matches) return;
    const end = Math.min(matches.length, renderedCount + size);
    results.append(...matches.slice(renderedCount, end).map(cloneOf));
    renderedCount = end;
    if (renderedCount < matches.length) {
      results.after(sentinel);
      sentinelObserver.unobserve(sentinel);
      sentinelObserver.observe(sentinel);
    } else sentinel.remove();
  };

  const sentinelObserver = new IntersectionObserver(
    (observed) => {
      if (observed.some((item) => item.isIntersecting)) renderBatch(batchSize);
    },
    { rootMargin: "800px 0px" },
  );
  signal.addEventListener("abort", () => sentinelObserver.disconnect());

  const filterListeners = new Set<() => void>();

  let filterFrame = 0;
  const applyFilter = () => {
    cancelAnimationFrame(filterFrame);
    filterFrame = requestAnimationFrame(() => {
      const category = categorySelect.value;
      if (searchTerms(search.value).length === 0 && !category) {
        matches = null;
        results.hidden = true;
        results.replaceChildren();
        sentinel.remove();
        grid.element.classList.remove("is-dormant");
        emptyState.hidden = true;
        resultCount.textContent = `${grid.entries.length} icons`;
      } else {
        matches = searchIcons(grid.entries, search.value, { category });
        grid.element.classList.add("is-dormant");
        results.replaceChildren();
        renderedCount = 0;
        results.hidden = matches.length === 0;
        renderBatch(batchSize);
        emptyState.hidden = matches.length > 0;
        emptyQuery.textContent = [
          search.value.trim() && `“${search.value.trim()}”`,
          category && `in ${categorySelect.selectedOptions[0]!.dataset.title}`,
        ]
          .filter(Boolean)
          .join(" ");
        resultCount.textContent = `${matches.length} of ${grid.entries.length} icons`;
      }
      for (const listener of filterListeners) listener();
    });
  };

  const filterNow = () => {
    searchClear.hidden = search.value.length === 0;
    applyFilter();
    setUrlParams({
      q: search.value.trim() || null,
      category: categorySelect.value || null,
    });
  };

  for (const eventName of ["focus", "pointerenter"]) {
    search.addEventListener(eventName, loadIndex, { once: true });
    categorySelect.addEventListener(eventName, loadIndex, { once: true });
  }
  search.addEventListener("input", () => {
    filterNow();
    if (search.value) loadIndex()?.then(applyFilter);
  });
  categorySelect.addEventListener("change", () => {
    loadIndex()?.then(filterNow);
  });
  searchClear.addEventListener("click", () => {
    search.value = "";
    filterNow();
    search.focus();
  });
  document.querySelector("#emptyReset")?.addEventListener("click", () => {
    search.value = "";
    categorySelect.value = "";
    filterNow();
    search.focus();
  });

  // Captured on the window to win over Blume's "/" docs search.
  addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "/" || event.altKey || event.metaKey || event.ctrlKey)
        return;
      if (
        (event.target as HTMLElement).closest?.(
          "input, select, textarea, [contenteditable], dialog",
        )
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      search.focus();
      search.select();
    },
    { capture: true, signal },
  );

  const initial = new URLSearchParams(location.search);
  search.value = initial.get("q") ?? "";
  categorySelect.value = initial.get("category") ?? "";
  if (categorySelect.selectedIndex < 0) categorySelect.value = "";
  if (search.value || categorySelect.value) {
    searchClear.hidden = search.value.length === 0;
    applyFilter();
    loadIndex()?.then(applyFilter);
  }

  return {
    input: search,
    loadIndex,
    find(query: string) {
      search.value = query;
      categorySelect.value = "";
      loadIndex()?.then(filterNow);
    },
    shown: () => (matches ? matches.slice(0, renderedCount) : []),
    tileOf: (entry: Entry) => (matches ? cloneOf(entry) : entry.tile),
    onFilter(listener: () => void) {
      filterListeners.add(listener);
    },
  };
}

export type Search = ReturnType<typeof createSearch>;

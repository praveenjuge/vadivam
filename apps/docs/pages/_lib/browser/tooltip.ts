// A tooltip per tile would pass the 2 MB crawl limit.
import { tileFrom, nameOf } from "./grid";

export function createTooltip(browser: HTMLElement, signal: AbortSignal) {
  const tooltip = document.querySelector<HTMLElement>("#iconTooltip")!;
  let described: HTMLAnchorElement | null = null;
  const hide = () => {
    described?.removeAttribute("aria-describedby");
    described = null;
    tooltip.hidden = true;
  };
  const show = (tile: HTMLAnchorElement) => {
    if (tile === described) return;
    hide();
    tooltip.textContent = nameOf(tile);
    tooltip.hidden = false;
    const margin = 8;
    const target = tile.getBoundingClientRect();
    const { width, height } = tooltip.getBoundingClientRect();
    const maxLeft = document.documentElement.clientWidth - margin - width;
    const above = target.top - height - margin;
    tooltip.style.left = `${Math.max(margin, Math.min(target.left + target.width / 2 - width / 2, maxLeft))}px`;
    tooltip.style.top = `${above >= 0 ? above : target.bottom + margin}px`;
    tile.setAttribute("aria-describedby", tooltip.id);
    described = tile;
  };
  browser.addEventListener("pointerover", (event) => {
    if ((event as PointerEvent).pointerType === "touch") return;
    const tile = tileFrom(event);
    if (tile) show(tile);
    else hide();
  });
  browser.addEventListener("pointerleave", hide);
  browser.addEventListener("focusin", (event) => {
    const tile = tileFrom(event);
    if (tile?.matches(":focus-visible")) show(tile);
  });
  browser.addEventListener("focusout", hide);
  addEventListener("scroll", hide, { passive: true, signal });
}

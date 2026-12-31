import { pathIconSvg, styles } from "../../../../../scripts/icon-styles.mjs";
import { cardSnippet } from "../card-snippet";
import { copyText } from "../icon-tools";
import { flashLabel, iconPagePath, type IconStyle } from "../site";
import { iconTint } from "../tints";
import { drawPaths, markStyle, readPaths } from "./paths";

export interface PickedIcon {
  name: string;
  category: string;
  paths: string[];
  style: IconStyle;
}

export function createCard(card: HTMLElement, signal: AbortSignal) {
  const slot = card.parentElement!;
  const drawing = card.querySelector<SVGElement>(".icon-card-drawing")!;
  const name = card.querySelector<HTMLElement>("[data-card-name]")!;
  const code = card.querySelector<HTMLElement>("[data-card-code]")!;
  const page = card.querySelector<HTMLAnchorElement>("[data-card-page]")!;
  const tabs = Array.from(
    card.querySelectorAll<HTMLButtonElement>("[data-tab]"),
  );
  let tab = tabs[0]!.dataset.tab!;
  let icon: PickedIcon = {
    name: name.textContent!,
    category: "",
    paths: readPaths(drawing),
    style: "outline",
  };

  const showCode = () => {
    code.textContent = cardSnippet(tab, icon.name, icon.style);
  };

  // On a small screen the card is above the icons, so a pick further down brings it along.
  const float = () => {
    if (!matchMedia("(width < 1160px)").matches) return;
    if (slot.getBoundingClientRect().bottom > 0) return;
    slot.style.height = `${slot.offsetHeight}px`;
    card.dataset.floating = "";
  };
  const land = () => {
    delete card.dataset.floating;
    slot.style.height = "";
  };
  const observer = new IntersectionObserver(([slotNow]) => {
    if (slotNow?.isIntersecting) land();
  });
  observer.observe(slot);
  signal.addEventListener("abort", () => observer.disconnect());
  addEventListener("resize", land, { signal });

  const show = (picked: PickedIcon) => {
    icon = picked;
    drawPaths(drawing, icon.paths);
    markStyle(drawing, icon.style);
    name.textContent = icon.name;
    page.href = iconPagePath(icon.name, icon.style);
    card.style.setProperty(
      "--tint",
      `var(--deep-${iconTint(icon.name, icon.category)})`,
    );
    showCode();
  };

  card.addEventListener("click", async (event) => {
    const button = (event.target as HTMLElement).closest("button");
    if (!button) return;
    if (button.dataset.tab) {
      tab = button.dataset.tab;
      for (const other of tabs)
        other.setAttribute("aria-pressed", String(other === button));
      showCode();
    } else if (button.dataset.copy) {
      const text =
        button.dataset.copy === "svg"
          ? pathIconSvg(styles[icon.style], icon.paths)
          : cardSnippet(tab, icon.name, icon.style);
      await flashLabel(button, copyText(text));
    } else land();
  });

  return { show, float };
}

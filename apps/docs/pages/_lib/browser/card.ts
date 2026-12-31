import { layeredIconSvg, styles } from "../../../../../scripts/icon-styles.mjs";
import { fillSnippet, shownTags, type CardTemplates } from "../card-snippet";
import { copyText } from "../icon-tools";
import { unpackStyles } from "../packed-styles";
import {
  flashLabel,
  iconFilePath,
  iconPagePath,
  type IconStyle,
} from "../site";
import { iconTint } from "../tints";
import { drawPaths, markStyle, readPaths } from "./paths";

export interface PickedIcon {
  name: string;
  category: string;
  tags?: readonly string[];
  paths: string[];
  style: IconStyle;
}

export function createCard(card: HTMLElement, signal: AbortSignal) {
  const detailed = "detailed" in card.dataset;
  const slot = card.parentElement!;
  const drawings = Array.from(
    card.querySelectorAll<SVGElement>(".icon-card-drawing"),
  );
  const download = card.querySelector<HTMLAnchorElement>(
    "[data-card-download]",
  );
  const tags = card.querySelector<HTMLElement>("[data-card-tags]");
  const name = card.querySelector<HTMLElement>("[data-card-name]")!;
  const code = card.querySelector<HTMLElement>("[data-card-code]")!;
  const templates: CardTemplates = unpackStyles(
    JSON.parse(card.querySelector("[data-card-templates]")!.textContent!),
  );
  const page = card.querySelector<HTMLAnchorElement>("[data-card-page]")!;
  const tabs = Array.from(
    card.querySelectorAll<HTMLButtonElement>("[data-tab]"),
  );
  let tab = tabs[0]!.dataset.tab!;
  let icon: PickedIcon = {
    name: name.textContent!,
    category: "",
    paths: readPaths(drawings[0]!),
    style: "outline",
  };

  const showCode = () => {
    code.innerHTML = fillSnippet(templates[tab]![icon.style], icon.name);
  };

  // On a small screen the detailed card always floats. The other one sits above
  // the icons, so a pick further down brings it along.
  const float = () => {
    if (!matchMedia("(width < 1160px)").matches) return;
    if (!detailed) {
      if (slot.getBoundingClientRect().bottom > 0) return;
      slot.style.height = `${slot.offsetHeight}px`;
    }
    card.dataset.floating = "";
  };
  const land = () => {
    delete card.dataset.floating;
    slot.style.height = "";
  };
  if (!detailed) {
    const observer = new IntersectionObserver(([slotNow]) => {
      if (slotNow?.isIntersecting) land();
    });
    observer.observe(slot);
    signal.addEventListener("abort", () => observer.disconnect());
    addEventListener("resize", land, { signal });
  }
  addEventListener("keydown", (event) => event.key === "Escape" && land(), {
    signal,
  });

  const show = (picked: PickedIcon) => {
    icon = picked;
    for (const drawing of drawings) {
      drawPaths(drawing, icon.paths);
      markStyle(drawing, icon.style);
    }
    name.textContent = icon.name;
    page.href = iconPagePath(icon.name, icon.style);
    if (download) download.href = iconFilePath(icon.name, icon.style);
    tags?.replaceChildren(
      ...(icon.tags ?? []).slice(0, shownTags).map((tag) => {
        const link = document.createElement("a");
        link.href = `/icons?q=${encodeURIComponent(tag)}`;
        link.textContent = tag;
        return link;
      }),
    );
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
      if (button.dataset.copy === "name") {
        await copyText(icon.name).then(
          () => (name.textContent = "Copied"),
          () => (name.textContent = "Couldn't copy"),
        );
        setTimeout(() => (name.textContent = icon.name), 1200);
        return;
      }
      const text =
        button.dataset.copy === "svg"
          ? layeredIconSvg(styles[icon.style], icon.paths)
          : code.textContent!;
      await flashLabel(button, copyText(text));
    } else land();
  });

  return { show, float };
}

import { createCard } from "../browser/card";
import { isPlainClick, nameOf, tileFrom } from "../browser/grid";
import { drawPaths, markStyle, readPaths } from "../browser/paths";
import { copyText } from "../icon-tools";
import { otherStyle, showStyle } from "../browser/style-switch";
import { flashLabel, iconPagePath } from "../site";
import { loopKolam } from "./kolam-loop";

const find = <T extends Element>(selector: string) =>
  document.querySelector<T>(selector)!;

export function startLanding(signal: AbortSignal) {
  const section = find<HTMLElement>("#icons");
  const card = createCard(find<HTMLElement>("#iconCard"), signal);
  const tiles = new Map(
    Array.from(
      section.querySelectorAll<HTMLAnchorElement>(".icon-tiles > a"),
      (tile) => [nameOf(tile), tile],
    ),
  );
  const glyphOf = (name: string) =>
    tiles.get(name)!.querySelector<SVGElement>("svg")!;

  const pick = (event: MouseEvent, name: string) => {
    if (!isPlainClick(event) || !tiles.has(name)) return false;
    event.preventDefault();
    const glyph = glyphOf(name);
    card.show({
      name,
      category: "",
      paths: readPaths(glyph),
      style: glyph.dataset.style === "solid" ? "solid" : "outline",
    });
    for (const [other, tile] of tiles)
      if (other === name) tile.setAttribute("aria-current", "true");
      else tile.removeAttribute("aria-current");
    return true;
  };
  section.addEventListener("click", (event) => {
    const tile = tileFrom(event);
    if (tile && pick(event, nameOf(tile))) card.float();
  });

  const kolam = find<HTMLElement>("#kolam");
  const paintDot = (svg: SVGElement, name: string) => {
    const glyph = glyphOf(name);
    svg.closest("a")?.setAttribute("href", iconPagePath(name));
    drawPaths(svg, glyph.dataset.outline?.split("|") ?? readPaths(glyph));
  };
  loopKolam(kolam, [...tiles.keys()], paintDot, signal);
  kolam.addEventListener("click", (event) => {
    const dot = (event.target as HTMLElement).closest("a");
    if (dot && pick(event, dot.dataset.name ?? ""))
      section.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
  });

  const flip = find<HTMLButtonElement>("#landingStyle");
  const flippable = Array.from(
    document.querySelectorAll<SVGElement>("#landing svg[data-solid]"),
    (svg) => ({
      svg,
      outline: readPaths(svg),
      solid: svg.dataset.solid!.split("|"),
    }),
  );
  flip.addEventListener("click", () => {
    const style = otherStyle(flip);
    for (const { svg, ...paths } of flippable) {
      drawPaths(svg, paths[style]);
      markStyle(svg, style);
    }
    showStyle(flip, style);
  });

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

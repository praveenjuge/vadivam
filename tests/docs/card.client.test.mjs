// @vitest-environment happy-dom
import path from "node:path";
import { expect, spyOn, test } from "bun:test";
import { iconsByName } from "vadivam/manifest";
import { createCard } from "../../apps/docs/pages/_lib/browser/card.ts";
import {
  carriedPaths,
  followStyle,
  outlinePaths,
  readPaths,
} from "../../apps/docs/pages/_lib/browser/paths.ts";
import { svgLayers } from "../../scripts/icon-styles.mjs";
import { frameworks } from "../../scripts/packages.mjs";
import { docsPaths, fromRoot } from "../../apps/docs/scripts/paths.mjs";
import { eventually } from "../helpers.mjs";

test("the landing page's card works before anyone picks an icon", async () => {
  const html = await Bun.file(
    path.join(fromRoot(docsPaths.client), "index.html"),
  ).text();
  const markup = html.match(/<aside class="icon-card"[\s\S]*?<\/aside>/)?.[0];
  document.body.innerHTML = `<div>${markup}</div>`;
  const copy = spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const stop = new AbortController();
  createCard(document.querySelector("#iconCard"), stop.signal);

  const tabs = [...document.querySelectorAll("[data-tab]")];
  expect(tabs.map((tab) => tab.dataset.tab).toSorted()).toEqual(
    [...frameworks.map(({ id }) => id), "html"].toSorted(),
  );
  const code = document.querySelector("[data-card-code]");
  for (const tab of tabs) {
    tab.click();
    expect(code.innerHTML).toContain("--shiki-dark");
    expect(code.textContent).toMatch(/\b(?:vadivam)?sun\b/i);
    expect(code.textContent).not.toMatch(/ComponentName|__/);
    document.querySelector('[data-copy="code"]').click();
    await eventually(() =>
      expect(copy).toHaveBeenLastCalledWith(code.textContent),
    );
  }
  document.querySelector('[data-tab="vue"]').click();
  expect(code.textContent).toBe(
    'import { Sun } from "vadivam-vue";\n\n<Sun :size="24" />',
  );
  document.querySelector('[data-copy="svg"]').click();
  await eventually(() =>
    expect(copy).toHaveBeenLastCalledWith(iconsByName.sun.svg),
  );
  stop.abort();
});

test("the landing page redraws every icon in the picked style", async () => {
  const html = await Bun.file(
    path.join(fromRoot(docsPaths.client), "index.html"),
  ).text();
  document.body.innerHTML = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? "";
  const glyphs = [...document.querySelectorAll("svg[data-flips]")];
  expect(glyphs.length).toBeGreaterThan(30);
  const drawings = new Map(
    Object.entries(iconsByName).flatMap(([, icon]) => [
      [svgLayers(icon.svg).join("|"), icon],
    ]),
  );
  for (const glyph of glyphs) {
    const outline = readPaths(glyph);
    const icon = drawings.get(outline.join("|"));
    for (const style of ["solid", "duotone", "outline"]) {
      const drawn = carriedPaths(glyph, style, outline);
      const expected = style === "outline" ? icon.svg : icon[style].svg;
      expect(drawn).toEqual(svgLayers(expected));
    }
  }
  for (const tile of document.querySelectorAll(".icon-tiles > a")) {
    const { svg } = iconsByName[tile.getAttribute("aria-label")];
    expect(outlinePaths(tile.querySelector("svg"))).toEqual(svgLayers(svg));
  }
});

test("an icon's page keeps the picked style in its related icons and links", async () => {
  const html = await Bun.file(
    path.join(fromRoot(docsPaths.client), "icons", "house", "index.html"),
  ).text();
  document.body.innerHTML = html.match(
    /<main id="iconDetail"[\s\S]*<\/main>/,
  )[0];
  const links = [...document.querySelectorAll("[data-icon-link]")];
  const related = links.filter((link) => link.querySelector("svg.glyph"));
  expect(related.length).toBeGreaterThan(10);
  expect(links.length).toBe(related.length + 2);
  const draw = followStyle(document);
  for (const style of ["solid", "duotone", "outline"]) {
    draw(style);
    for (const link of links) {
      const name = link.dataset.iconLink;
      expect(link.getAttribute("href")).toBe(
        style === "outline"
          ? `/icons/${name}`
          : `/icons/${name}?style=${style}`,
      );
    }
    for (const link of related) {
      const icon = iconsByName[link.dataset.iconLink];
      expect(readPaths(link.querySelector("svg"))).toEqual(
        svgLayers(style === "outline" ? icon.svg : icon[style].svg),
      );
    }
  }
});

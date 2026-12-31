import { describe, expect, test } from "bun:test";
import { categories, icons, iconsByName } from "vadivam/manifest";
import {
  kolam,
  rows,
  columns,
  shuffled,
} from "../../apps/docs/pages/_lib/landing/kolam.ts";
import { shelfIcons } from "../../apps/docs/pages/_lib/landing/shelves.ts";
import { summarizeRelease } from "../../apps/docs/pages/_lib/release-notes.ts";
import {
  cardTints,
  categoryTints,
  iconTints,
} from "../../apps/docs/pages/_lib/tints.ts";
import { fromRoot } from "../../apps/docs/scripts/paths.mjs";
import { groupIcons } from "../../scripts/web-data.mjs";

describe("landing page", () => {
  test("shelves name real icons, once each", () => {
    expect(shelfIcons.filter((name) => !(name in iconsByName))).toEqual([]);
    expect(new Set(shelfIcons).size).toBe(shelfIcons.length);
  });

  test("the kolam has enough icons for every dot", () => {
    expect(shelfIcons.length).toBeGreaterThanOrEqual(columns * rows);
    const placed = shuffled(shelfIcons, 3);
    expect(placed).not.toEqual(shelfIcons);
    expect(placed.toSorted()).toEqual(shelfIcons.toSorted());
  });

  test("every kolam closes and is shared evenly between the hands", () => {
    for (let turn = 0; turn < 40; turn++) {
      const { strokes, curvesPerHand } = kolam(turn);
      expect(Number.isInteger(curvesPerHand)).toBe(true);
      const curves = strokes.flatMap((stroke) => stroke.curves);
      for (const [index, { 3: end }] of curves.entries()) {
        const [start] = curves[(index + 1) % curves.length];
        expect(end[0]).toBeCloseTo(start[0], 3);
        expect(end[1]).toBeCloseTo(start[1], 3);
      }
    }
  });
});

describe("card colors", () => {
  test("every tint has a light and a dark color", async () => {
    const css = await Bun.file(fromRoot("apps/docs/theme.css")).text();
    const used = new Set([
      ...Object.keys(iconTints),
      ...Object.keys(categoryTints),
      ...Object.values(cardTints),
    ]);
    for (const tint of used)
      for (const kind of ["pastel", "deep"])
        expect(css.split(`--${kind}-${tint}:`)).toHaveLength(3);
  });

  test("tints name real icons and cover every category", () => {
    const names = Object.values(iconTints).flatMap((list) => list.split(" "));
    expect(names.filter((name) => !(name in iconsByName))).toEqual([]);
    expect(new Set(names).size).toBe(names.length);
    const ids = Object.values(categoryTints).flatMap((list) => list.split(" "));
    expect(ids.toSorted()).toEqual(categories.map(({ id }) => id).toSorted());
  });
});

test("page scripts only look for elements the pages have", async () => {
  const pages = fromRoot("apps/docs/pages");
  const sources = await Promise.all(
    Array.from(new Bun.Glob("**/*.{astro,ts}").scanSync(pages), (file) =>
      Bun.file(`${pages}/${file}`).text(),
    ),
  );
  const source = sources.join("\n");
  const query = /querySelector(?:All)?(?:<[^>]+>)?\(\s*(["'`])(.+?)\1/g;
  const markup = source.replace(query, "");
  const wanted = Array.from(
    source.matchAll(query),
    ([, , selector]) =>
      selector.match(/[#.][\w-]+|(?<=\[)[\w-]+(?![\w$-])(?:="[^"$]+")?/g) ?? [],
  ).flat();
  expect(wanted.length).toBeGreaterThan(40);
  const missing = wanted.filter((token) => {
    const name = token.replace(/^[#.]/, "");
    if (token.startsWith("#"))
      return !new RegExp(`id[=:]\\s*["']${name}["']`).test(markup);
    if (token.startsWith("."))
      return !new RegExp(
        `(class|class:list)=["'{][^>]*\\b${name}(?![\\w-])`,
      ).test(markup);
    if (token.includes("=")) return !markup.includes(token);
    return !new RegExp(`[\\s"']${name}(?=[=\\s>"'/])`).test(markup);
  });
  expect(missing).toEqual([]);
});

test("every icon is in one catalog group, its rarest category", () => {
  const groups = groupIcons(icons, categories);
  const names = groups.flatMap((group) => group.icons.map(({ name }) => name));
  expect(names.toSorted()).toEqual(icons.map(({ name }) => name).toSorted());
  const counts = new Map(groups.map(({ id, count }) => [id, count]));
  for (const { id, icons: members } of groups)
    for (const icon of members) {
      expect(icon.categories).toContain(id);
      expect(counts.get(id)).toBe(
        Math.min(...icon.categories.map((other) => counts.get(other))),
      );
    }
});

describe("changelog summaries", () => {
  const change = (title, author = "praveenjuge") =>
    `* ${title} by @${author} in https://github.com/praveenjuge/vadivam/pull/1`;

  test("lead with the change people came for", () => {
    const summary = summarizeRelease(
      [
        "## Icons",
        "",
        "- **Added:** `a`, `b`, `c`, `d`, `e`, `f`, `g`",
        "- **Updated:** `h`",
        "",
        "## What's Changed",
        change("Bump astro", "dependabot[bot]"),
        change("chore(ci): speed up tests"),
        change("feat(icons): add &lt;vadivam-icon>"),
      ].join("\n"),
    );
    expect(summary).toEqual({
      title: "Add <vadivam-icon>",
      details:
        "7 icons added, 1 icon updated: a, b, c, d, e, f and 2 more. Speed up tests.",
      icons: ["a", "b", "c", "d", "e", "f", "g", "h"],
    });
  });

  test("fall back to icon counts, then to a plain line", () => {
    expect(summarizeRelease("- **Updated:** `a`, `b`").title).toBe(
      "2 icons updated",
    );
    expect(summarizeRelease("- **Removed:** `a`")).toEqual({
      title: "1 icon removed",
      details: "1 icon removed: a.",
      icons: ["a"],
    });
    expect(summarizeRelease("No icon source changes in this release.")).toEqual(
      { title: "Package and docs updates", details: "", icons: [] },
    );
  });
});

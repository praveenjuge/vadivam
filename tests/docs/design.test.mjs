import { describe, expect, test } from "bun:test";
import { categories, icons, iconsByName } from "vadivam/manifest";
import {
  kolam,
  rows,
  columns,
  shuffled,
} from "../../apps/docs/pages/_lib/landing/kolam.ts";
import { shelfIcons } from "../../apps/docs/pages/_lib/landing/shelves.ts";
import { brandLogos } from "../../apps/docs/pages/_lib/brand-logos.ts";
import {
  releaseLogos,
  summarizeRelease,
} from "../../apps/docs/pages/_lib/release-notes.ts";
import {
  cardTints,
  categoryTints,
  iconTints,
} from "../../apps/docs/pages/_lib/tints.ts";
import { fromRoot } from "../../apps/docs/scripts/paths.mjs";
import {
  renderReleaseNotes,
  summarizeReleaseDiff,
} from "../../scripts/release-notes.mjs";
import {
  countByCategory,
  gridChunkSize,
  iconDataFiles,
} from "../../scripts/web-data.mjs";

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
        expect(css).toMatch(
          new RegExp(`--${kind}-${tint}: light-dark\\(#\\w{6}, #\\w{6}\\);`),
        );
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

test("search data covers every icon once, rarest category first", () => {
  const { searchIndex } = iconDataFiles(icons, categories);
  const rows = JSON.parse(searchIndex.contents).icons;
  expect(rows.map(([name]) => name)).toEqual(icons.map(({ name }) => name));
  const counts = countByCategory(icons);
  for (const [index, [, , ids]] of rows.entries()) {
    const listed = ids.split(" ");
    expect(listed.toSorted()).toEqual(icons[index].categories.toSorted());
    expect(counts.get(listed[0])).toBe(
      Math.min(...listed.map((id) => counts.get(id))),
    );
  }
});

test("the icon grid's column counts leave no gap between chunks", async () => {
  const page = await Bun.file(
    fromRoot("apps/docs/pages/icons/index.astro"),
  ).text();
  const columns = [...page.matchAll(/--columns: (\d+);/g)].map(([, n]) => +n);
  expect(columns.length).toBeGreaterThan(2);
  expect(columns.filter((count) => gridChunkSize % count > 0)).toEqual([]);
});

describe("one design system", () => {
  const styleSources = async () => {
    const root = fromRoot("apps/docs");
    const files = [
      "theme.css",
      ...new Bun.Glob("pages/**/*.{astro,ts}").scanSync(root),
    ];
    return Promise.all(
      files.map(async (file) => [
        file,
        await Bun.file(`${root}/${file}`).text(),
      ]),
    );
  };

  test("every font size comes from the scale in theme.css", async () => {
    const strays = [];
    for (const [file, source] of await styleSources())
      for (const [found] of source.matchAll(
        /font-size:(?! *(var\(--text-|inherit))[^;]*|font: *(?!var\(--text-)[\d.c][^;]*|\btext-\[(length:)?[\d.]+(rem|px|em)\]/g,
      ))
        strays.push(`${file}: ${found}`);
    expect(strays).toEqual([]);
  });

  test("every custom property in theme.css is used", async () => {
    const sources = await styleSources();
    const all = sources.map(([, source]) => source).join("\n");
    const defined = [...sources[0][1].matchAll(/^ {2}--([\w-]+):/gm)]
      .map(([, name]) => name)
      .filter((name) => !/^(blume|text|pastel|deep)-/.test(name));
    expect(defined.length).toBeGreaterThan(15);
    expect(
      defined.filter((name) => !new RegExp(`\\(--${name}\\b(?!-)`).test(all)),
    ).toEqual([]);
  });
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
      style: "outline",
      logos: ["html"],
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
      style: "outline",
      logos: [],
    });
    expect(summarizeRelease("No icon source changes in this release.")).toEqual(
      {
        title: "Package and docs updates",
        details: "",
        icons: [],
        style: "outline",
        logos: [],
      },
    );
  });

  test("count and draw a release that only changed the duotones", () => {
    const names = Object.keys(iconsByName);
    const diff = names.map((name) => `M\ticons-duotone/${name}.svg`).join("\n");
    const notes = renderReleaseNotes(summarizeReleaseDiff(diff), names.length);
    const summary = summarizeRelease(notes);
    expect(summary.title).toBe(`${names.length} icons updated in duotone`);
    expect(summary.details).toEndWith(` and ${names.length - 6} more.`);
    expect(summary.style).toBe("duotone");
  });

  test("show the logos of the packages and tools a release is about", () => {
    const logos = (title) => summarizeRelease(change(title)).logos;
    expect(logos("Add a SwiftUI package")).toEqual(["swift"]);
    expect(
      logos("Add Lit, Qwik, Flutter, and Compose packages").toSorted(),
    ).toEqual(["compose", "flutter", "lit", "qwik"]);
    expect(logos("Speed up Preact, Vue, Solid and Angular")).toEqual([
      "vue",
      "solid",
      "angular",
      "preact",
    ]);
    expect(logos("vadivam-react: skip the sanitizer")).toEqual(["react"]);
    expect(logos("Solid icons join the React Native package")).toEqual([]);
    const source = Object.keys(brandLogos);
    expect(releaseLogos.filter((name) => !source.includes(name))).toEqual([
      "figma",
    ]);
  });
});

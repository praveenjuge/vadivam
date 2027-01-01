import { describe, expect, test } from "bun:test";
import path from "node:path";
import { $ } from "bun";
import {
  normalizeSvg,
  updateCategoryTableMarkers,
  updateIconCountMarkers,
  updatePackageFamilyMarkers,
} from "../scripts/icons.mjs";
import { targets, targetsById } from "../scripts/packages.mjs";
import {
  iconNames,
  lucideVersion,
  readIcons,
  styles,
  validateIconMetadata,
  validateLucidePins,
  validateDuotone,
  validateStyleTwins,
  validateSvgContent,
} from "../scripts/icon-source.mjs";
import { ogPanels } from "../scripts/generators/images.mjs";
import {
  detectCircle,
  detectRoundedRect,
  gridClass,
  inkBounds,
  parsePath,
  sampleSubpath,
} from "../scripts/icon-geometry.mjs";
import {
  findUnsmoothedCorners,
  measureCorners,
  reattachEnds,
  smoothCorners,
} from "../scripts/corner-smoothing.mjs";
import { cleanPaths } from "../scripts/path-cleanup.mjs";
import { assertIconNodesPassRuntimePolicy } from "../scripts/generators/runtime-policy.mjs";
import { solidPath } from "../scripts/solid-draft.mjs";
import { area, loadPathKit } from "../scripts/skia-path.mjs";
import { repoRoot } from "./helpers.mjs";

const validSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16"/></svg>`;

describe("icon validation", () => {
  test("accepts a valid outline SVG", () => {
    expect(() =>
      validateSvgContent(validSvg, "valid-fixture.svg"),
    ).not.toThrow();
  });

  test("rejects filled Figma exports before normalization", () => {
    const outlinedExport = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 2h20v20H2z" fill="black"/></svg>`;
    expect(() => normalizeSvg(outlinedExport, "outlined-export.svg")).toThrow(
      "filled artwork cannot be normalized",
    );
  });

  test.each([
    ["a dashed stroke", 'stroke-dasharray="2 2"'],
    ["an opacity", 'opacity=".5"'],
    ["an inline style", 'style="color:red"'],
  ])(
    "rejects a path with %s instead of dropping it while normalizing",
    (_name, attribute) => {
      const svg = validSvg.replace(
        '<path d="M4 12h16"/>',
        `<path d="M4 12h16" ${attribute}/>`,
      );
      expect(() => normalizeSvg(svg, "path-attribute.svg")).toThrow(
        "path-attribute.svg: unsupported path attribute",
      );
    },
  );

  test("rejects compound paths that look like expanded strokes", () => {
    const closedShapes = Array.from(
      { length: 9 },
      (_value, index) => `M${index} 0h1v1h-1z`,
    ).join("");
    const expandedStroke = validSvg.replace("M4 12h16", closedShapes);
    expect(() =>
      validateSvgContent(expandedStroke, "expanded-stroke.svg"),
    ).toThrow("looks like expanded stroke geometry");
  });

  test.each([
    [
      "wrong viewBox",
      validSvg.replace("0 0 24 24", "0 0 32 32"),
      'expected viewBox="0 0 24 24"',
    ],
    [
      "black stroke",
      validSvg.replace("currentColor", "black"),
      'expected stroke="currentColor"',
    ],
    [
      "filled path",
      validSvg.replace("<path", '<path fill="red"'),
      "unsupported path attribute fill",
    ],
    [
      "square caps",
      validSvg.replace("round", "square"),
      'expected stroke-linecap="round"',
    ],
    [
      "wrong stroke width",
      validSvg.replace('stroke-width="2"', 'stroke-width="1.5"'),
      'expected stroke-width="2"',
    ],
    [
      "unsafe markup",
      validSvg.replace("<path", "<script/><path"),
      "unsupported <script> element",
    ],
    [
      "an inherited-name root attribute",
      validSvg.replace("<svg ", '<svg constructor="x" '),
      "unsupported root attribute constructor",
    ],
  ])("rejects %s", (_name, svg, message) => {
    expect(() => validateSvgContent(svg, "invalid-fixture.svg")).toThrow(
      `invalid-fixture.svg: ${message}`,
    );
  });

  test("accepts geometry that keeps the 2px stroke inside the 1px padding", () => {
    const edgeToEdge = validSvg.replace("M4 12h16", "M2 2h20v20H2z");
    expect(() =>
      validateSvgContent(edgeToEdge, "edge-fixture.svg"),
    ).not.toThrow();
  });

  test.each([
    ["a path on the canvas edge", validSvg.replace("M4 12h16", "M0 12h24")],
    ["a path in the padding", validSvg.replace("M4 12h16", "M1.75 12h20")],
    [
      "a curve bulging past the padding",
      validSvg.replace("M4 12h16", "M2 12a10 10 0 0 1 20 0q0 10.5 0 10.5"),
    ],
    [
      "a circle touching the edge",
      validSvg.replace(
        '<path d="M4 12h16"/>',
        '<circle cx="12" cy="12" r="11.5"/>',
      ),
    ],
    [
      "a line past the bottom",
      validSvg.replace(
        '<path d="M4 12h16"/>',
        '<line x1="12" y1="2" x2="12" y2="22.5"/>',
      ),
    ],
  ])("rejects %s", (_name, svg) => {
    expect(() => validateSvgContent(svg, "overflow-fixture.svg")).toThrow(
      "stroke reaches into the 1px padding",
    );
  });

  test("rejects path data that does not parse", () => {
    const broken = validSvg.replace("M4 12h16", "M4 12h");
    expect(() => validateSvgContent(broken, "broken-path.svg")).toThrow(
      "broken-path.svg:",
    );
  });

  test("every canonical icon passes validation in every style", async () => {
    const [outline, ...twins] = await Promise.all(
      Object.values(styles).map(async (style) =>
        (await readIcons(style)).map((icon) => icon.name),
      ),
    );
    expect(outline.length).toBeGreaterThan(0);
    for (const names of twins) expect(names).toEqual(outline);
  });

  test("every generated icon node passes the shipped runtime policy unchanged", async () => {
    await expect(
      assertIconNodesPassRuntimePolicy(await readIcons()),
    ).resolves.toBeUndefined();
  });

  test("the build rejects icon nodes the runtime policy would change", async () => {
    const icon = (iconNode) => ({ fileName: "bad.svg", iconNode });
    await expect(
      assertIconNodesPassRuntimePolicy([icon([["script", { key: "s" }]])]),
    ).rejects.toThrow("bad.svg: <script> is not allowed at runtime");
    await expect(
      assertIconNodesPassRuntimePolicy([
        icon([["path", { d: "M4 12h16", onclick: "alert(1)", key: "p" }]]),
      ]),
    ).rejects.toThrow(
      "bad.svg: <path> attribute onclick is not allowed at runtime",
    );
    await expect(
      assertIconNodesPassRuntimePolicy([
        icon([
          ["path", { d: "M4 12h16", stroke: "url(https://example.com/x#a)" }],
        ]),
      ]),
    ).rejects.toThrow(
      "bad.svg: <path> attribute stroke is not allowed at runtime",
    );
  });

  test("rejects deprecated Lucide names even when their metadata entry was renamed too", async () => {
    await expect(validateLucidePins(["check"])).resolves.toBeUndefined();
    await expect(validateLucidePins(["check", "alert-circle"])).rejects.toThrow(
      "Deprecated or non-canonical icon names for Lucide",
    );
    const rankings = { lucideVersion: "0.0.1", icons: [{ name: "check" }] };
    await expect(validateLucidePins(["check"], { rankings })).rejects.toThrow(
      "metadata/lucide-rankings.json is for Lucide 0.0.1",
    );
    const docs = { dependencies: { lucide: "0.0.1" } };
    await expect(validateLucidePins(["check"], { docs })).rejects.toThrow(
      "apps/docs/package.json pins lucide 0.0.1",
    );
  });

  test("requires tags and known categories for exactly the shipped icons", () => {
    const metadata = {
      categories: { arrows: { title: "Arrows" } },
      icons: { check: { tags: ["done"], categories: ["arrows"] } },
    };
    expect(() => validateIconMetadata(["check"], metadata)).not.toThrow();
    expect(() => validateIconMetadata(["check", "x"], metadata)).toThrow(
      "has no entry for: x",
    );
    expect(() => validateIconMetadata([], metadata)).toThrow(
      "lists icons with no SVG: check",
    );
    metadata.icons.check.categories = ["unknown"];
    expect(() => validateIconMetadata(["check"], metadata)).toThrow(
      "needs at least one known category",
    );
  });

  test("updates every marked icon count without changing unrelated numbers", () => {
    const content = [
      "<!-- vadivam-icon-count:start -->",
      "Ships 240 icons at 24px.",
      "<!-- vadivam-icon-count:end -->",
      "Version 2 remains unchanged.",
    ].join("\n");
    expect(updateIconCountMarkers(content, 260)).toBe(
      content.replace("Ships 240 icons", "Ships 260 icons"),
    );
    expect(() => updateIconCountMarkers("Ships 240 icons.", 260)).toThrow(
      "missing vadivam icon count markers",
    );
  });

  test("rewrites the marked categories table with per-category icon counts", () => {
    const content = [
      "Intro.",
      "{/* <!-- vadivam-categories:start --> */}",
      "",
      "stale table",
      "",
      "{/* <!-- vadivam-categories:end --> */}",
    ].join("\n");
    const updated = updateCategoryTableMarkers(content, ["activity", "check"]);
    expect(updated).toStartWith(
      "Intro.\n{/* <!-- vadivam-categories:start --> */}\n\n| Category | Icons | Description |\n",
    );
    expect(updated).toEndWith("|\n\n{/* <!-- vadivam-categories:end --> */}");
    expect(updated).not.toContain("stale table");
    expect(updated).toContain("| [Medical](/icons?category=medical) | 1 |");
    expect(updateCategoryTableMarkers(updated, ["activity", "check"])).toBe(
      updated,
    );
    const crlf = content.replaceAll("\n", "\r\n");
    expect(updateCategoryTableMarkers(crlf, ["activity", "check"])).toBe(
      updated.replaceAll("\n", "\r\n"),
    );
    expect(() =>
      updateCategoryTableMarkers("No markers.", ["activity"]),
    ).toThrow("missing vadivam categories markers");
  });

  test("links every other package in a README's package family line", () => {
    const react = targetsById.react;
    const content =
      "Intro.\n<!-- vadivam-packages:start -->\nstale\n<!-- vadivam-packages:end -->\nOutro.";
    const updated = updatePackageFamilyMarkers(content, react);
    const line = updated.split("\n")[2];
    expect(line).toStartWith(
      "Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · ",
    );
    for (const target of targets.filter((target) => target !== react))
      expect(line).toContain(`[${target.label}](`);
    expect(line).not.toContain("vadivam-react)");
    expect(line).toContain("(https://pub.dev/packages/vadivam)");
    expect(line).toContain(
      "(https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose)",
    );
    expect(updatePackageFamilyMarkers(updated, react)).toBe(updated);
    expect(() => updatePackageFamilyMarkers("No markers.", react)).toThrow(
      "missing vadivam-packages markers",
    );
  });
});

const validSolidSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M1 12a11 11 0 1 0 22 0 11 11 0 1 0-22 0M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0"/></svg>`;

describe("solid icon validation", () => {
  test("accepts a valid solid SVG", () => {
    expect(() =>
      validateSvgContent(validSolidSvg, "solid-fixture.svg", styles.solid),
    ).not.toThrow();
  });

  test("requires the solid root and rejects the outline one", () => {
    expect(() =>
      validateSvgContent(validSvg, "outline-as-solid.svg", styles.solid),
    ).toThrow('expected fill="currentColor"');
    expect(() =>
      validateSvgContent(validSolidSvg, "solid-as-outline.svg"),
    ).toThrow('expected fill="none"');
  });

  test("rejects stroked artwork before normalization", () => {
    const stroked = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 12h16" stroke="black" stroke-width="2"/></svg>`;
    expect(() => normalizeSvg(stroked, "stroked.svg", styles.solid)).toThrow(
      "stroked artwork cannot be normalized",
    );
    const rootStroke = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="black" xmlns="http://www.w3.org/2000/svg"><path d="M4 12h16"/></svg>`;
    expect(() =>
      normalizeSvg(rootStroke, "root-stroke.svg", styles.solid),
    ).toThrow("stroked artwork cannot be normalized");
  });

  test("keeps a nonzero fill's area under the evenodd root", async () => {
    const PK = await loadPathKit();
    const nested = "M2 2h20v20H2z M8 8h8v8H8z";
    const filledArea = (svg) =>
      area(solidPath(PK, normalizeSvg(svg, "nested.svg", styles.solid)));
    const nonzero = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${nested}" fill="black"/></svg>`;
    expect(filledArea(nonzero)).toBeCloseTo(400, 1);
    const evenOdd = nonzero.replace("<path ", '<path fill-rule="evenodd" ');
    expect(filledArea(evenOdd)).toBeCloseTo(400 - 64, 1);
  });

  test("drops unpainted shapes instead of filling them", async () => {
    const PK = await loadPathKit();
    const filledArea = (svg) =>
      area(solidPath(PK, normalizeSvg(svg, "unpainted.svg", styles.solid)));
    const square = '<path d="M8 8h8v8H8z" fill="black"/>';
    const hidden = [
      '<path d="M2 2h20v20H2z" fill="none"/>',
      '<path d="M2 2h20v20H2z" fill="black" fill-opacity="0"/>',
      '<path id="frame" d="M2 2h20v20H2z" fill="none"/>',
      '<g fill="none"><path d="M2 2h20v20H2z"/></g>',
    ];
    for (const shape of hidden) {
      const svg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">${shape}${square}</svg>`;
      expect(filledArea(svg)).toBeCloseTo(64, 1);
    }
    const unpainted = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">${hidden[0]}</svg>`;
    expect(() =>
      normalizeSvg(unpainted, "unpainted.svg", styles.solid),
    ).toThrow("unpainted.svg:");
  });

  test("normalizes a Figma export to the solid root", () => {
    const exported = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0" fill="black"/></svg>`;
    const normalized = normalizeSvg(exported, "export.svg", styles.solid);
    expect(normalized.split("\n")[0]).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd">',
    );
    expect(normalized).not.toContain('fill="black"');
    expect(normalizeSvg(normalized, "export.svg", styles.solid)).toBe(
      normalized,
    );
  });

  test("keeps the shape inside the 0.75px padding", () => {
    const edge = validSolidSvg.replace(
      /d="[^"]*"/,
      'd="M0.75 0.75h22.5v22.5H0.75z"',
    );
    expect(() =>
      validateSvgContent(edge, "edge.svg", styles.solid),
    ).not.toThrow();
    const past = validSolidSvg.replace(
      /d="[^"]*"/,
      'd="M0.5 0.75h22.75v22.5H0.5z"',
    );
    expect(() => validateSvgContent(past, "past.svg", styles.solid)).toThrow(
      "shape reaches into the 0.75px padding",
    );
  });

  test("requires a single path, since native packages fill every shape as one even-odd path", () => {
    const twoPaths = validSolidSvg.replace(
      /<path [^>]*\/>/,
      '<path d="M2 2h12v12H2z"/><path d="M10 10h12v12H10z"/>',
    );
    expect(() =>
      validateSvgContent(twoPaths, "two-paths.svg", styles.solid),
    ).toThrow("must be a single <path>");
  });

  test("allows the compound paths that cut-outs need", () => {
    const cutOuts = Array.from(
      { length: 12 },
      (_value, index) => `M${4 + index} 4h0.5v1h-0.5z`,
    ).join("");
    const svg = validSolidSvg.replace(
      /d="[^"]*"/,
      `d="M2 2h20v20H2z${cutOuts}"`,
    );
    expect(() =>
      validateSvgContent(svg, "cut-outs.svg", styles.solid),
    ).not.toThrow();
  });

  test("requires a duotone to follow its outline and to have a second tone", () => {
    const line = (d, extra) => ["path", { d, ...extra }];
    const outline = [
      { name: "a", iconNode: [line("M4 4h16"), line("M4 12h16")] },
      { name: "b", iconNode: [line("M4 4h16")] },
    ];
    const duotone =
      (a, b = [line("M4 4h16")]) =>
      () =>
        validateDuotone(outline, [
          { name: "a", iconNode: a },
          { name: "b", iconNode: b },
        ]);
    const soft = line("M4 4h16", { opacity: "0.3" });
    expect(duotone([soft, line("M4 12h16")])).not.toThrow();
    expect(duotone([soft, line("M4 13h16")])).toThrow(
      "a: its lines differ from the outline icon",
    );
    expect(duotone([line("M4 4h16"), line("M4 12h16")])).toThrow(
      "a: it has no second tone",
    );
  });

  test("requires every icon in every style", () => {
    expect(() =>
      validateStyleTwins({ outline: ["a", "b"], solid: ["a", "b"] }),
    ).not.toThrow();
    expect(() =>
      validateStyleTwins({ outline: ["a", "b"], solid: ["a"] }),
    ).toThrow("solid is missing 1 icon(s) drawn in outline: b");
    expect(() =>
      validateStyleTwins({ outline: ["a"], solid: ["a", "c"] }),
    ).toThrow("solid has 1 icon(s) with no outline twin: c");
  });
});

describe("icon geometry", () => {
  test("parses relative, shorthand, and compact arc commands to absolute segments", () => {
    const [subpath] = parsePath(
      "m2 2h4v4H2zM10 10c1 0 2 1 2 2s1 2 2 2a2 2 0 011-1",
    );
    expect(subpath.closed).toBe(true);
    expect(subpath.segments.map((segment) => segment.to)).toEqual([
      [6, 2],
      [6, 6],
      [2, 6],
      [2, 2],
    ]);
    const curves = parsePath("M10 10c1 0 2 1 2 2s1 2 2 2a2 2 0 011-1")[0]
      .segments;
    expect(curves.map((segment) => segment.type)).toEqual(["C", "C", "A"]);
    expect(curves[1].c1).toEqual([12, 13]);
    expect(curves[2]).toMatchObject({
      largeArc: false,
      sweep: true,
      to: [15, 13],
    });
  });

  test("measures the canvas keylines", () => {
    const [circle] = parsePath("M2 12a10 10 0 0 1 20 0 10 10 0 0 1-20 0");
    expect(detectCircle(circle)).toEqual({ cx: 12, cy: 12, r: 10 });
    const [square] = parsePath(
      "M8 22h8a6 6 0 0 0 6-6V8a6 6 0 0 0-6-6H8a6 6 0 0 0-6 6v8a6 6 0 0 0 6 6",
    );
    expect(detectRoundedRect(square)).toEqual({
      x: 2,
      y: 2,
      width: 20,
      height: 20,
      r: 6,
      smoothing: 0,
    });
    const [smoothed] = parsePath(
      smoothCorners(
        "M8 22h8a6 6 0 0 0 6-6V8a6 6 0 0 0-6-6H8a6 6 0 0 0-6 6v8a6 6 0 0 0 6 6",
      ),
    );
    expect(detectRoundedRect(smoothed)).toEqual({
      x: 2,
      y: 2,
      width: 20,
      height: 20,
      r: 6,
      smoothing: 0.6,
    });
    expect(inkBounds([["path", { d: "M2 12a10 10 0 0 1 20 0" }]])).toEqual({
      minX: 1,
      minY: 1,
      maxX: 23,
      maxY: 13,
    });
  });

  test("classifies grid alignment", () => {
    expect([gridClass(12), gridClass(11.5), gridClass(11.25)]).toEqual([
      "integer",
      "half",
      "other",
    ]);
  });
});

const roundedRect = (x, y, w, h, r) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`;

describe("corner smoothing", () => {
  test("draws Figma's 60% smoothed corner on the square keyline", () => {
    const smoothed = smoothCorners(
      "M8 22h8a6 6 0 0 0 6-6V8a6 6 0 0 0-6-6H8a6 6 0 0 0-6 6v8a6 6 0 0 0 6 6",
    );
    // Figma's own numbers for r 6 at 60%.
    expect(
      smoothed.startsWith(
        "M11.6 22L12.4 22C15.7603 22 17.4405 22 18.7239 21.346A6 6 0 0 0 21.346 18.7239",
      ),
    ).toBe(true);
    expect(
      measureCorners(smoothed).map(({ r, smoothing }) => [
        r,
        Number(smoothing.toFixed(4)),
      ]),
    ).toEqual(Array(4).fill([6, 0.6]));
  });

  test("is idempotent", () => {
    const once = smoothCorners(roundedRect(2, 4, 20, 16, 4));
    expect(once).not.toBe(roundedRect(2, 4, 20, 16, 4));
    expect(smoothCorners(once)).toBe(once);
    expect(findUnsmoothedCorners(once)).toEqual([]);
  });

  test("tightens the radius on edges of 8px or more to keep 60%", () => {
    const corners = measureCorners(smoothCorners(roundedRect(6, 6, 12, 12, 4)));
    expect(
      corners.map(({ r, smoothing }) => [r, Number(smoothing.toFixed(4))]),
    ).toEqual(Array(4).fill([3.75, 0.6]));
  });

  test("keeps the radius on shorter edges and smooths as much as fits", () => {
    const corners = measureCorners(smoothCorners(roundedRect(9, 9, 6, 6, 2)));
    expect(
      corners.map(({ r, smoothing }) => [r, Number(smoothing.toFixed(4))]),
    ).toEqual(Array(4).fill([2, 0.5]));
  });

  test("keeps the radius at corners sharper than 90° so their tip stays put", () => {
    const d =
      "m20.816 6.024-6.263 14.093a1.484 1.484 0 0 1-2.832-.438l-.479-4.307a2.96 2.96 0 0 0-2.614-2.614l-4.307-.479a1.484 1.484 0 0 1-.438-2.832l14.093-6.263a2.153 2.153 0 0 1 2.84 2.84";
    const smoothed = smoothCorners(d);
    expect(measureCorners(smoothed).length).toBe(4);
    const before = inkBounds([["path", { d }]]);
    const after = inkBounds([["path", { d: smoothed }]]);
    for (const key of ["minX", "minY"])
      expect(after[key]).toBeGreaterThanOrEqual(before[key] - 1e-3);
    for (const key of ["maxX", "maxY"])
      expect(after[key]).toBeLessThanOrEqual(before[key] + 1e-3);
  });

  test("sees the whole edge when a closed subpath starts partway along it", () => {
    const smoothed = smoothCorners(
      "M15 2h1a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6z",
    );
    expect(
      measureCorners(smoothed).map(({ r, smoothing }) => [
        r,
        Number(smoothing.toFixed(4)),
      ]),
    ).toEqual(Array(4).fill([6, 0.6]));
    expect(smoothCorners(smoothed)).toBe(smoothed);
  });

  test("keeps a stroke that ended on a corner attached to the smoothed curve", () => {
    const cup = "M3 10h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z";
    const handle = "M17 12h1a3 3 0 0 1 0 6h-1.803";
    const [, attached] = reattachEnds(
      [cup, handle],
      [smoothCorners(cup), handle],
    );
    const end = parsePath(attached)[0].segments.at(-1).to;
    expect(end[1]).toBe(18);
    expect(end[0]).toBeCloseTo(16.79, 2);
    const curve = sampleSubpath(parsePath(smoothCorners(cup))[0], 0.005);
    expect(
      Math.min(...curve.map(([x, y]) => Math.hypot(x - end[0], y - end[1]))),
    ).toBeLessThan(0.01);
  });

  test("leaves stroke ends alone when nothing they touch was smoothed", () => {
    const paths = ["M16 18.072q.027.252-.004.515", "M16 18.072v.208"];
    expect(reattachEnds(paths, paths)).toEqual(paths);
  });

  test("keeps dots drawn as tiny lines", () => {
    const smoothed = smoothCorners(
      "M9 2h6a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4m3 15h.01",
    );
    expect(smoothed.endsWith("M12 17L12.01 17")).toBe(true);
  });

  test("smooths corners of any angle", () => {
    const d = "M4 20L9.5 10.474A3 3 0 0 1 14.696 10.474L20 19.66";
    const [corner] = measureCorners(smoothCorners(d));
    expect(Number(((corner.turn * 180) / Math.PI).toFixed(1))).toBe(120);
    expect(Number(corner.smoothing.toFixed(4))).toBe(0.6);
  });

  test.each([
    ["a circle", "M2 12a10 10 0 0 1 20 0 10 10 0 0 1-20 0"],
    [
      "a pill with no straight run beside its arcs",
      "M8 10h8a2 2 0 0 1 0 4H8a2 2 0 0 1 0-4",
    ],
    ["a gentle bend", "M7 20v-6a35 35 0 0 1 .117-1.66L8 8"],
    ["an arc at a free end", "M3 12h6a3 3 0 0 1 3 3"],
    [
      "an arc that does not meet its lines tangentially",
      "M2 2h8a4 4 0 0 1 4 4l6 6",
    ],
  ])("leaves %s unchanged", (_name, d) => {
    expect(smoothCorners(d)).toBe(d);
  });

  test("rejects plain rounded corners and normalization fixes them", () => {
    const plain = validSvg.replace("M4 12h16", roundedRect(2, 2, 20, 20, 6));
    expect(() => validateSvgContent(plain, "plain-corners.svg")).toThrow(
      "plain-corners.svg: 4 rounded corner(s) use a plain circular arc",
    );
    const normalized = normalizeSvg(plain, "plain-corners.svg");
    expect(() =>
      validateSvgContent(normalized, "plain-corners.svg"),
    ).not.toThrow();
    expect(normalizeSvg(normalized, "plain-corners.svg")).toBe(normalized);
  });

  test("rejects rect elements with rounded corners", () => {
    const rect = validSvg.replace(
      '<path d="M4 12h16"/>',
      '<rect x="2" y="2" width="20" height="20" rx="6"/>',
    );
    expect(() => validateSvgContent(rect, "rect.svg")).toThrow(
      "cannot carry corner smoothing",
    );
  });

  test("never moves ink outward", () => {
    for (const d of [
      roundedRect(2, 2, 20, 20, 6),
      roundedRect(5, 2, 14, 20, 4),
      roundedRect(2, 2, 8, 8, 3),
    ]) {
      const before = inkBounds([["path", { d }]]);
      const after = inkBounds([["path", { d: smoothCorners(d) }]]);
      expect(after.minX).toBeGreaterThanOrEqual(before.minX - 1e-9);
      expect(after.maxY).toBeLessThanOrEqual(before.maxY + 1e-9);
    }
  });
});

describe("social image", () => {
  test("shows every style, each with its own icons", async () => {
    expect(ogPanels.map(({ style }) => style)).toEqual(Object.values(styles));
    const shown = ogPanels.flatMap(({ icons }) => icons);
    expect(shown).toHaveLength(48);
    expect(new Set(shown).size).toBe(shown.length);
    const names = new Set(await iconNames());
    expect(shown.filter((name) => !names.has(name))).toEqual([]);
  });
});

describe("path cleanup", () => {
  test("joins strokes that meet into one, preferring the straight continuation", () => {
    const { paths, joins } = cleanPaths(["M4 6h8M12 6h8M12 6v12"]);
    expect(joins).toBe(1);
    expect(paths).toEqual(["M4 6L20 6M12 6L12 18"]);
  });

  test("reverses a stroke to join it end to end", () => {
    const { paths } = cleanPaths(["M4 4h8M20 4h-8"]);
    expect(paths).toEqual(["M4 4L20 4"]);
    const { paths: curved } = cleanPaths(["M4 12h4M12 8a4 4 0 0 0-4 4"]);
    expect(curved).toEqual(["M4 12L8 12A4 4 0 0 1 12 8"]);
  });

  test("joins a loop drawn in pieces and leaves it open where it meets", () => {
    const { paths } = cleanPaths(["M4 4h16M20 4v16M20 20H4M4 20V4"]);
    expect(paths).toEqual(["M4 4L20 4L20 20L4 20L4 4"]);
  });

  test("removes lone movetos and stubs hidden under another stroke", () => {
    const { paths, debris } = cleanPaths(["M2 9h20M21.916 9h.001M7 7M2 9z"]);
    expect(debris).toBe(3);
    expect(paths).toEqual(["M2 9L22 9"]);
  });

  test("keeps dots drawn as tiny lines", () => {
    const d = "M4 12h10M18 12h.01";
    expect(cleanPaths([d])).toEqual({
      paths: [d],
      debris: 0,
      joins: 0,
      merges: 0,
      nodes: 0,
      snaps: 0,
    });
  });

  test("removes stray nodes shorter than 0.05px inside a stroke", () => {
    const { paths, nodes } = cleanPaths(["M4 12h8l.02.01L20 12"]);
    expect(nodes).toBe(1);
    expect(paths).toEqual(["M4 12L20 12"]);
  });

  test("snaps lines just off the whole-pixel grid and what meets them", () => {
    const { paths, snaps } = cleanPaths(["M5.937 4v16M3 5.937h16"]);
    expect(snaps).toBe(2);
    expect(paths).toEqual(["M6 4L6 20M3 6L19 6"]);
  });

  test.each([
    ["half-pixel lines", "M4 4.5h16"],
    ["short ticks", "M4 4.95v.5"],
    ["lines 0.1px or more off the grid", "M4 4.9h16"],
  ])("leaves %s where they are", (_name, d) => {
    expect(cleanPaths([d]).snaps).toBe(0);
  });

  test("rejects unclean path data and normalization cleans it", () => {
    const split = validSvg.replace("M4 12h16", "M4 12h8m0 0h8M7.95 6v12");
    expect(() => validateSvgContent(split, "split.svg")).toThrow(
      "split.svg: 1 stroke(s) split where they meet, 1 straight line(s) split in pieces, 1 line(s) less than 0.1px off the whole-pixel grid; run bun run icons:optimize",
    );
    const normalized = normalizeSvg(split, "split.svg");
    expect(normalized).toContain('<path d="M4 12h16M8 6v12"/>');
    expect(() => validateSvgContent(normalized, "split.svg")).not.toThrow();
    expect(normalizeSvg(normalized, "split.svg")).toBe(normalized);
  });
});

describe("subpath starts", () => {
  test("rejects a subpath that starts after z without a move", () => {
    expect(() =>
      validateSvgContent(
        validSvg.replace("M4 12h16", "M4 4h6v6H4zh6"),
        "move.svg",
      ),
    ).toThrow('start a subpath after "z" without a move');
  });

  test("optimization starts every subpath with a move", () => {
    const svg = validSvg.replace("M4 12h16", "M4 4h6v6H4za3 3 0 0 0 3 3");
    expect(normalizeSvg(svg, "move.svg")).not.toMatch(/[zZ]\s*[a-ln-yA-LN-Y]/);
  });

  test("optimizing a restored move again changes nothing", () => {
    const once = normalizeSvg(
      validSvg.replace("M4 12h16", "M4 4h6v6H4zM4 4l2 2"),
      "move.svg",
    );
    expect(normalizeSvg(once, "move.svg")).toBe(once);
  });
});

describe("stroke joins", () => {
  test("rejects a stroke that stops 1px short of another", () => {
    expect(() =>
      validateSvgContent(
        validSvg.replace("M4 12h16", "M4 12h16M12 4v7"),
        "joins.svg",
      ),
    ).toThrow("1 stroke end(s) stop short of another stroke");
  });

  test("rejects the same near miss drawn with <line> elements", () => {
    const svg = validSvg.replace(
      '<path d="M4 12h16"/>',
      '<line x1="4" y1="12" x2="20" y2="12"/><line x1="12" y1="4" x2="12" y2="11"/>',
    );
    expect(() => validateSvgContent(svg, "joins.svg")).toThrow(
      "1 stroke end(s) stop short of another stroke",
    );
  });

  test.each([
    ["a stroke that meets another", "M4 12h16M12 4v8"],
    ["a stroke that overhangs another", "M4 12h16M12 4v9"],
    ["a 2px gap", "M4 12h16M12 4v5"],
  ])("accepts %s", (_name, d) => {
    expect(() =>
      validateSvgContent(validSvg.replace("M4 12h16", d), "joins.svg"),
    ).not.toThrow();
  });
});

describe("Lucide comparison", () => {
  test("the docs compare against the pinned Lucide release", async () => {
    const docs = await Bun.file(
      new URL("../apps/docs/package.json", import.meta.url),
    ).json();
    expect(docs.devDependencies.lucide).toBe(lucideVersion);
  });
});

test("icons:build names the packages it can't build", async () => {
  const { exitCode, stderr } =
    await $`bun ${path.join(repoRoot, "scripts/icons.mjs")} build fluter`
      .quiet()
      .nothrow();
  expect(exitCode).not.toBe(0);
  expect(stderr.toString()).toContain("Unknown packages: fluter");
});

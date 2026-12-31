import path from "node:path";
import { optimize } from "svgo";
import { reattachEnds, smoothCorners } from "./corner-smoothing.mjs";
import { iconSvg, svgInner, svgPathData } from "./icon-styles.mjs";
import {
  asArray,
  iconCategories,
  iconNames,
  lucideMetadata,
  parseSvg,
  readIcons,
  sourceDirectory,
  styles,
  subpathWithoutMove,
  validateIconMetadata,
  validateIconName,
  validateLucidePins,
  validateStyleTwins,
  validateSvgContent,
} from "./icon-source.mjs";
import { root, shadcnRegistryDirectory } from "./lib/paths.mjs";
import { npmPackages, registryUrl, targets, targetsById } from "./packages.mjs";
import { cleanPaths } from "./path-cleanup.mjs";
import { evenOddPathData, loadPathKit } from "./skia-path.mjs";
import {
  assertGeneratorsMatchPackages,
  generators,
  packageApis,
} from "./generators/index.mjs";
import { buildOg, ogPath } from "./generators/images.mjs";
import { assertIconNodesPassRuntimePolicy } from "./generators/runtime-policy.mjs";
import { buildShadcnRegistry } from "./generators/shadcn.mjs";
import {
  allocateFontCodepoints,
  fontCodepointsPath,
} from "./generators/static.mjs";
import { buildWebAssets } from "./generators/web.mjs";

const iconCountFiles = [
  path.join(root, "README.md"),
  path.join(root, "apps/docs/docs/index.mdx"),
];
const iconCountPattern =
  /(<!-- vadivam-icon-count:start -->[\s\S]*?)(\d+)([\s\S]*?<!-- vadivam-icon-count:end -->)/g;
const categoriesDocPath = path.join(
  root,
  "apps/docs/docs/(icons)/03-categories.mdx",
);
const categoryTablePattern =
  /(<!-- vadivam-categories:start --> \*\/\}(\r?\n))[\s\S]*?(\r?\n\{\/\* <!-- vadivam-categories:end -->)/;
const packageReadmes = targets.map((target) => [
  target,
  path.join(root, target.directory, "README.md"),
]);
const packageFamilyPattern =
  /(<!-- vadivam-packages:start -->\r?\n)[\s\S]*?(\r?\n<!-- vadivam-packages:end -->)/;

export const buildInputs = ["LICENSE"];

export const committedOutputs = [
  ...Object.values(styles).map(sourceDirectory),
  ...iconCountFiles,
  categoriesDocPath,
  ...packageReadmes.map(([, readme]) => readme),
  ogPath,
  fontCodepointsPath,
].map((file) => path.relative(root, file));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const svgoConfig = {
  multipass: true,
  plugins: [
    {
      name: "preset-default",
      params: {
        overrides: {
          cleanupIds: false,
          convertShapeToPath: false,
        },
      },
    },
  ],
};

// SVGO skips a shape that has an id, so unused ids go first.
const filledSvgoConfig = {
  ...svgoConfig,
  plugins: [
    {
      name: "preset-default",
      params: {
        overrides: {
          convertShapeToPath: false,
          removeUselessStrokeAndFill: { removeNone: true },
        },
      },
    },
  ],
};

function optimizeSvg(svg, file, config = svgoConfig) {
  const result = optimize(svg, { ...config, path: file });
  if (result.error) throw new Error(`${file}: ${result.error}`);
  return result.data;
}

const pathPattern = /(<path\b[^>]*\sd=")([^"]*)("[^>]*>)/g;
const mapPathData = (svg, map) =>
  svg.replace(
    pathPattern,
    (_match, prefix, d, suffix) => `${prefix}${map(d)}${suffix}`,
  );

// SVGO drops the move after a closepath, and WebKit then draws some subpaths
// from the wrong point.
function restoreSubpathMoves(d) {
  return d
    .replace(subpathWithoutMove, "$1m0 0")
    .replace(/([zZ]m0 0)l(?=\d|\.)/g, "$1 ")
    .replace(/([zZ]m0 0)l(?=-)/g, "$1");
}

function withStyleRoot(optimized, file, style, paint) {
  // SVGO writes a self-closing root when it drops every shape.
  assert(
    optimized.includes("</svg>"),
    `${file}: optimized SVG is missing root`,
  );
  const normalized = iconSvg(
    style,
    svgInner(mapPathData(optimized, restoreSubpathMoves))
      .replace(paint, "")
      .trim(),
  );
  validateSvgContent(normalized, file, style);
  return normalized;
}

function assertSourcePaint(svg, file, style) {
  const paint = style.stroked ? "@fill" : "@stroke";
  const visit = (current) => {
    const value = current[paint];
    assert(
      value === undefined || value === "none",
      style.stroked
        ? `${file}: filled artwork cannot be normalized; use open centerline strokes instead of outlined stroke geometry`
        : `${file}: stroked artwork cannot be normalized; outline strokes into filled shapes for solid icons`,
    );
    for (const [tag, children] of Object.entries(current)) {
      if (tag.startsWith("@")) continue;
      for (const item of asArray(children)) {
        if (item && typeof item === "object") visit(item);
      }
    }
  };
  visit(parseSvg(svg, file));
}

export function normalizeSvg(svg, file, style = styles.outline) {
  assertSourcePaint(svg, file, style);
  return style.stroked
    ? normalizeStrokedSvg(svg, file, style)
    : normalizeFilledSvg(svg, file, style);
}

// SVGO turns Figma's circular curves into arcs, so it runs before smoothing.
function normalizeStrokedSvg(svg, file, style) {
  const replacePaths = (content, paths) => {
    let index = 0;
    return content.replace(pathPattern, (match, prefix, d, suffix) => {
      const next = paths[index++];
      if (next !== null) return `${prefix}${next}${suffix}`;
      return suffix.endsWith("/>") ? "" : match;
    });
  };
  const first = optimizeSvg(svg, file);
  const cleaned = optimizeSvg(
    replacePaths(first, cleanPaths(svgPathData(first)).paths),
    file,
  );
  const original = svgPathData(cleaned);
  const smoothed = replacePaths(
    cleaned,
    reattachEnds(
      original,
      original.map((d) => smoothCorners(d)),
    ),
  );
  return withStyleRoot(
    optimizeSvg(smoothed, file),
    file,
    style,
    /\s(?:fill|stroke|stroke-width|stroke-linecap|stroke-linejoin)="[^"]*"/g,
  );
}

const pathKit = await loadPathKit();

function normalizeFilledSvg(svg, file, style) {
  let optimized = optimizeSvg(svg, file, filledSvgoConfig);
  const rootRule = optimized
    .match(/<svg\b[^>]*>/)?.[0]
    .match(/\sfill-rule="([^"]*)"/)?.[1];
  optimized = optimized.replace(pathPattern, (match, prefix, d, suffix) => {
    const rule =
      match.match(/\sfill-rule="([^"]*)"/)?.[1] ?? rootRule ?? "nonzero";
    const converted = rule === "evenodd" ? null : evenOddPathData(pathKit, d);
    return converted ? `${prefix}${converted}${suffix}` : match;
  });
  // SVGO can turn a smoothed curve back into an arc.
  for (let pass = 0; pass < 4; pass += 1) {
    const next = optimizeSvg(mapPathData(optimized, smoothCorners), file);
    if (next === optimized) break;
    optimized = next;
  }
  return withStyleRoot(
    optimized,
    file,
    style,
    /\s(?:fill|fill-rule|clip-rule|stroke|stroke-width|stroke-linecap|stroke-linejoin)="[^"]*"/g,
  );
}

export function updateIconCountMarkers(content, count) {
  let matches = 0;
  const updated = content.replace(
    iconCountPattern,
    (_match, before, _current, after) => {
      matches += 1;
      return `${before}${count}${after}`;
    },
  );
  assert(matches > 0, "missing vadivam icon count markers");
  return updated;
}

function categoryTable(names) {
  const rows = iconCategories.map(({ id, title, description = "" }) => {
    const count = names.filter((name) =>
      lucideMetadata.icons[name]?.categories.includes(id),
    ).length;
    return `| [${title}](/icons?category=${id}) | ${count} | ${description} |`;
  });
  return [
    "| Category | Icons | Description |",
    "| --- | --: | --- |",
    ...rows,
  ].join("\n");
}

export function updateCategoryTableMarkers(content, names) {
  assert(
    categoryTablePattern.test(content),
    "missing vadivam categories markers",
  );
  return content.replace(
    categoryTablePattern,
    (_match, before, newline, after) =>
      `${before}${newline}${categoryTable(names).replaceAll("\n", newline)}${newline}${after}`,
  );
}

export function updatePackageFamilyMarkers(content, target) {
  assert(
    packageFamilyPattern.test(content),
    `missing vadivam-packages markers in the ${target.packageName} README`,
  );
  const family = targets
    .filter((other) => other !== target)
    .map((other) => `[${other.label}](${registryUrl(other)})`);
  return content.replace(
    packageFamilyPattern,
    (_match, start, end) =>
      `${start}Package family: ${family.join(" · ")}${end}`,
  );
}

async function synchronizeDocCounts(names, { check = false } = {}) {
  const updates = [
    ...iconCountFiles.map((filePath) => [
      filePath,
      (content) => updateIconCountMarkers(content, names.length),
    ]),
    [
      categoriesDocPath,
      (content) => updateCategoryTableMarkers(content, names),
    ],
    ...packageReadmes.map(([target, readme]) => [
      readme,
      (content) => updatePackageFamilyMarkers(content, target),
    ]),
  ];
  for (const [filePath, update] of updates) {
    const original = await Bun.file(filePath).text();
    const updated = update(original);
    if (updated === original) continue;
    assert(
      !check,
      `${path.relative(root, filePath)}: generated sections are stale; run bun run icons:optimize`,
    );
    await Bun.write(filePath, updated);
  }
}

async function optimizeIcons() {
  const normalizedIcons = [];
  for (const style of Object.values(styles)) {
    for (const name of await iconNames(style)) {
      const filePath = path.join(sourceDirectory(style), `${name}.svg`);
      normalizedIcons.push([
        filePath,
        normalizeSvg(await Bun.file(filePath).text(), `${name}.svg`, style),
      ]);
    }
  }
  for (const [filePath, svg] of normalizedIcons) {
    await Bun.write(filePath, svg);
  }
  const names = await iconNames();
  await synchronizeDocCounts(names);
  console.log(
    `Optimized ${names.length} icons in ${Object.keys(styles).length} styles.`,
  );
}

async function checkIcons() {
  const namesByStyle = {};
  for (const style of Object.values(styles)) {
    namesByStyle[style.id] = await iconNames(style);
    for (const name of namesByStyle[style.id]) {
      validateIconName(name, `${name}.svg`);
      const file = path.join(sourceDirectory(style), `${name}.svg`);
      validateSvgContent(
        await Bun.file(file).text(),
        path.relative(root, file),
        style,
      );
    }
  }
  validateStyleTwins(namesByStyle);
  validateIconMetadata(namesByStyle.outline);
  await validateLucidePins(namesByStyle.outline);
  await synchronizeDocCounts(namesByStyle.outline, { check: true });
  console.log(
    `Checked ${namesByStyle.outline.length} icons in ${Object.keys(styles).length} styles against Lucide ${lucideMetadata.lucideVersion}.`,
  );
}

async function build() {
  assertGeneratorsMatchPackages();
  const iconsByStyle = {};
  for (const style of Object.values(styles))
    iconsByStyle[style.id] = await readIcons(style);
  const names = iconsByStyle.outline.map((icon) => icon.name);
  validateStyleTwins(
    Object.fromEntries(
      Object.entries(iconsByStyle).map(([id, icons]) => [
        id,
        icons.map((icon) => icon.name),
      ]),
    ),
  );
  await validateLucidePins(names);
  await assertIconNodesPassRuntimePolicy(Object.values(iconsByStyle).flat());
  await synchronizeDocCounts(names);
  for (const target of targets) {
    await generators[target.id].build({
      iconsByStyle,
      directory: path.join(root, target.directory),
      packageApis,
    });
  }
  await Promise.all(
    [...npmPackages, targetsById.swift].map(({ directory }) =>
      Bun.write(
        path.join(root, directory, "LICENSE"),
        Bun.file(path.join(root, "LICENSE")),
      ),
    ),
  );
  await buildWebAssets(iconsByStyle);
  await buildShadcnRegistry(iconsByStyle, shadcnRegistryDirectory);
  console.log(`Built packages and web assets for ${names.length} icons.`);
}

const commands = new Map([
  ["optimize", optimizeIcons],
  ["check", checkIcons],
  ["build", build],
  ["font-codepoints", async () => allocateFontCodepoints(await readIcons())],
  ["og", buildOg],
  ["outputs", async () => console.log(committedOutputs.join("\n"))],
]);

if (import.meta.main) {
  const command = commands.get(process.argv[2]);
  if (!command) {
    console.error(
      `Usage: bun scripts/icons.mjs <${[...commands.keys()].join("|")}>`,
    );
    process.exit(1);
  }
  await command();
}

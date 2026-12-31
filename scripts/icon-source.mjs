import path from "node:path";
import {
  elementPathData,
  inkBounds,
  parsePath,
  sampleSubpath,
  shortStrokeEnds,
} from "./icon-geometry.mjs";
import { findUnsmoothedCorners } from "./corner-smoothing.mjs";
import {
  cleanPaths,
  gridTolerance,
  subpathWithoutMove,
} from "./path-cleanup.mjs";
import {
  canvasSize,
  geometryAttributes,
  iconNamePattern,
  isSecondTone,
  pascalCase,
  rootAttributes,
  secondTones,
  styles,
} from "./icon-styles.mjs";
import { metadataFiles, readJson, root } from "./lib/paths.mjs";

export { root, styles };

export const buildInputs = [
  metadataFiles.lucide,
  metadataFiles.aliases,
  metadataFiles.rankings,
];

export const lucideMetadata = await readJson(metadataFiles.lucide);
export const lucideVersion = lucideMetadata.lucideVersion;

export const iconCategories = Object.entries(lucideMetadata.categories).map(
  ([id, { title, description }]) => ({
    id,
    title,
    ...(description && { description }),
  }),
);

export function sourceDirectory(style) {
  return path.join(root, style.sourceDirectory);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export function validateIconName(name, file = `${name}.svg`) {
  assert(
    iconNamePattern.test(name),
    `${file}: icon filename must use lowercase kebab-case`,
  );
}

export async function iconNames(style = styles.outline) {
  return (
    await Array.fromAsync(new Bun.Glob("*.svg").scan(sourceDirectory(style)))
  )
    .sort()
    .map((file) => file.slice(0, -".svg".length));
}

export function validateIconMetadata(names, metadata = lucideMetadata) {
  const known = new Set(names);
  const missing = names.filter((name) => !metadata.icons[name]);
  const orphaned = Object.keys(metadata.icons).filter(
    (name) => !known.has(name),
  );
  assert(
    missing.length === 0,
    `metadata/lucide.json has no entry for: ${missing.join(", ")}`,
  );
  assert(
    orphaned.length === 0,
    `metadata/lucide.json lists icons with no SVG: ${orphaned.join(", ")}`,
  );
  for (const name of names) {
    const { tags, categories } = metadata.icons[name];
    assert(
      Array.isArray(tags) &&
        tags.every((tag) => typeof tag === "string" && tag.length > 0),
      `metadata/lucide.json: ${name} has invalid tags`,
    );
    assert(
      Array.isArray(categories) &&
        categories.length > 0 &&
        categories.every((id) => metadata.categories[id]),
      `metadata/lucide.json: ${name} needs at least one known category`,
    );
  }
}

export function lucideRankings() {
  return readJson(metadataFiles.rankings);
}

export async function validateLucidePins(names, { rankings, docs } = {}) {
  rankings ??= await lucideRankings();
  assert(
    rankings.lucideVersion === lucideVersion,
    `${metadataFiles.rankings} is for Lucide ${rankings.lucideVersion}, not the pinned ${lucideVersion}; run bun run icons:rankings`,
  );
  const canonical = new Set(rankings.icons.map(({ name }) => name));
  const unknown = names.filter((name) => !canonical.has(name));
  assert(
    unknown.length === 0,
    `Deprecated or non-canonical icon names for Lucide ${lucideVersion}: ${unknown.join(", ")}. Rename them to current canonical Lucide names`,
  );
  docs ??= await readJson("apps/docs/package.json");
  const docsLucide = docs.dependencies?.lucide ?? docs.devDependencies?.lucide;
  assert(
    docsLucide === lucideVersion,
    `apps/docs/package.json pins lucide ${docsLucide}, not the pinned ${lucideVersion}`,
  );
}

export async function lucideAliasesFor(names) {
  const drawn = new Set(names);
  return Object.fromEntries(
    Object.entries(await readJson(metadataFiles.aliases)).filter(
      ([alias, name]) => !drawn.has(alias) && drawn.has(name),
    ),
  );
}

export function validateStyleTwins(namesByStyle) {
  const [[firstStyle, expected], ...others] = Object.entries(namesByStyle);
  const expectedSet = new Set(expected);
  const list = (names) =>
    `${names.slice(0, 10).join(", ")}${names.length > 10 ? ", …" : ""}`;
  for (const [style, names] of others) {
    const set = new Set(names);
    const missing = expected.filter((name) => !set.has(name));
    const extra = names.filter((name) => !expectedSet.has(name));
    assert(
      missing.length === 0,
      `${style} is missing ${missing.length} icon(s) drawn in ${firstStyle}: ${list(missing)}`,
    );
    assert(
      extra.length === 0,
      `${style} has ${extra.length} icon(s) with no ${firstStyle} twin: ${list(extra)}`,
    );
  }
}

export function parseSvg(svg, file = "inline.svg") {
  let parsed;
  try {
    parsed = Bun.XML.parse(svg);
  } catch (error) {
    throw new Error(`${file}: invalid XML: ${error.message}`, { cause: error });
  }
  assert(
    parsed.svg && typeof parsed.svg === "object",
    `${file}: missing <svg> root`,
  );
  return parsed.svg;
}

export function asArray(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

const attributes = (node) =>
  Object.keys(node)
    .filter((key) => key.startsWith("@"))
    .map((key) => key.slice(1));
const children = (node) =>
  Object.entries(node).filter(([key]) => !key.startsWith("@"));

const maxClosedSubpathsPerPath = 8;

export function validateSvgContent(
  svg,
  file = "inline.svg",
  style = styles.outline,
) {
  const node = parseSvg(svg, file);
  const expectedRoot = rootAttributes(style);
  for (const [attr, value] of Object.entries(expectedRoot)) {
    assert(
      node[`@${attr}`] === String(value),
      `${file}: expected ${attr}="${value}"`,
    );
  }
  for (const attr of attributes(node)) {
    assert(
      Object.hasOwn(expectedRoot, attr),
      `${file}: unsupported root attribute ${attr}`,
    );
  }

  // A duotone icon's lines are checked against its outline twin instead.
  const toneAttributes = style.layered ? Object.keys(secondTones.fill) : [];
  const shapes = [];
  for (const [tag, value] of children(node)) {
    const allowed = Object.hasOwn(geometryAttributes, tag)
      ? geometryAttributes[tag]
      : undefined;
    assert(allowed, `${file}: unsupported <${tag}> element`);
    for (const item of asArray(value)) {
      assert(
        item && typeof item === "object",
        `${file}: invalid <${tag}> element`,
      );
      for (const [child] of children(item)) {
        assert(false, `${file}: unsupported <${child}> element`);
      }
      for (const attr of attributes(item)) {
        assert(
          allowed.includes(attr) || toneAttributes.includes(attr),
          `${file}: unsupported ${tag} attribute ${attr}`,
        );
      }
      const geometry = Object.fromEntries(
        attributes(item).map((attr) => [attr, item[`@${attr}`]]),
      );
      assert(
        Object.keys(geometry).length > 0,
        `${file}: <${tag}> has no geometry`,
      );
      if (tag === "path") {
        const closedSubpaths = (geometry.d?.match(/z/gi) ?? []).length;
        assert(
          !style.stroked ||
            geometry.fill !== undefined ||
            closedSubpaths <= maxClosedSubpathsPerPath,
          `${file}: path has ${closedSubpaths} closed subpaths and looks like expanded stroke geometry; use open centerline strokes`,
        );
        if (!style.layered) assertSmoothCorners(geometry.d, file);
      }
      assert(
        tag !== "rect" ||
          (geometry.rx === undefined && geometry.ry === undefined),
        `${file}: <rect> corners cannot carry corner smoothing; draw rounded rectangles as paths`,
      );
      shapes.push([tag, geometry]);
    }
  }

  assert(shapes.length > 0, `${file}: no drawable elements found`);
  if (style.layered) assertSecondTone(shapes, file);
  const isFill = ([, attrs]) => attrs.fill !== undefined;
  assertInkInsidePadding(
    shapes.filter((shape) => !isFill(shape)),
    file,
    style,
  );
  const fills = shapes.filter(isFill);
  if (fills.length > 0)
    assertInkInsidePadding(fills, file, {
      ...style,
      stroked: false,
      inkWidth: 0,
    });
  const paths = shapes
    .filter(([tag]) => tag === "path")
    .map(([, attrs]) => attrs.d);
  const unmoved = paths.filter((d) => d.search(subpathWithoutMove) >= 0).length;
  assert(
    unmoved === 0,
    `${file}: ${unmoved} path(s) start a subpath after "z" without a move; WebKit draws it from the wrong point, so add "m0 0" after the "z"`,
  );
  // Flutter, Compose, and Swift join every shape into one even-odd path.
  assert(
    style.stroked || (shapes.length === 1 && shapes[0][0] === "path"),
    `${file}: a solid icon must be a single <path>; unite overlapping shapes into one path`,
  );
  if (style.stroked && !style.layered) {
    assertCleanPaths(paths, file);
    assertStrokesMeet(
      shapes.map(([tag, attrs]) => elementPathData(tag, attrs)),
      file,
    );
  }
}

function assertSecondTone(shapes, file) {
  shapes.forEach(([tag, attrs], index) => {
    const paint = Object.entries(attrs).filter(([name]) =>
      Object.hasOwn(secondTones.fill, name),
    );
    if (paint.length === 0) return;
    assert(
      index === 0 &&
        tag === "path" &&
        Object.values(secondTones).some(
          (tone) =>
            Object.keys(tone).length === paint.length &&
            paint.every(([name, value]) => tone[name] === value),
        ),
      `${file}: only the first <path> may carry the second tone, as written by bun run icons:draft-duotone`,
    );
  });
}

const format = (value, digits = 3) => Number(value.toFixed(digits));

function assertSmoothCorners(pathData, file) {
  if (typeof pathData !== "string") return;
  let corners;
  try {
    corners = findUnsmoothedCorners(pathData);
  } catch (error) {
    throw new Error(`${file}: ${error.message}`, { cause: error });
  }
  assert(
    corners.length === 0,
    `${file}: ${corners.length} rounded corner(s) use a plain circular arc (first near ${format(corners[0]?.x ?? 0)}, ${format(corners[0]?.y ?? 0)}); run bun run icons:optimize to apply 60% corner smoothing`,
  );
}

function assertInkInsidePadding(shapes, file, style) {
  const { padding } = style;
  let box;
  try {
    box = inkBounds(shapes, style.inkWidth);
  } catch (error) {
    throw new Error(`${file}: ${error.message}`, { cause: error });
  }
  const epsilon = style.stroked ? 0.01 : 0.05;
  const inside =
    box.minX >= padding - epsilon &&
    box.minY >= padding - epsilon &&
    box.maxX <= canvasSize - padding + epsilon &&
    box.maxY <= canvasSize - padding + epsilon;
  const span = `x ${format(box.minX)} to ${format(box.maxX)}, y ${format(box.minY)} to ${format(box.maxY)}`;
  assert(
    inside,
    style.stroked
      ? `${file}: stroke reaches into the ${padding}px padding (ink spans ${span}); keep geometry at least ${padding + style.inkWidth / 2}px from every edge`
      : `${file}: shape reaches into the ${padding}px padding (ink spans ${span}); keep the shape at least ${padding}px from every edge`,
  );
}

function assertCleanPaths(paths, file) {
  if (paths.length === 0) return;
  const { debris, joins, merges, nodes, snaps } = cleanPaths(paths);
  const problems = [
    debris && `${debris} stray subpath(s)`,
    joins && `${joins} stroke(s) split where they meet`,
    merges && `${merges} straight line(s) split in pieces`,
    nodes && `${nodes} line(s) shorter than 0.05px inside a stroke`,
    snaps &&
      `${snaps} line(s) less than ${gridTolerance}px off the whole-pixel grid`,
  ].filter(Boolean);
  assert(
    problems.length === 0,
    `${file}: ${problems.join(", ")}; run bun run icons:optimize to clean the path data`,
  );
}

function assertStrokesMeet(paths, file) {
  const ends = shortStrokeEnds(paths.flatMap((d) => parsePath(d)));
  assert(
    ends.length === 0,
    `${file}: ${ends.length} stroke end(s) stop short of another stroke (first ${format(ends[0]?.distance ?? 0, 2)}px short near ${format(ends[0]?.point[0] ?? 0, 2)}, ${format(ends[0]?.point[1] ?? 0, 2)}); join them, or leave a gap of at least 1.5px`,
  );
}

function iconNodeFromSvg(svg, file) {
  const node = parseSvg(svg, file);
  const iconNode = [];
  for (const [tag, allowed] of Object.entries(geometryAttributes)) {
    for (const item of asArray(node[tag])) {
      const attrs = Object.fromEntries(
        [...allowed, ...Object.keys(secondTones.fill)]
          .filter((attr) => `@${attr}` in item)
          .map((attr) => [attr, item[`@${attr}`]]),
      );
      iconNode.push([tag, attrs]);
    }
  }
  return iconNode;
}

export async function readIcon(name, style = styles.outline) {
  const fileName = `${name}.svg`;
  validateIconName(name, fileName);
  const svg = await Bun.file(
    path.join(sourceDirectory(style), fileName),
  ).text();
  validateSvgContent(svg, `${style.sourceDirectory}/${fileName}`, style);
  return {
    name,
    componentName: pascalCase(name),
    fileName,
    svgPath: `${style.sourceDirectory}/${fileName}`,
    tags: lucideMetadata.icons[name]?.tags ?? [],
    categories: lucideMetadata.icons[name]?.categories ?? [],
    svg,
    iconNode: iconNodeFromSvg(svg, fileName),
  };
}

export async function readIcons(style = styles.outline) {
  const icons = [];
  for (const name of await iconNames(style))
    icons.push(await readIcon(name, style));
  validateIconMetadata(icons.map((icon) => icon.name));
  return icons;
}

// Subpaths as rounded points, so rewritten path data still compares equal.
function lineGeometry(iconNode) {
  return iconNode
    .filter(([, attrs]) => attrs.fill === undefined)
    .flatMap(([tag, attrs]) => parsePath(elementPathData(tag, attrs)))
    .map((subpath) =>
      sampleSubpath(subpath, 1).map((point) => point.map(Number)),
    );
}

function sameLine(a, b) {
  return (
    a.length === b.length &&
    a.every(
      ([x, y], index) => Math.hypot(x - b[index][0], y - b[index][1]) < 0.02,
    )
  );
}

export function duotoneProblems(outlineNode, duotoneNode) {
  const expected = lineGeometry(outlineNode);
  const drawn = lineGeometry(duotoneNode);
  const problems = [];
  const changed =
    expected.length !== drawn.length ||
    expected.some((line) => !drawn.some((other) => sameLine(line, other)));
  if (changed) problems.push("its lines differ from the outline icon");
  if (expected.length > 1 && !duotoneNode.some(isSecondTone))
    problems.push("it has no second tone");
  return problems;
}

export function validateDuotone(outlineIcons, duotoneIcons) {
  const duotone = new Map(duotoneIcons.map((icon) => [icon.name, icon]));
  const problems = outlineIcons.flatMap(({ name, iconNode }) =>
    duotoneProblems(iconNode, duotone.get(name).iconNode).map(
      (problem) => `${name}: ${problem}`,
    ),
  );
  assert(
    problems.length === 0,
    `icons-duotone is out of date; run bun run icons:draft-duotone\n${problems.slice(0, 10).join("\n")}`,
  );
}

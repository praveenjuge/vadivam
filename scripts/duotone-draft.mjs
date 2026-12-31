import path from "node:path";
import { fitClosedPath } from "./curve-fit.mjs";
import { elementPathData, parsePath, serializePath } from "./icon-geometry.mjs";
import {
  duotoneProblems,
  iconNames,
  readIcon,
  sourceDirectory,
} from "./icon-source.mjs";
import { duotoneSvg, styles } from "./icon-styles.mjs";
import { metadataFiles, readJson } from "./lib/paths.mjs";
import { compactPath, reverseSubpath } from "./path-cleanup.mjs";
import { contoursOf, createRaster } from "./raster.mjs";
import { contourDepths, polygonArea } from "./skia-path.mjs";

const fine = createRaster(16);
const coarse = createRaster(4);

const smallestTone = 0.4;
const sliver = 0.75;
const holeShare = 0.25;
const slashReach = 3.25;
const combinationLimit = 11;

const and = (a, b) => a.map((value, i) => value & b[i]);
const or = (a, b) => a.map((value, i) => value | b[i]);
const not = (mask) => mask.map((value) => 1 - value);
const count = (mask) => mask.reduce((sum, value) => sum + value, 0);

/** `mask` without its thin parts, such as the edge of a line that solids draw thicker. */
function withoutSlivers(mask) {
  const depth = fine.distances(not(mask));
  const core = depth.map((value) => (value > sliver ? 1 : 0));
  const kept = new Uint8Array(mask.length);
  if (!count(core)) return kept;
  const distance = fine.distances(core);
  for (const { cells } of fine.areas(mask))
    if (
      cells.filter((cell) => core[cell]).length * fine.cellArea >
      smallestTone
    )
      for (const cell of cells)
        if (distance[cell] <= sliver * 1.2) kept[cell] = 1;
  return kept;
}

/**
 * The parts of the outline that the solid fills. A shape that the lines close
 * is filled whole, or left empty where the solid cuts it out. A shape that they
 * leave open, such as one cut back around a badge, ends where the solid ends.
 */
function toneMask(contours, solid, { slash, gap = 0, counters }) {
  const ink = fine.stroke(contours, 1);
  // A slash cuts the outline on both sides, so its gaps count as ink.
  const barrier = slash
    ? or(ink, fine.stroke(contoursOf(slash), slashReach))
    : gap
      ? fine.stroke(contours, gap / 2)
      : ink;
  const filled = fine.fill(contoursOf(solid));
  const tone = new Uint8Array(ink.length);
  for (const { cells, open } of fine.areas(not(barrier))) {
    if (open) {
      if (slash || counters) continue;
      const covered = new Uint8Array(ink.length);
      for (const cell of cells) covered[cell] = filled[cell];
      withoutSlivers(covered).forEach((value, cell) => {
        if (value) tone[cell] = 1;
      });
    } else {
      const share = cells.filter((cell) => filled[cell]).length / cells.length;
      if (
        (share < holeShare && !counters) ||
        cells.length * fine.cellArea < smallestTone
      )
        continue;
      for (const cell of cells) tone[cell] = 1;
    }
  }
  if (!count(tone)) return null;
  // Reach under the ink to the centerlines.
  const distance = fine.distances(tone);
  const edge = Math.max(0, gap / 2 - 1);
  return tone.map((value, i) =>
    value || distance[i] <= (ink[i] ? edge + 1 : edge) ? 1 : 0,
  );
}

/** The outline subpaths whose even-odd fill looks the same as `target`. */
function matchingSubpaths(contours, target, visible) {
  const masks = contours.map((contour) => coarse.fill([contour]));
  const candidates = masks
    .map((_, index) => index)
    .filter((index) => visible.some((i) => masks[index][i]))
    .slice(0, combinationLimit);
  let best = { missing: Infinity, indexes: [] };
  for (let bits = 1; bits < 1 << candidates.length; bits += 1) {
    const indexes = candidates.filter((_, i) => (bits >> i) & 1);
    let missing = 0;
    for (const i of visible) {
      const inside = indexes.reduce((odd, index) => odd ^ masks[index][i], 0);
      if (inside !== target[i]) missing += 1;
      if (missing >= best.missing) break;
    }
    if (missing < best.missing) best = { missing, indexes };
  }
  return best.missing * coarse.cellArea <= smallestTone / 2
    ? best.indexes
    : null;
}

const closed = (d) => (/z$/i.test(d) ? d : `${d}Z`);

/** Winds holes against their shape, so both fill rules draw the same. */
function windHoles(shapes) {
  const contours = shapes.map((d) => contoursOf(d)[0]);
  const depths = contourDepths(contours);
  const wound = shapes.map((d, i) => {
    const clockwise = polygonArea(contours[i]) > 0;
    if (clockwise === (depths[i] % 2 === 0)) return d;
    return serializePath(parsePath(d).map(reverseSubpath));
  });
  const drawn = wound.flatMap((d) => contoursOf(d));
  const evenOdd = coarse.fill(drawn);
  const nonzero = coarse.fill(drawn, { rule: "nonzero" });
  const differs = evenOdd.filter((value, i) => value !== nonzero[i]).length;
  return differs * coarse.cellArea < smallestTone / 2 ? wound.join("") : null;
}

function toneFill(subpaths, solid, options) {
  const contours = subpaths.flatMap((d) => contoursOf(d));
  const mask = toneMask(contours, solid, options);
  if (!mask) return null;
  const polygons = fine.outlines(mask);
  const hidden = coarse.stroke(contours, 1.25);
  const visible = [...hidden.keys()].filter((i) => !hidden[i]);
  const reused = matchingSubpaths(
    contours,
    coarse.fill(polygons),
    visible,
  )?.map((i) => closed(subpaths[i]));
  const fill =
    (reused && windHoles(reused)) ??
    windHoles(
      polygons.map((polygon) => fitClosedPath(polygon)).filter(Boolean),
    );
  if (!fill) throw new Error("The second tone overlaps itself");
  return compactPath(fill);
}

function findSlash(subpaths) {
  return subpaths.find((d) => {
    const { segments } = parsePath(d)[0];
    if (segments.length !== 1 || segments[0].type !== "L") return false;
    const { from, to } = segments[0];
    const [dx, dy] = [Math.abs(from[0] - to[0]), Math.abs(from[1] - to[1])];
    return dx > 18 && Math.abs(dx - dy) < 1;
  });
}

function crossesLines(slash, subpaths) {
  const near = coarse.stroke(contoursOf(slash), 0.5);
  const others = subpaths.filter((d) => d !== slash);
  const lines = coarse.stroke(
    others.flatMap((d) => contoursOf(d)),
    0.5,
  );
  return near.some((value, i) => value && lines[i]);
}

export function draftDuotone(
  outlineShapes,
  solidPathData,
  { softLines, off, gap, counters } = {},
) {
  const outline = outlineShapes.map(([tag, attrs]) =>
    elementPathData(tag, attrs),
  );
  const subpaths = outline.flatMap((d) =>
    parsePath(d).map((subpath) => serializePath([subpath])),
  );
  const found = off ? findSlash(subpaths) : undefined;
  const slash = found && !crossesLines(found, subpaths) ? found : undefined;
  const fill = softLines
    ? null
    : toneFill(subpaths, solidPathData, { slash, gap, counters });
  if (fill) return duotoneSvg({ fill, lines: outlineShapes });
  if (slash && !softLines)
    softLines = subpaths.flatMap((d, i) => (d === slash ? [] : [i]));
  if (!softLines) return duotoneSvg({ lines: outlineShapes });
  const soft = subpaths.filter((_, i) => softLines.includes(i));
  const lines = subpaths.filter((_, i) => !softLines.includes(i));
  return duotoneSvg({
    softLines: compactPath(soft.join("")),
    lines: [["path", { d: compactPath(lines.join("")) }]],
  });
}

async function main(args) {
  const requested = args.filter((arg) => !arg.startsWith("--"));
  const force = args.includes("--force");
  const { counters, gaps, lines, manual, solids } = await readJson(
    metadataFiles.duotoneHints,
  );
  const saved = new Set(await iconNames(styles.duotone));
  let written = 0;
  for (const name of requested.length ? requested : await iconNames()) {
    const outline = await readIcon(name, styles.outline);
    if (saved.has(name) && !requested.includes(name)) {
      const current = await readIcon(name, styles.duotone);
      const stale = duotoneProblems(outline.iconNode, current.iconNode).length;
      if (!stale && (!force || manual.includes(name))) continue;
    }
    const solid = await readIcon(solids[name] ?? name, styles.solid);
    await Bun.write(
      path.join(sourceDirectory(styles.duotone), `${name}.svg`),
      draftDuotone(outline.iconNode, solid.iconNode[0][1].d, {
        softLines: lines[name],
        gap: gaps[name],
        counters: counters.includes(name),
        off: name.endsWith("-off"),
      }),
    );
    written += 1;
  }
  console.log(`Drafted ${written} duotone icon${written === 1 ? "" : "s"}.`);
}

if (import.meta.main) await main(process.argv.slice(2));

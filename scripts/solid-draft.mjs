import path from "node:path";
import {
  CLOSE,
  CONIC,
  CUBIC,
  LINE,
  MOVE,
  QUAD,
  area,
  contourDepths,
  flatten,
  insidePolygon,
  loadPathKit,
  polygonArea,
  scale,
  toPathData,
} from "./skia-path.mjs";
import { iconNames } from "./icon-source.mjs";
import { iconSvg, styles, svgPathData } from "./icon-styles.mjs";
import { metadataFiles, root } from "./lib/paths.mjs";

const solidLineWidth = 2.5;
const cutWidth = 2;
const gap = 2;

function polylineLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i += 1)
    length += Math.hypot(
      points[i][0] - points[i - 1][0],
      points[i][1] - points[i - 1][1],
    );
  return length;
}

function fills(path, [x, y]) {
  const point = [x * scale, y * scale];
  const contours = flatten(path.toCmds()).filter(
    (contour) => contour.length > 2,
  );
  return (
    contours.filter((contour) => insidePolygon(point, contour)).length % 2 === 1
  );
}

function pieces(PK, path) {
  const contours = flatten(path.toCmds()).filter(
    (contour) => contour.length > 2,
  );
  const depths = contourDepths(contours);
  return contours
    .filter((_, index) => depths[index] % 2 === 0)
    .map((contour) => {
      const outline = new PK.SkPath();
      outline.moveTo(...contour[0]);
      for (const [x, y] of contour.slice(1)) outline.lineTo(x, y);
      outline.close();
      return PK.MakeFromOp(path, outline, PK.PathOp.INTERSECT);
    })
    .filter(Boolean);
}

function makeOps(PK) {
  const empty = () => new PK.SkPath();
  const op = (a, b, kind) =>
    PK.MakeFromOp(a ?? empty(), b ?? empty(), kind) ?? empty();
  return {
    empty,
    union: (a, b) => op(a, b, PK.PathOp.UNION),
    difference: (a, b) => op(a, b, PK.PathOp.DIFFERENCE),
    intersect: (a, b) => op(a, b, PK.PathOp.INTERSECT),
    // Skia sometimes winds a closed contour's inner edge like its outer one.
    stroke: (path, width) => {
      const contours = [];
      for (const cmd of path.toCmds()) {
        if (cmd[0] === MOVE || !contours.length) contours.push([]);
        contours.at(-1).push(cmd);
      }
      const strokeOf = (cmds) => {
        const stroked = PK.FromCmds(cmds).stroke({
          width: width * scale,
          join: PK.StrokeJoin.ROUND,
          cap: PK.StrokeCap.ROUND,
        });
        if (!stroked) return null;
        stroked.setFillType(PK.FillType.WINDING);
        return stroked.simplify();
      };
      let result = empty();
      for (const cmds of contours) {
        let stroked = strokeOf(cmds);
        if (cmds.at(-1)[0] === CLOSE) {
          const open = strokeOf([
            ...cmds.slice(0, -1),
            [LINE, cmds[0][1], cmds[0][2]],
          ]);
          if (open && (!stroked || area(open) < area(stroked))) stroked = open;
        }
        if (stroked) result = op(result, stroked, PK.PathOp.UNION);
      }
      return result.simplify() ?? empty();
    },
    fill: (path) => {
      const filled = path.copy();
      filled.close?.();
      filled.setFillType(PK.FillType.WINDING);
      return filled.simplify() ?? empty();
    },
  };
}

function subpaths(PK, pathData) {
  const result = [];
  for (const d of pathData) {
    const cmds = PK.FromSVGString(d).toCmds();
    let current = null;
    for (const cmd of cmds) {
      if (cmd[0] === MOVE) {
        current = [cmd];
        result.push(current);
      } else current?.push(cmd);
    }
  }
  return result
    .filter((cmds) => cmds.length > 1)
    .map((cmds, index) => {
      const path = PK.FromCmds(cmds).transform(
        scale,
        0,
        0,
        0,
        scale,
        0,
        0,
        0,
        1,
      );
      const [line] = flatten(cmds);
      const first = line[0];
      const end = line[line.length - 1];
      const explicit = cmds.some((cmd) => cmd[0] === CLOSE);
      const closed =
        explicit || Math.hypot(first[0] - end[0], first[1] - end[1]) < 0.05;
      return { index, cmds, path, line, closed, length: polylineLength(line) };
    });
}

function isStraight(sub) {
  return sub.cmds.length === 2 && sub.cmds[1][0] === LINE;
}

function hasCurve(sub) {
  return sub.cmds.some(
    (cmd) => cmd[0] === QUAD || cmd[0] === CONIC || cmd[0] === CUBIC,
  );
}

function isDome(sub, subs) {
  if (
    sub.closed ||
    !hasCurve(sub) ||
    sharpestTurn(sub) > 30 ||
    endsOnClosedShape(sub, subs)
  )
    return false;
  const first = sub.line[0];
  const end = sub.line[sub.line.length - 1];
  const dx = end[0] - first[0];
  const dy = end[1] - first[1];
  const chord = Math.hypot(dx, dy);
  if (chord < 6 || Math.abs(dy) > 0.5) return false;
  if (sub.line.some(([, y]) => y > first[1] + 0.5)) return false;
  let min = Infinity;
  let max = -Infinity;
  for (const [x, y] of sub.line) {
    const side = ((x - first[0]) * dy - (y - first[1]) * dx) / chord;
    min = Math.min(min, side);
    max = Math.max(max, side);
  }
  const height = Math.max(Math.abs(min), Math.abs(max));
  const oneSided = Math.min(Math.abs(min), Math.abs(max)) < 0.5;
  return oneSided && height / chord >= 0.35;
}

function sharpestTurn(sub) {
  let sharpest = 0;
  let previous;
  for (let i = 1; i < sub.line.length; i += 1) {
    const [x1, y1] = sub.line[i - 1];
    const [x2, y2] = sub.line[i];
    if (Math.hypot(x2 - x1, y2 - y1) < 1e-6) continue;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    if (previous !== undefined) {
      let delta = Math.abs(angle - previous);
      if (delta > Math.PI) delta = 2 * Math.PI - delta;
      sharpest = Math.max(sharpest, (delta * 180) / Math.PI);
    }
    previous = angle;
  }
  return sharpest;
}

function distanceToLine(point, line) {
  let best = Infinity;
  for (let i = 1; i < line.length; i += 1) {
    const [x1, y1] = line[i - 1];
    const [x2, y2] = line[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared
      ? Math.max(
          0,
          Math.min(
            1,
            ((point[0] - x1) * dx + (point[1] - y1) * dy) / lengthSquared,
          ),
        )
      : 0;
    best = Math.min(
      best,
      Math.hypot(point[0] - x1 - t * dx, point[1] - y1 - t * dy),
    );
  }
  return best;
}

function continuesSide(sub, shape) {
  const edge = [...shape.line, shape.line[0]];
  return sub.line.some((point, index) => {
    const next = sub.line[index + 1] ?? sub.line[index - 1];
    const direction = minus(next, point);
    return edge.slice(1).some((end, i) => {
      if (distanceToLine(point, [edge[i], end]) >= 0.75) return false;
      const tangent = minus(end, edge[i]);
      const cos =
        (tangent[0] * direction[0] + tangent[1] * direction[1]) /
        (Math.hypot(...tangent) * Math.hypot(...direction) || 1);
      return Math.abs(cos) > 0.95;
    });
  });
}

function minus([x1, y1], [x2, y2]) {
  return [x1 - x2, y1 - y2];
}

function closeAtCorner(sub) {
  const { line, path } = sub;
  const start = line[0];
  const end = line[line.length - 1];
  const unit = ([x, y]) => [
    x / (Math.hypot(x, y) || 1),
    y / (Math.hypot(x, y) || 1),
  ];
  const out1 = unit(minus(start, line[1]));
  const out2 = unit(minus(end, line[line.length - 2]));
  const det = out1[0] * -out2[1] + out2[0] * out1[1];
  if (Math.abs(det) < 1e-6) return path;
  const [dx, dy] = minus(end, start);
  const t1 = (dx * -out2[1] + out2[0] * dy) / det;
  const t2 = (out1[0] * dy - out1[1] * dx) / det;
  if (t1 <= 0 || t2 <= 0) return path;
  const closed = path.copy();
  closed.lineTo(
    (start[0] + t1 * out1[0]) * scale,
    (start[1] + t1 * out1[1]) * scale,
  );
  closed.close();
  return closed;
}

function badgeBox(sub, size) {
  const xs = sub.line.map(([x]) => x);
  const ys = sub.line.map(([, y]) => y);
  return (
    Math.max(...xs) - Math.min(...xs) <= size &&
    Math.max(...ys) - Math.min(...ys) <= size
  );
}

function samples(line) {
  const points = [line[0]];
  for (let i = 1; i < line.length; i += 1) {
    const [x1, y1] = line[i - 1];
    const [x2, y2] = line[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 0.5));
    for (let step = 1; step <= steps; step += 1)
      points.push([
        x1 + ((x2 - x1) * step) / steps,
        y1 + ((y2 - y1) * step) / steps,
      ]);
  }
  return points;
}

function isBehind(sub, subs) {
  if (sub.closed) return false;
  const ends = [sub.line[0], sub.line[sub.line.length - 1]];
  return subs.some(
    (other) =>
      other !== sub &&
      ends.every((end) => distanceToLine(end, other.line) < 0.75),
  );
}

function endsOnClosedShape(sub, subs) {
  const ends = [sub.line[0], sub.line[sub.line.length - 1]];
  return ends.every((end) =>
    subs.some(
      (other) =>
        other !== sub && other.closed && distanceToLine(end, other.line) < 1,
    ),
  );
}

function capsShape(sub, subs) {
  if (sub.closed) return false;
  const start = sub.line[0];
  const end = sub.line[sub.line.length - 1];
  const chord = Math.hypot(end[0] - start[0], end[1] - start[1]);
  if (chord < 4) return false;
  const direction = [(end[0] - start[0]) / chord, (end[1] - start[1]) / chord];
  return subs.some((other) => {
    if (other === sub || !other.closed) return false;
    if (
      distanceToLine(start, other.line) >= 1 ||
      distanceToLine(end, other.line) >= 1
    )
      return false;
    const spans = other.line.map(
      ([x, y]) => x * direction[0] + y * direction[1],
    );
    if (chord < 0.85 * (Math.max(...spans) - Math.min(...spans))) return false;
    const points = samples(sub.line);
    return (
      points.filter((point) => insidePolygon(point, other.line)).length <
      0.3 * points.length
    );
  });
}

function hasFreeEnds(sub, subs) {
  const ends = [sub.line[0], sub.line[sub.line.length - 1]];
  return subs.every(
    (other) =>
      other === sub ||
      ends.every((end) => distanceToLine(end, other.line) >= 1),
  );
}

function turning(sub) {
  let total = 0;
  let previous;
  for (let i = 1; i < sub.line.length; i += 1) {
    const [x1, y1] = sub.line[i - 1];
    const [x2, y2] = sub.line[i];
    if (Math.hypot(x2 - x1, y2 - y1) < 1e-6) continue;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    if (previous !== undefined) {
      let delta = angle - previous;
      while (delta > Math.PI) delta -= 2 * Math.PI;
      while (delta < -Math.PI) delta += 2 * Math.PI;
      total += delta;
    }
    previous = angle;
  }
  return Math.abs((total * 180) / Math.PI);
}

function fillHoles(PK, path, { largest = false } = {}) {
  if (largest) {
    const holes = [];
    for (const cmd of path.toCmds()) {
      if (cmd[0] === MOVE) holes.push([cmd]);
      else holes.at(-1)?.push(cmd);
    }
    const polygons = holes.map((cmds) => flatten(cmds)[0] ?? []);
    const depths = contourDepths(polygons);
    const inner = holes
      .map((cmds, index) => ({
        cmds,
        depth: depths[index],
        size: Math.abs(polygonArea(polygons[index])),
      }))
      .filter(({ depth }) => depth === 1)
      .sort((a, b) => b.size - a.size)[0];
    if (!inner) return path;
    const hole = PK.FromCmds(inner.cmds);
    hole.setFillType(PK.FillType.WINDING);
    return (
      PK.MakeFromOp(path, hole.simplify() ?? hole, PK.PathOp.UNION) ?? path
    );
  }
  const contours = [];
  for (const cmd of path.toCmds()) {
    if (cmd[0] === MOVE) contours.push([cmd]);
    else contours.at(-1)?.push(cmd);
  }
  const polygons = contours.map((cmds) => flatten(cmds)[0] ?? []);
  const depths = contourDepths(polygons);
  const kept = contours
    .filter((_, index) => depths[index] === 0 && polygons[index].length > 2)
    .flat();
  const filled = PK.FromCmds(kept);
  filled.setFillType(PK.FillType.WINDING);
  return filled.simplify() ?? filled;
}

function findSlash(subs) {
  return subs
    .filter((sub) => isStraight(sub))
    .filter((sub) => {
      const [[x1, y1], [x2, y2]] = sub.line;
      const dx = Math.abs(x2 - x1);
      const dy = Math.abs(y2 - y1);
      return dx > 8 && dy > 8 && Math.abs(dx - dy) < 1;
    })
    .sort((a, b) => b.length - a.length)[0];
}

export function draftSolid(PK, pathData, { base, hints = {} } = {}) {
  const ops = makeOps(PK);
  const dropped = new Set(hints.drop ?? []);
  const subs = subpaths(PK, pathData).filter((sub) => !dropped.has(sub.index));
  const slashOnly = Boolean(base);
  if (slashOnly) {
    const slash = findSlash(subs);
    if (slash) {
      const cleared = ops.difference(
        base,
        ops.stroke(slash.path, solidLineWidth + 2 * gap),
      );
      return ops.union(cleared, ops.stroke(slash.path, solidLineWidth));
    }
  }

  const fillIndexes = new Set(hints.fill ?? []);
  const lineIndexes = new Set(hints.line ?? []);
  for (const sub of subs) {
    sub.ink = ops.stroke(sub.path, 2);
    if (hints.mode === "line" || lineIndexes.has(sub.index)) continue;
    const loops =
      !sub.closed &&
      !fillIndexes.has(sub.index) &&
      area(fillHoles(PK, sub.ink)) - area(sub.ink) > 2;
    const gappedCircle =
      !loops &&
      subs.length > 1 &&
      !hints.largestHole &&
      turning(sub) >= 240 &&
      hasFreeEnds(sub, subs);
    if (gappedCircle && !sub.closed)
      sub.gap = [sub.line[0], sub.line[sub.line.length - 1]];
    if (
      sub.closed ||
      (!loops && (isDome(sub, subs) || capsShape(sub, subs))) ||
      fillIndexes.has(sub.index) ||
      gappedCircle
    ) {
      sub.fillable = true;
      sub.region = ops.fill(
        hints.closeCorner?.includes(sub.index) ? closeAtCorner(sub) : sub.path,
      );
      sub.silhouette = ops.union(sub.region, sub.ink);
      if (!sub.closed) sub.gap ??= [sub.line[0], sub.line[sub.line.length - 1]];
    } else {
      const enclosed = fillHoles(PK, sub.ink, { largest: hints.largestHole });
      if (area(enclosed) - area(sub.ink) > 2) {
        sub.fillable = true;
        sub.region = enclosed;
        sub.silhouette = enclosed;
        const core = ops.difference(enclosed, ops.stroke(enclosed, 3.2));
        const runs = [];
        let run = [];
        for (const point of samples(sub.line)) {
          if (fills(core, point)) run.push(point);
          else if (run.length) (runs.push(run), (run = []));
        }
        if (run.length) runs.push(run);
        let inner = ops.empty();
        for (const points of runs.filter(
          (points) => polylineLength(points) >= 1.5,
        )) {
          const reach = (end, next) => {
            const [dx, dy] = minus(end, next);
            const length = Math.hypot(dx, dy) || 1;
            const tip = [
              end[0] + (2.5 * dx) / length,
              end[1] + (2.5 * dy) / length,
            ];
            return fills(core, tip) ? [] : [tip];
          };
          const line = [
            ...reach(points[0], points[1]),
            ...points,
            ...reach(points.at(-1), points.at(-2)),
          ];
          const path = new PK.SkPath();
          path.moveTo(line[0][0] * scale, line[0][1] * scale);
          for (const [x, y] of line.slice(1)) path.lineTo(x * scale, y * scale);
          inner = ops.union(
            inner,
            ops.intersect(ops.stroke(path, cutWidth), enclosed),
          );
        }
        if (area(inner) > 1) sub.cut = inner;
      }
    }
    if (sub.fillable) sub.area = area(sub.silhouette);
  }
  let fillables = subs.filter((sub) => sub.fillable);
  for (const sub of fillables) {
    sub.depth = fillables.filter(
      (other) =>
        other !== sub &&
        other.area > sub.area &&
        area(ops.difference(sub.silhouette, other.region)) < 0.05 * sub.area,
    ).length;
  }
  if (hints.mode === "letters") {
    for (const sub of fillables)
      if (sub.depth > 0 && !fillIndexes.has(sub.index)) sub.fillable = false;
    fillables = fillables.filter((sub) => sub.fillable);
  }

  const touches = (sub, members) =>
    samples(sub.line).some((point) =>
      members.some((member) => distanceToLine(point, member.line) < 0.75),
    );
  const groups = [];
  const grouped = new Set();
  if (hints.front) {
    const members = subs.filter((sub) => hints.front.includes(sub.index));
    for (const member of members) grouped.add(member);
    groups.push({ front: true, members });
  }
  if (hints.mode !== "line" && hints.mode !== "letters") {
    for (const seed of fillables) {
      if (grouped.has(seed)) continue;
      const container =
        seed.depth % 2 === 1
          ? fillables.find(
              (other) =>
                other.depth === seed.depth - 1 &&
                other.area > seed.area &&
                area(ops.difference(seed.silhouette, other.region)) <
                  0.05 * seed.area,
            )
          : null;
      const body =
        seed.depth === 0 && badgeBox(seed, 11)
          ? fillables.find(
              (other) =>
                other !== seed &&
                other.gap &&
                other.area > seed.area &&
                samples(seed.line).some(
                  (point) => distanceToLine(point, other.gap) < 3,
                ) &&
                area(ops.difference(seed.silhouette, other.silhouette)) >=
                  0.1 * seed.area,
            )
          : null;
      if (!container && !body) continue;
      const members = [seed];
      const fits = (sub) =>
        container
          ? area(ops.intersect(sub.ink, container.region)) >=
            0.8 * area(sub.ink)
          : samples(sub.line).every(
              (point) => distanceToLine(point, body.line) >= 1.75,
            );
      for (let grown = true; grown;) {
        grown = false;
        for (const sub of subs) {
          if (
            sub.fillable ||
            grouped.has(sub) ||
            members.includes(sub) ||
            !fits(sub) ||
            !touches(sub, members)
          )
            continue;
          members.push(sub);
          grown = true;
        }
      }
      let front = Boolean(body);
      if (container) {
        front =
          Boolean(container.gap) &&
          members.some((member) =>
            samples(member.line).some(
              (point) => distanceToLine(point, container.gap) < 1.5,
            ),
          );
        if (!badgeBox({ line: members.flatMap((member) => member.line) }, 11))
          continue;
        if (members.length === 1 && !front) continue;
        if (
          members.some(
            (member) => member !== seed && continuesSide(member, seed),
          )
        )
          continue;
      }
      for (const member of members) grouped.add(member);
      groups.push({ front, members });
    }
  }
  fillables = fillables.filter((sub) => !grouped.has(sub));

  let outlineInk = ops.empty();
  const apart = (sub) =>
    area(ops.intersect(ops.stroke(sub.path, 3), outlineInk)) < 0.01;

  let solid = ops.empty();
  for (const sub of fillables)
    sub.behind =
      isBehind(sub, subs) || Boolean(hints.behind?.includes(sub.index));
  const ordered = [...fillables].sort(
    (a, b) =>
      a.depth - b.depth ||
      Number(b.behind) - Number(a.behind) ||
      a.index - b.index,
  );
  for (const sub of ordered) {
    if (sub.depth % 2 === 0) {
      solid = ops.difference(solid, ops.stroke(sub.silhouette, 2 * gap));
      solid = ops.union(
        solid,
        sub.cut ? ops.difference(sub.silhouette, sub.cut) : sub.silhouette,
      );
    } else {
      solid = ops.difference(solid, sub.silhouette);
    }
    outlineInk = ops.union(outlineInk, sub.ink);
  }

  const closesGap = (sub, chord) =>
    isStraight(sub) &&
    sub.line.every((point) => distanceToLine(point, chord) < 1.5);
  const badgeSized = (sub) => sub.length >= 2 && badgeBox(sub, 9);
  const badges = subs.filter(
    (sub) =>
      !sub.fillable &&
      !grouped.has(sub) &&
      badgeSized(sub) &&
      fillables.some(
        (body) =>
          body.gap &&
          !closesGap(sub, body.gap) &&
          samples(sub.line).some(
            (point) => distanceToLine(point, body.gap) < 3,
          ) &&
          samples(sub.line).every(
            (point) => distanceToLine(point, body.line) >= 1.75,
          ) &&
          area(ops.difference(sub.ink, body.silhouette)) >=
            (isStraight(sub) ? 0.5 : 0.25) * area(sub.ink),
      ),
  );
  for (let grown = true; grown;) {
    grown = false;
    for (const sub of subs) {
      if (sub.fillable || grouped.has(sub) || badges.includes(sub)) continue;
      if (
        badges.some((badge) =>
          samples(sub.line).some(
            (point) => distanceToLine(point, badge.line) < 0.75,
          ),
        )
      ) {
        badges.push(sub);
        grown = true;
      }
    }
  }
  const filled = solid;
  const core = ops.difference(filled, ops.stroke(filled, 2.5));
  const alongEdge = (sub) =>
    samples(sub.line).every((point) => !fills(core, point));
  const clear = ops.union(filled, ops.stroke(filled, 2 * gap));
  const gaps = fillables.filter((sub) => sub.gap).map((sub) => sub.gap);
  const foldWindow = (sub) => {
    const ends = [sub.line[0], sub.line[sub.line.length - 1]];
    const body = fillables.find(
      (other) =>
        other.closed &&
        other.depth === 0 &&
        ends.every((end) => distanceToLine(end, other.line) < 0.75),
    );
    if (!body) return null;
    const corner = pieces(
      PK,
      ops.difference(body.region, ops.stroke(sub.path, cutWidth)),
    ).find((piece) => area(piece) < 0.1 * body.area);
    if (!corner) return null;
    const reach = ops.intersect(
      ops.union(corner, ops.stroke(corner, cutWidth)),
      body.region,
    );
    const window = ops.difference(reach, ops.stroke(body.path, solidLineWidth));
    return area(window) >= 3 ? window : null;
  };
  const cutOf = (sub) => {
    let cut = ops.stroke(sub.path, cutWidth);
    if (sub.closed) return cut;
    const ends = [
      [sub.line[0], sub.line[1]],
      [sub.line[sub.line.length - 1], sub.line[sub.line.length - 2]],
    ];
    for (const [end, previous] of ends) {
      if (!previous) continue;
      const [dx, dy] = minus(end, previous);
      const length = Math.hypot(dx, dy) || 1;
      const tip = [end[0] + (2.5 * dx) / length, end[1] + (2.5 * dy) / length];
      for (const shape of fillables) {
        if (distanceToLine(end, shape.line) >= 0.75) continue;
        shape.core ??= ops.difference(
          shape.silhouette,
          ops.stroke(shape.silhouette, 3.2),
        );
        if (fills(shape.core, tip)) continue;
        const reach = new PK.SkPath();
        reach.moveTo(end[0] * scale, end[1] * scale);
        reach.lineTo(tip[0] * scale, tip[1] * scale);
        cut = ops.union(
          cut,
          ops.intersect(ops.stroke(reach, cutWidth), shape.silhouette),
        );
      }
    }
    return cut;
  };
  let foldCut;
  for (const sub of subs.filter(
    (sub) => !sub.fillable && !grouped.has(sub) && !badges.includes(sub),
  )) {
    const inkArea = area(sub.ink);
    const inside = inkArea ? area(ops.intersect(sub.ink, filled)) / inkArea : 0;
    const inGap = gaps.some((chord) =>
      samples(sub.line).some((point) => distanceToLine(point, chord) < 1.5),
    );
    const outsideClear = inGap
      ? ops.difference(ops.stroke(sub.path, solidLineWidth), clear)
      : null;
    if (inside > 0 && alongEdge(sub)) {
      solid = ops.union(solid, ops.stroke(sub.path, solidLineWidth));
    } else if (inside > 0.8 && (foldCut = foldWindow(sub))) {
      solid = ops.difference(solid, foldCut);
    } else if (inGap && inside > 0 && area(outsideClear) >= 1) {
      solid = ops.union(ops.difference(solid, cutOf(sub)), outsideClear);
    } else if (inside > 0.8) {
      solid = ops.difference(solid, cutOf(sub));
    } else if (inside >= 0.5 && inside * inkArea >= 8) {
      const outside = pieces(
        PK,
        ops.difference(ops.stroke(sub.path, solidLineWidth), filled),
      )
        .filter((piece) => area(ops.difference(piece, clear)) > 0.05)
        .reduce((all, piece) => ops.union(all, piece), ops.empty());
      solid = ops.union(ops.difference(solid, cutOf(sub)), outside);
    } else {
      let line = ops.stroke(sub.path, solidLineWidth);
      if (inside === 0 && apart(sub))
        line = ops.difference(
          line,
          ops.union(filled, ops.stroke(filled, 2 * gap)),
        );
      solid = ops.union(solid, line);
    }
    outlineInk = ops.union(outlineInk, sub.ink);
  }
  for (const group of groups) {
    const line = group.members.flatMap((sub, index) =>
      sub.fillable ? [] : [index],
    );
    const drafted = draftSolid(
      PK,
      group.members.map((sub) => PK.FromCmds(sub.cmds).toSVGString()),
      { hints: { line, largestHole: hints.largestHole } },
    );
    solid = group.front
      ? ops.union(ops.difference(solid, ops.stroke(drafted, 2 * gap)), drafted)
      : ops.difference(solid, drafted);
  }
  if (badges.length) {
    const badge = badges.reduce(
      (ink, sub) => ops.union(ink, ops.stroke(sub.path, solidLineWidth)),
      ops.empty(),
    );
    solid = ops.union(ops.difference(solid, ops.stroke(badge, 2 * gap)), badge);
  }
  for (const speck of pieces(PK, solid).filter((piece) => area(piece) < 0.4))
    solid = ops.difference(solid, speck);
  return solid.simplify() ?? solid;
}

function elementPathData(svg) {
  const shapes = [];
  for (const [, tag, attrs] of svg.matchAll(
    /<(path|circle|ellipse|rect|polygon|polyline)\b([^>]*)>/g,
  )) {
    const attr = (name) => attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
    const number = (name) => Number(attr(name) ?? 0);
    if (tag === "path") shapes.push(attr("d") ?? "");
    else if (tag === "circle" || tag === "ellipse") {
      const [cx, cy] = [number("cx"), number("cy")];
      const [rx, ry] =
        tag === "circle"
          ? [number("r"), number("r")]
          : [number("rx"), number("ry")];
      shapes.push(
        `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`,
      );
    } else if (tag === "rect") {
      shapes.push(
        `M${number("x")} ${number("y")}h${number("width")}v${number("height")}h${-number("width")}z`,
      );
    } else shapes.push(`M${(attr("points") ?? "").trim()}z`);
  }
  return shapes;
}

export function solidPath(PK, svg) {
  let filled = null;
  for (const d of elementPathData(svg)) {
    const path = PK.FromSVGString(d).transform(
      scale,
      0,
      0,
      0,
      scale,
      0,
      0,
      0,
      1,
    );
    path.setFillType(PK.FillType.EVENODD);
    const shape = path.simplify() ?? path;
    filled = filled
      ? (PK.MakeFromOp(filled, shape, PK.PathOp.UNION) ?? filled)
      : shape;
  }
  return filled ?? new PK.SkPath();
}

export function spliceCorner(PK, solid, from, polygon) {
  const ops = makeOps(PK);
  const region = PK.FromSVGString(polygon).transform(
    scale,
    0,
    0,
    0,
    scale,
    0,
    0,
    0,
    1,
  );
  return ops.difference(solid, ops.difference(region, from));
}

export function solidSvg(pathData) {
  return iconSvg(styles.solid, `<path d="${pathData}"/>`);
}

async function main(args) {
  const force = args.includes("--force");
  const requested = args.filter((arg) => !arg.startsWith("--"));
  const iconsDir = path.join(root, styles.outline.sourceDirectory);
  const solidDir = path.join(root, styles.solid.sourceDirectory);
  const hintsPath = path.join(root, metadataFiles.solidHints);
  const hints = await Bun.file(hintsPath).json();
  const hintsFor = (name) => ({
    ...hints.icons?.[name],
    mode: hints.line?.includes(name)
      ? "line"
      : hints.letters?.includes(name)
        ? "letters"
        : hints.icons?.[name]?.mode,
  });
  const names = requested.length ? requested : await iconNames();
  const PK = await loadPathKit();
  const saved = new Set(await iconNames(styles.solid));
  const manual = new Set(hints.manual ?? []);
  const redrafted = (name) =>
    !saved.has(name) ||
    (force &&
      !manual.has(name) &&
      (!requested.length || requested.includes(name)));
  const drafted = new Map();
  const draft = async (name) => {
    if (drafted.has(name)) return drafted.get(name);
    const svg = await Bun.file(path.join(iconsDir, `${name}.svg`)).text();
    const baseName = name.endsWith("-off") ? name.slice(0, -4) : null;
    let base;
    if (baseName && !redrafted(baseName)) {
      base = solidPath(
        PK,
        await Bun.file(path.join(solidDir, `${baseName}.svg`)).text(),
      );
    } else if (
      baseName &&
      (await Bun.file(path.join(iconsDir, `${baseName}.svg`)).exists())
    ) {
      base = await draft(baseName);
    }
    let solid = draftSolid(PK, svgPathData(svg), {
      base,
      hints: hintsFor(name),
    });
    const corner = hints.icons?.[name]?.corner;
    if (corner) {
      const from = redrafted(corner.from)
        ? await draft(corner.from)
        : solidPath(
            PK,
            await Bun.file(path.join(solidDir, `${corner.from}.svg`)).text(),
          );
      solid = spliceCorner(PK, solid, from, hints.corners[corner.region]);
    }
    drafted.set(name, solid);
    return solid;
  };
  let written = 0;
  for (const name of names) {
    if (!redrafted(name)) continue;
    const target = path.join(solidDir, `${name}.svg`);
    await Bun.write(target, solidSvg(toPathData(await draft(name))));
    written += 1;
  }
  console.log(
    `Drafted ${written} solid icon${written === 1 ? "" : "s"}; run bun run icons:optimize next.`,
  );
}

if (import.meta.main) await main(process.argv.slice(2));

const minus = ([x1, y1], [x2, y2]) => [x1 - x2, y1 - y2];
const length = ([x, y]) => Math.hypot(x, y);
const unit = (vector) => {
  const size = length(vector) || 1;
  return [vector[0] / size, vector[1] / size];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

function resample(points, spacing) {
  const result = [];
  for (let i = 0; i < points.length; i += 1) {
    const from = points[i];
    const to = points[(i + 1) % points.length];
    const steps = Math.max(1, Math.ceil(length(minus(to, from)) / spacing));
    for (let step = 0; step < steps; step += 1)
      result.push([
        from[0] + ((to[0] - from[0]) * step) / steps,
        from[1] + ((to[1] - from[1]) * step) / steps,
      ]);
  }
  return result;
}

// A polygon traced from a grid runs in steps, which three-point means level out.
function smooth(points) {
  const count = points.length;
  return points.map((point, i) => {
    const before = points[(i - 1 + count) % count];
    const after = points[(i + 1) % count];
    return point.map(
      (value, axis) => (before[axis] + 2 * value + after[axis]) / 4,
    );
  });
}

function findCorners(points, reach, angle) {
  const count = points.length;
  const at = (index) => points[(index + count) % count];
  const turns = points.map((point, index) => {
    const before = unit(minus(point, at(index - reach)));
    const after = unit(minus(at(index + reach), point));
    return Math.acos(Math.max(-1, Math.min(1, dot(before, after))));
  });
  return turns
    .map((_, index) => index)
    .filter((index) => {
      if (turns[index] < angle) return false;
      for (let offset = -reach; offset <= reach; offset += 1) {
        const other = turns[(index + offset + count) % count];
        if (other > turns[index] || (other === turns[index] && offset < 0))
          return false;
      }
      return true;
    });
}

const bezier = ([p0, p1, p2, p3], t) => {
  const u = 1 - t;
  return [0, 1].map(
    (axis) =>
      u ** 3 * p0[axis] +
      3 * u * u * t * p1[axis] +
      3 * u * t * t * p2[axis] +
      t ** 3 * p3[axis],
  );
};

function fitCubic(points, startTangent, endTangent) {
  const first = points[0];
  const last = points.at(-1);
  const distances = [0];
  for (let i = 1; i < points.length; i += 1)
    distances.push(distances[i - 1] + length(minus(points[i], points[i - 1])));
  const total = distances.at(-1) || 1;
  let times = distances.map((distance) => distance / total);
  let best;
  for (let pass = 0; pass < 6; pass += 1) {
    let c00 = 0;
    let c01 = 0;
    let c11 = 0;
    let x0 = 0;
    let x1 = 0;
    points.forEach((point, index) => {
      const t = times[index];
      const u = 1 - t;
      const b1 = 3 * u * u * t;
      const b2 = 3 * u * t * t;
      const a1 = startTangent.map((value) => value * b1);
      const a2 = endTangent.map((value) => value * b2);
      const rest = minus(point, bezier([first, first, last, last], t));
      c00 += dot(a1, a1);
      c01 += dot(a1, a2);
      c11 += dot(a2, a2);
      x0 += dot(a1, rest);
      x1 += dot(a2, rest);
    });
    const determinant = c00 * c11 - c01 * c01;
    const chord = length(minus(last, first));
    let start = determinant ? (x0 * c11 - x1 * c01) / determinant : 0;
    let end = determinant ? (c00 * x1 - c01 * x0) / determinant : 0;
    if (start < chord / 100 || end < chord / 100) start = end = chord / 3;
    const curve = [
      first,
      [first[0] + startTangent[0] * start, first[1] + startTangent[1] * start],
      [last[0] + endTangent[0] * end, last[1] + endTangent[1] * end],
      last,
    ];
    const samples = Array.from({ length: 65 }, (_, i) => bezier(curve, i / 64));
    let error = 0;
    let worst = 0;
    times = points.map((point, index) => {
      let nearest = 0;
      let distance = Infinity;
      samples.forEach((sample, i) => {
        const gap = length(minus(sample, point));
        if (gap < distance) [distance, nearest] = [gap, i / 64];
      });
      if (distance > error) [error, worst] = [distance, index];
      return nearest;
    });
    times[0] = 0;
    times[times.length - 1] = 1;
    if (!best || error < best.error) best = { curve, error, worst };
  }
  return best;
}

function tangent(points, from, step) {
  const reach = Math.min(points.length - 1, 3);
  return unit(
    minus(
      points[from + step * reach] ?? points[step > 0 ? points.length - 1 : 0],
      points[from],
    ),
  );
}

function fitRun(points, startTangent, endTangent, tolerance) {
  const first = points[0];
  const last = points.at(-1);
  const direction = unit(minus(last, first));
  const bow = Math.max(
    ...points.map((point) => {
      const [dx, dy] = minus(point, first);
      return Math.abs(dx * direction[1] - dy * direction[0]);
    }),
  );
  if (bow < tolerance / 2 || points.length < 5) return [[last]];
  const { curve, error, worst } = fitCubic(points, startTangent, endTangent);
  if (error <= tolerance) return [curve.slice(1)];
  const split = Math.max(2, Math.min(points.length - 3, worst));
  const through = unit(minus(points[split + 1], points[split - 1]));
  return [
    ...fitRun(
      points.slice(0, split + 1),
      startTangent,
      through.map((value) => -value),
      tolerance,
    ),
    ...fitRun(points.slice(split), through, endTangent, tolerance),
  ];
}

const format = (points) =>
  points
    .map((point) => point.map((value) => +value.toFixed(2)).join(" "))
    .join(" ");

/** Path data for a closed polygon, as few lines and cubics as `tolerance` allows. */
export function fitClosedPath(polygon, { tolerance = 0.05 } = {}) {
  const points = smooth(resample(polygon, 0.12));
  const count = points.length;
  if (count < 8) return "";
  const corners = new Set(findCorners(points, 3, Math.PI / 6));
  const splits = [...corners];
  if (splits.length === 0) splits.push(0);
  if (splits.length === 1)
    splits.push((splits[0] + Math.floor(count / 2)) % count);
  splits.sort((a, b) => a - b);
  const through = (at) =>
    unit(minus(points[(at + 1) % count], points[(at - 1 + count) % count]));
  const pieces = splits.flatMap((start, index) => {
    const end = splits[(index + 1) % splits.length];
    const run = [points[start]];
    for (let i = start; i !== end;) {
      i = (i + 1) % count;
      run.push(points[i]);
    }
    return fitRun(
      run,
      corners.has(start) ? tangent(run, 0, 1) : through(start),
      corners.has(end)
        ? tangent(run, run.length - 1, -1)
        : through(end).map((value) => -value),
      tolerance,
    );
  });
  return `M${format([points[splits[0]]])}${pieces
    .map((piece) => `${piece.length === 1 ? "L" : "C"}${format(piece)}`)
    .join("")}Z`;
}

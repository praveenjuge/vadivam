import { flatten, loadPathKit } from "./skia-path.mjs";
import { canvasSize } from "./icon-styles.mjs";

const PK = await loadPathKit();

/** The contours of path data as points, each marked `closed` or not. */
export const contoursOf = (d) =>
  flatten(PK.FromSVGString(d).toCmds(), 10).filter(
    (contour) => contour.length > 1,
  );

/** Masks of the icon canvas, `density` cells to a pixel. */
export function createRaster(density) {
  const size = canvasSize * density;
  const cellArea = 1 / density ** 2;

  /** The cells inside `contours`. */
  function fill(contours, { rule = "evenodd" } = {}) {
    const mask = new Uint8Array(size ** 2);
    for (let row = 0; row < size; row += 1) {
      const y = (row + 0.5) / density;
      const crossings = [];
      for (const contour of contours)
        contour.forEach(([x2, y2], index) => {
          const [x1, y1] = contour.at(index - 1);
          if (y1 > y !== y2 > y)
            crossings.push([
              x1 + ((y - y1) * (x2 - x1)) / (y2 - y1),
              y2 > y1 ? 1 : -1,
            ]);
        });
      crossings.sort((a, b) => a[0] - b[0]);
      let winding = 0;
      for (let i = 0; i + 1 < crossings.length; i += 1) {
        winding += rule === "evenodd" ? 1 : crossings[i][1];
        if (rule === "evenodd" ? winding % 2 === 0 : winding === 0) continue;
        const start = Math.max(0, Math.ceil(crossings[i][0] * density - 0.5));
        const end = Math.ceil(crossings[i + 1][0] * density - 0.5);
        if (end > start) mask.fill(1, row * size + start, row * size + end);
      }
    }
    return mask;
  }

  /** The cells within `reach` of the lines in `contours`. */
  function stroke(contours, reach) {
    const mask = new Uint8Array(size ** 2);
    const first = (value) => Math.max(0, Math.floor((value - reach) * density));
    const last = (value) =>
      Math.min(size - 1, Math.ceil((value + reach) * density));
    for (const contour of contours) {
      const points = contour.closed ? [...contour, contour[0]] : contour;
      for (let i = 1; i < points.length; i += 1) {
        const [x1, y1] = points[i - 1];
        const [x2, y2] = points[i];
        const dx = x2 - x1;
        const dy = y2 - y1;
        const squared = dx * dx + dy * dy;
        const [left, right] = [first(Math.min(x1, x2)), last(Math.max(x1, x2))];
        const [top, bottom] = [first(Math.min(y1, y2)), last(Math.max(y1, y2))];
        for (let row = top; row <= bottom; row += 1)
          for (let column = left; column <= right; column += 1) {
            const x = (column + 0.5) / density - x1;
            const y = (row + 0.5) / density - y1;
            const t = squared
              ? Math.max(0, Math.min(1, (x * dx + y * dy) / squared))
              : 0;
            if ((x - t * dx) ** 2 + (y - t * dy) ** 2 <= reach ** 2)
              mask[row * size + column] = 1;
          }
      }
    }
    return mask;
  }

  /** The connected areas of `mask`, `open` when they reach the canvas edge. */
  function areas(mask) {
    const pending = new Uint8Array(mask);
    const found = [];
    for (let start = 0; start < pending.length; start += 1) {
      if (!pending[start]) continue;
      const cells = [start];
      let open = false;
      pending[start] = 0;
      for (let i = 0; i < cells.length; i += 1) {
        const index = cells[i];
        const column = index % size;
        const row = (index - column) / size;
        if (!column || !row || column === size - 1 || row === size - 1)
          open = true;
        for (const [next, inside] of [
          [index - 1, column > 0],
          [index + 1, column < size - 1],
          [index - size, row > 0],
          [index + size, row < size - 1],
        ])
          if (inside && pending[next]) {
            pending[next] = 0;
            cells.push(next);
          }
      }
      found.push({ cells, open });
    }
    return found;
  }

  /** The distance from each cell to the nearest cell in `mask`, in pixels. */
  function distances(mask) {
    const squared = Float64Array.from(mask, (value) => (value ? 0 : 1e12));
    const line = new Float64Array(size);
    const sites = new Int32Array(size);
    const bounds = new Float64Array(size + 1);
    const pass = (offset, step) => {
      for (let i = 0; i < size; i += 1) line[i] = squared[offset + i * step];
      let count = 0;
      sites[0] = 0;
      bounds[0] = -Infinity;
      bounds[1] = Infinity;
      for (let i = 1; i < size; i += 1) {
        let cross;
        for (;;) {
          const site = sites[count];
          cross =
            (line[i] + i * i - line[site] - site * site) / (2 * (i - site));
          if (cross > bounds[count]) break;
          count -= 1;
        }
        count += 1;
        sites[count] = i;
        bounds[count] = cross;
        bounds[count + 1] = Infinity;
      }
      for (let i = 0, k = 0; i < size; i += 1) {
        while (bounds[k + 1] < i) k += 1;
        squared[offset + i * step] = (i - sites[k]) ** 2 + line[sites[k]];
      }
    };
    for (let column = 0; column < size; column += 1) pass(column, size);
    for (let row = 0; row < size; row += 1) pass(row * size, 1);
    return squared.map((value) => Math.sqrt(value) / density);
  }

  /** Closed polygons around the cells in `mask`, holes included. */
  function outlines(mask) {
    const inside = (column, row) =>
      column >= 0 &&
      row >= 0 &&
      column < size &&
      row < size &&
      mask[row * size + column] === 1;
    const edges = new Map();
    const add = (x1, y1, x2, y2) => {
      const key = y1 * (size + 1) + x1;
      edges.set(key, [...(edges.get(key) ?? []), [x2, y2]]);
    };
    for (let row = 0; row < size; row += 1)
      for (let column = 0; column < size; column += 1) {
        if (!inside(column, row)) continue;
        if (!inside(column, row - 1)) add(column, row, column + 1, row);
        if (!inside(column + 1, row)) add(column + 1, row, column + 1, row + 1);
        if (!inside(column, row + 1)) add(column + 1, row + 1, column, row + 1);
        if (!inside(column - 1, row)) add(column, row + 1, column, row);
      }
    const polygons = [];
    for (const start of edges.keys()) {
      while (edges.get(start)?.length) {
        const steps = [];
        let key = start;
        do {
          const next = edges.get(key).pop();
          const from = [key % (size + 1), Math.floor(key / (size + 1))];
          steps.push([
            (from[0] + next[0]) / 2 / density,
            (from[1] + next[1]) / 2 / density,
          ]);
          key = next[1] * (size + 1) + next[0];
        } while (key !== start);
        polygons.push(steps);
      }
    }
    return polygons;
  }

  return { size, cellArea, fill, stroke, areas, distances, outlines };
}

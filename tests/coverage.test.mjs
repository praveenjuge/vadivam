import { expect, test } from "bun:test";
import { lineCoverage } from "../scripts/coverage.mjs";

const record = (file, lines, hit) =>
  `TN:\nSF:${file}\nLF:${lines}\nLH:${hit}\nend_of_record\n`;

test("coverage counts scripts, but not generators or built packages", () => {
  const { files, percent } = lineCoverage(
    record("scripts/a.mjs", 100, 50) +
      record("scripts/lib/b.mjs", 300, 300) +
      record("scripts/generators/c.mjs", 900, 0) +
      record("packages/vadivam/dist/index.js", 900, 0),
  );
  expect(files.map(({ file }) => file)).toEqual([
    "scripts/a.mjs",
    "scripts/lib/b.mjs",
  ]);
  expect(percent).toBe(87.5);
});

test("an empty report covers nothing", () => {
  expect(lineCoverage("").percent).toBe(0);
});

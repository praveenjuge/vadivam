import path from "node:path";
import { root } from "./lib/paths.mjs";

// Generators run in icons:build, and the tests check the packages they write.
const counted = /^scripts\/(?!generators\/)/;
const minimum = 86;

export function lineCoverage(lcov) {
  const files = lcov.split("end_of_record").flatMap((record) => {
    const read = (key) => record.match(new RegExp(`^${key}:(.*)$`, "m"))?.[1];
    const file = read("SF");
    return file && counted.test(file)
      ? [{ file, lines: Number(read("LF")), hit: Number(read("LH")) }]
      : [];
  });
  const sum = (key) => files.reduce((total, file) => total + file[key], 0);
  return {
    files,
    percent: files.length ? (100 * sum("hit")) / sum("lines") : 0,
  };
}

if (import.meta.main) {
  const { files, percent } = lineCoverage(
    await Bun.file(path.join(root, "coverage/lcov.info")).text(),
  );
  const lowest = files
    .map(({ file, lines, hit }) => [file, (100 * hit) / lines])
    .sort(([, left], [, right]) => left - right)
    .slice(0, 5)
    .map(([file, value]) => `  ${value.toFixed(0)}% ${file}`);
  console.log(
    `Tests cover ${percent.toFixed(1)}% of the lines in scripts/, and ${minimum}% is the minimum. Lowest:\n${lowest.join("\n")}`,
  );
  if (percent < minimum) process.exitCode = 1;
}

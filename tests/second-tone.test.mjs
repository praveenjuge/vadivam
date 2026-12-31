import { expect, test } from "bun:test";
import path from "node:path";
import { secondTones } from "../scripts/icon-styles.mjs";
import { root } from "../scripts/lib/paths.mjs";

const { fill, line } = secondTones;
const percent = ({ opacity }) => `${Math.round(Number(opacity) * 100)}%`;

// These files are written by hand, so they don't follow the drawings.
test.each([
  [
    "packages/vadivam-swift/Sources/Vadivam/VadivamIconData.swift",
    `isFilled ? ${fill.opacity} : ${line.opacity}`,
  ],
  [
    "packages/vadivam-swift/Sources/Vadivam/VadivamIcon.swift",
    `${fill.opacity} for a filled tone and ${line.opacity} for softened lines`,
  ],
  [
    "packages/vadivam-flutter/lib/src/vadivam_icon.dart",
    `${fill.opacity} for a filled tone and ${line.opacity} for softened lines`,
  ],
  [
    "packages/vadivam-compose/src/main/kotlin/com/praveenjuge/vadivam/VadivamIcons.kt",
    `fillAlpha = ${fill.opacity}f`,
  ],
  [
    "packages/vadivam-compose/src/main/kotlin/com/praveenjuge/vadivam/VadivamIcons.kt",
    `lines(${line.opacity}f, SECOND_TONE`,
  ],
  [
    "packages/vadivam-mcp/src/server.js",
    `${fill.opacity} for a fill, ${line.opacity} for softened lines`,
  ],
  ["apps/docs/docs/(icons)/01-design-guide.mdx", `at ${percent(fill)}.`],
  ["apps/docs/docs/(icons)/01-design-guide.mdx", `at ${percent(line)},`],
])("%s gives the second tone's strength", async (file, expected) => {
  const text = await Bun.file(path.join(root, file)).text();
  expect(text.replace(/\s*\/\/\/\s*/g, " ")).toContain(expected);
});

import { describe, expect, test } from "bun:test";
import { $ } from "bun";
import path from "node:path";
import { needsNativeTests } from "../scripts/native-changes.mjs";
import { repoRoot } from "./helpers.mjs";

describe("native changes", () => {
  test("website and docs changes skip the native tests", () => {
    expect(
      needsNativeTests([
        "apps/docs/pages/index.astro",
        "tests/docs/seo.test.mjs",
        "README.md",
      ]),
    ).toBe(false);
  });

  test.each([
    "icons/house.svg",
    "scripts/generators/swift.mjs",
    "packages/vadivam-flutter/README.md",
    "tests/swift.test.mjs",
    ".github/workflows/icons-optimize.yml",
    "package.json",
    "bun.lock",
  ])("%s runs them, even beside a website change", (file) => {
    expect(needsNativeTests(["apps/docs/theme.css", file])).toBe(true);
  });

  test("an unknown base runs them", async () => {
    const script = path.join(repoRoot, "scripts/native-changes.mjs");
    const output = await $`bun ${script} ${"0".repeat(40)} HEAD`
      .cwd(repoRoot)
      .text();
    expect(output.trim()).toBe("true");
  });
});

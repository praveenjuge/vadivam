import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import {
  isReleasablePath,
  nothingToRelease,
} from "../scripts/release-changes.mjs";

const script = path.resolve(import.meta.dir, "../scripts/release-changes.mjs");

describe("automatic release change detection", () => {
  test.each([
    "apps/docs/pages/index.astro",
    "apps/docs/public/logo.svg",
    "apps/docs/skills/vadivam-icons/SKILL.md",
    "apps/figma-plugin/src/code.ts",
    "apps/figma-shared/names.ts",
    "scripts/generators/web.mjs",
    "scripts/generators/shadcn.mjs",
    "scripts/generators/images.mjs",
    "scripts/web-data.mjs",
    "scripts/snippets.mjs",
    "scripts/icons.mjs",
    "scripts/corner-smoothing.mjs",
    "scripts/versions.mjs",
    "metadata/solid-hints.json",
    "packages/vadivam-react/README.md",
    "packages/vadivam-swift/.gitignore",
    "packages/vadivam-swift/Tests/VadivamTests/VadivamTests.swift",
    "packages/vadivam-flutter/test/vadivam_test.dart",
    "packages/vadivam-flutter/example/main.dart",
    "packages/vadivam-compose/src/test/kotlin/com/praveenjuge/vadivam/VadivamIconsTest.kt",
    ".github/workflows/icons-optimize.yml",
    "README.md",
    "LICENSE",
    "package.json",
    "bun.lock",
  ])("does not release for %s", (file) => {
    expect(isReleasablePath(file)).toBe(false);
  });

  test.each([
    "icons/activity.svg",
    "icons-solid/activity.svg",
    "packages/vadivam/package.json",
    "packages/vadivam/src/cli.js",
    "packages/vadivam-mcp/src/server.js",
    "packages/vadivam-flutter/lib/vadivam.dart",
    "packages/vadivam-compose/src/main/kotlin/com/praveenjuge/vadivam/VadivamIcons.kt",
    "scripts/generators/react.mjs",
    "scripts/generators/shared.mjs",
    "scripts/font-codepoints.json",
    "scripts/icon-geometry.mjs",
    "scripts/icon-styles.mjs",
    "scripts/packages.mjs",
    "metadata/lucide.json",
    "metadata/lucide-aliases.json",
    "metadata/lucide-rankings.json",
  ])("releases for %s", (file) => {
    expect(isReleasablePath(file)).toBe(true);
  });
});

describe("release decision across pushes", () => {
  let repo;
  const git = (...args) =>
    $`git -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false -c core.hooksPath=/dev/null ${args}`
      .cwd(repo)
      .quiet();
  const commit = async (file, contents) => {
    await Bun.write(path.join(repo, file), contents);
    await git("add", "-A");
    await git("commit", "-m", `Change ${file}`);
  };
  const releases = async (base) =>
    (await $`bun ${script} ${base} HEAD`.cwd(repo).quiet().nothrow())
      .exitCode === 0;

  beforeAll(async () => {
    repo = await mkdtemp(path.join(tmpdir(), "vadivam-release-"));
    await git("init");
    await commit("icons/activity.svg", "<svg/>");
    await git("tag", "released");
  });
  afterAll(() => rm(repo, { recursive: true, force: true }));

  test("skips website pushes and keeps an icon change waiting behind them", async () => {
    await commit("scripts/generators/web.mjs", "export {};");
    await commit("apps/docs/pages/index.astro", "<p>Home</p>");
    expect(await releases("released")).toBe(false);

    await commit("icons/activity.svg", "<svg></svg>");
    await commit("apps/docs/pages/index.astro", "<p>New home</p>");
    expect(await releases("released")).toBe(true);
  });

  test("a failed check doesn't look like nothing to release", async () => {
    const exitCode = async (base) =>
      (await $`bun ${script} ${base} HEAD`.cwd(repo).quiet().nothrow())
        .exitCode;
    expect(await exitCode("HEAD")).toBe(nothingToRelease);
    expect([0, nothingToRelease]).not.toContain(await exitCode("no-such-tag"));
  });
});

import { describe, expect, test } from "bun:test";
import {
  escapeHtmlTags,
  renderReleaseNotes,
  summarizeReleaseDiff,
} from "../scripts/release-notes.mjs";

describe("release notes", () => {
  test("lists an icon once whichever of its styles changed", () => {
    const summary = summarizeReleaseDiff(
      [
        "A\ticons/bell.svg",
        "A\ticons-solid/bell.svg",
        "M\ticons-solid/activity.svg",
      ].join("\n"),
    );
    expect(summary.icons).toEqual({
      added: ["bell"],
      changed: ["activity"],
      removed: [],
    });
    expect(renderReleaseNotes(summary, 242)).toContain(
      "**Updated:** `activity`",
    );
  });

  test("lists a solid twin added to an existing icon as an update", () => {
    const summary = summarizeReleaseDiff(
      ["A\ticons-solid/bell.svg", "D\ticons-solid/x.svg"].join("\n"),
    );
    expect(summary.icons).toEqual({
      added: [],
      changed: ["bell", "x"],
      removed: [],
    });
  });

  test("keeps the notes short when a whole style changes", () => {
    const names = Array.from({ length: 2000 }, (_, index) => `icon-${index}`);
    const diff = (folder) =>
      names.map((name) => `M\t${folder}/${name}.svg`).join("\n");
    const notes = renderReleaseNotes(
      summarizeReleaseDiff(diff("icons-duotone")),
      2000,
    );
    expect(notes).toMatch(/`icon-\d+` and 1950 more \(duotone only\)\n/);
    expect(notes.length).toBeLessThan(1500);
    expect(
      renderReleaseNotes(summarizeReleaseDiff(diff("icons")), 2000),
    ).not.toContain("only)");
  });

  test("summarizes icon additions, updates, removals, renames, and surfaces", () => {
    const summary = summarizeReleaseDiff(
      [
        "A\ticons/bell.svg",
        "M\ticons/activity.svg",
        "D\ticons/archive.svg",
        "R100\ticons/old-name.svg\ticons/new-name.svg",
        "M\tpackages/vadivam-react/README.md",
        "M\tapps/docs/pages/index.astro",
        "M\tapps/figma-plugin/src/code.ts",
        "M\tscripts/icons.mjs",
      ].join("\n"),
    );

    expect(summary.icons).toEqual({
      added: ["bell", "new-name"],
      changed: ["activity"],
      removed: ["archive", "old-name"],
    });
    const notes = renderReleaseNotes(summary, 242);
    expect(notes).toContain("Ships 242 Vadivam icons");
    expect(notes).toContain("**Added:** `bell`, `new-name`");
    expect(notes).toContain("**Updated:** `activity`");
    expect(notes).toContain("**Removed:** `archive`, `old-name`");
    expect(notes).toContain(
      "[vadivam-react](https://www.npmjs.com/package/vadivam-react)",
    );
    expect(notes).toContain("Documentation");
    expect(notes).toContain("Figma plugin");
    expect(notes).toContain("Release and generation tooling");
  });

  test("describes releases with no icon source changes", () => {
    const summary = summarizeReleaseDiff("M\tpackages/vadivam-vue/README.md\n");
    const notes = renderReleaseNotes(summary, 240);
    expect(notes).toContain("No icon source changes in this release.");
    expect(notes).toContain(
      "[vadivam-vue](https://www.npmjs.com/package/vadivam-vue)",
    );
  });

  test("handles a metadata-only release", () => {
    const notes = renderReleaseNotes(summarizeReleaseDiff(""), 240);
    expect(notes).toContain("No icon source changes in this release.");
    expect(notes).toContain("Package metadata and release state only");
  });

  test("includes the release version in generated notes", () => {
    const notes = renderReleaseNotes(summarizeReleaseDiff(""), 240, "v0.0.35");
    expect(notes).toStartWith("Vadivam v0.0.35 ships 240 Vadivam icons");
  });

  test("lists the Flutter and Compose packages", () => {
    const summary = summarizeReleaseDiff(
      "M\tpackages/vadivam-flutter/lib/vadivam.dart\nM\tpackages/vadivam-compose/build.gradle.kts\n",
    );
    const notes = renderReleaseNotes(summary, 240);
    expect(notes).toContain(
      "[vadivam for Flutter](https://pub.dev/packages/vadivam)",
    );
    expect(notes).toContain(
      "[vadivam-compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose)",
    );
    expect(notes).toContain(
      "for the web, React Native, Flutter, Jetpack Compose, and SwiftUI.",
    );
  });

  test("escapes HTML tags from pull request titles", () => {
    expect(
      escapeHtmlTags(
        "* Add <vadivam-icon> and </b> by @x in https://example.com/1\n<!-- comment -->",
      ),
    ).toBe(
      "* Add &lt;vadivam-icon> and &lt;/b> by @x in https://example.com/1\n<!-- comment -->",
    );
    expect(escapeHtmlTags("* Add `<vadivam-icon>` and <b> by @x")).toBe(
      "* Add `<vadivam-icon>` and &lt;b> by @x",
    );
    expect(escapeHtmlTags("* Use ``a `<b>` c`` and <i>")).toBe(
      "* Use ``a `<b>` c`` and &lt;i>",
    );
  });
});

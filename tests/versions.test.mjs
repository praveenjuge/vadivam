import { describe, expect, test } from "bun:test";
import path from "node:path";
import { nextVersion, versionedFiles } from "../scripts/versions.mjs";
import { repoRoot } from "./helpers.mjs";

describe("release version", () => {
  test("is the next patch unless a commit asks for another", () => {
    expect(nextVersion("0.0.99")).toBe("0.0.100");
    expect(nextVersion("0.1.0", "")).toBe("0.1.1");
    expect(nextVersion("0.0.99", "0.1.0")).toBe("0.1.0");
    expect(nextVersion("0.9.9", "1.0.0")).toBe("1.0.0");
  });

  test("never goes back, repeats or takes a malformed version", () => {
    for (const requested of ["0.1.0", "0.0.100", "v0.2.0", "0.2", "0.2.0-beta"])
      expect(() => nextVersion("0.1.0", requested)).toThrow();
  });
});

describe("version files", () => {
  const next = "98.76.54";

  test.each(versionedFiles)(
    "%s takes a new version and nothing else",
    async (file, { read, write }) => {
      const original = await Bun.file(path.join(repoRoot, file)).text();
      const [current] = read(original);
      const updated = write(original, next);
      for (const version of read(updated)) expect(version).toBe(next);
      if (current) expect(write(updated, current)).toBe(original);
    },
  );

  test("a file without its version line stops the release", () => {
    for (const file of ["bun.lock", "packages/vadivam-flutter/pubspec.yaml"]) {
      const [, { write }] = versionedFiles.find(([name]) => name === file);
      expect(() => write("nothing here", next)).toThrow(file);
    }
  });
});

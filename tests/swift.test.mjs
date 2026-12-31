import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import {
  swiftIconName,
  swiftPathData,
  swiftSource,
} from "../scripts/generators/swift.mjs";
import { iconSubpaths } from "../scripts/generators/shared.mjs";
import { parsePath, sampleSubpath } from "../scripts/icon-geometry.mjs";
import { readIcons, styles } from "../scripts/icon-source.mjs";
import { publishSwift } from "../scripts/publish-swift.mjs";

const pathIcon = (name, componentName, d) => ({
  name,
  componentName,
  iconNode: [["path", { d }]],
});

function farthestGap(from, to) {
  return Math.max(
    ...from.map(([x, y]) =>
      Math.min(...to.map(([u, v]) => Math.hypot(x - u, y - v))),
    ),
  );
}

describe("Swift generator", () => {
  test("turns arcs into curves that follow them", () => {
    for (const d of [
      "M4 12a8 8 0 1 1 16 0",
      "M4 12a8 8 0 0 0 16 0",
      "M12 3a5 8 30 1 0 4 9",
      "M12 2a1 1 0 0 1 9 9",
    ]) {
      const data = swiftPathData(pathIcon("arc", "Arc", d));
      expect(data).not.toContain("A");
      const [original] = parsePath(d).map((path) => sampleSubpath(path, 0.02));
      const [converted] = parsePath(data).map((path) =>
        sampleSubpath(path, 0.02),
      );
      expect(farthestGap(original, converted)).toBeLessThan(0.03);
      expect(farthestGap(converted, original)).toBeLessThan(0.03);
    }
  });

  test("writes only the commands that CommandScanner reads", async () => {
    for (const style of Object.values(styles))
      for (const icon of await readIcons(style)) {
        const data = swiftPathData(icon);
        expect(data).toMatch(/^(?:[MLQC]-?[\d.]+(?: -?[\d.]+)*|Z)+$/);
        expect(parsePath(data)).toHaveLength(iconSubpaths(icon).length);
      }
  });

  test("escapes Swift keywords and refuses names VadivamIconData uses", () => {
    const source = swiftSource(
      [pathIcon("import", "Import", "M2 2h4")],
      styles.outline,
    );
    expect(source).toContain("public static var `import`: VadivamIconData");
    // Without this, the linker keeps every icon in every app.
    const declarations = source.match(/^.*public .*var .*$/gm);
    for (const declaration of declarations)
      expect(declaration).toStartWith("    @_alwaysEmitIntoClient public ");
    for (const [name, componentName] of [
      ["solid", "Solid"],
      ["duotone", "Duotone"],
      ["all", "All"],
      ["self", "Self"],
      ["3d", "3d"],
    ])
      expect(() => swiftIconName({ name, componentName })).toThrow(name);
  });

  test("the reserved names cover every static member in the Swift source", async () => {
    const source = await Bun.file(
      path.join(
        import.meta.dir,
        "../packages/vadivam-swift/Sources/Vadivam/VadivamIconData.swift",
      ),
    ).text();
    const names = [...source.matchAll(/\bstatic (?:let|var|func) (\w+)/g)].map(
      (match) => match[1],
    );
    expect(names).toContain("solid");
    for (const name of names)
      expect(() =>
        swiftIconName({
          name,
          componentName: name[0].toUpperCase() + name.slice(1),
        }),
      ).toThrow();
  });
});

describe("Swift package publishing", () => {
  let scratch;
  let remote;
  let directory;

  beforeEach(async () => {
    scratch = (
      await $`mktemp -d ${path.join(tmpdir(), "publish-swift-XXXXXX")}`.text()
    ).trim();
    remote = path.join(scratch, "remote.git");
    directory = path.join(scratch, "package");
    await $`git init --quiet --bare --initial-branch=main ${remote}`;
    for (const [file, text] of [
      ["Package.swift", "// package"],
      ["README.md", "one"],
      ["LICENSE", "MIT"],
      [".gitignore", "Sources/Vadivam/Generated/"],
      [".build/output", "junk"],
      ["Sources/Vadivam/Generated/OutlineIcons.swift", "// icons"],
      ["Tests/VadivamTests/Old.swift", "// old"],
    ])
      await Bun.write(path.join(directory, file), text);
  });
  afterEach(() => $`rm -rf ${scratch}`.then(() => {}));

  const publish = (version) => publishSwift({ remote, version, directory });
  const files = async (ref) =>
    (await $`git -C ${remote} ls-tree -r --name-only ${ref}`.text())
      .trim()
      .split("\n");

  test("fills an empty repository, icons included, and tags the version", async () => {
    expect(await publish("v1.2.3")).toBe(true);
    expect(await files("1.2.3")).toEqual([
      ".gitignore",
      "LICENSE",
      "Package.swift",
      "README.md",
      "Sources/Vadivam/Generated/OutlineIcons.swift",
      "Tests/VadivamTests/Old.swift",
    ]);
  });

  test("replaces the last release and skips a version it already has", async () => {
    await publish("1.2.3");
    await $`rm -rf ${path.join(directory, "Tests")}`;
    await Bun.write(path.join(directory, "Tests/New.swift"), "// new");
    expect(await publish("1.2.3")).toBe(false);
    expect(await publish("1.2.4")).toBe(true);
    expect(await files("main")).toContain("Tests/New.swift");
    expect(await files("main")).not.toContain("Tests/VadivamTests/Old.swift");
    expect(await files("1.2.3")).toContain("Tests/VadivamTests/Old.swift");
  });

  test("refuses to publish without the generated icons", async () => {
    await $`rm -rf ${path.join(directory, "Sources/Vadivam/Generated")}`;
    await expect(publish("1.2.3")).rejects.toThrow("icons:build");
  });
});

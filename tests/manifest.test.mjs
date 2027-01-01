import { describe, expect, test } from "bun:test";
import { iconNames, icons, iconsByName } from "vadivam/manifest";
import { readIcons, styles } from "../scripts/icon-source.mjs";
import { bundle } from "./helpers.mjs";

describe("vadivam manifest", () => {
  test("describes every icon exactly as its SVG files do", async () => {
    const source = await readIcons();
    expect(icons.map(({ name }) => name)).toEqual(iconNames);
    expect(icons).toHaveLength(source.length);
    for (const { name, ...icon } of source)
      expect(iconsByName[name]).toMatchObject({ name, ...icon });
    for (const style of [styles.solid, styles.duotone])
      for (const { name, svg, iconNode } of await readIcons(style))
        expect(iconsByName[name][style.id]).toEqual({
          svgPath: `${style.entryDirectory}/icons/${name}.svg`,
          svg,
          iconNode,
        });
  });

  test("importing only the names leaves out the drawings", async () => {
    for (const entry of ["vadivam", "vadivam/manifest"]) {
      const { code } = await bundle(
        `import { iconNames } from "${entry}";\nconsole.log(iconNames);\n`,
        { minify: true },
      );
      expect(code).toContain("arrow-right");
      expect(Buffer.byteLength(code)).toBeLessThan(60_000);
    }
  });
});

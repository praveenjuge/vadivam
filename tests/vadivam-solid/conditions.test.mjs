import { describe, expect, test } from "bun:test";
import { styles } from "../../scripts/icon-styles.mjs";
import { bundle } from "../helpers.mjs";

const external = ["solid-js", "solid-js/*"];

// An app that mixes the two builds gets two contexts, so providers stop working.
describe("vadivam-solid builds", () => {
  for (const { id, entryDirectory } of Object.values(styles)) {
    const entry = ["vadivam-solid", entryDirectory].filter(Boolean).join("/");
    const source = `export { Bell, VadivamProvider } from "${entry}";\nexport { default } from "${entry}/icons/house";\n`;

    test(`${id} uses only JSX for Solid compilers and only compiled code elsewhere`, async () => {
      const jsx = await bundle(source, { external, conditions: ["solid"] });
      const compiled = await bundle(source, { external });
      const components = ({ modules }) =>
        modules.filter((file) =>
          /\/(?:context|IconBase|defineIcon)\.jsx?$/.test(file),
        );
      expect(components(jsx)).toHaveLength(3);
      expect(components(compiled)).toHaveLength(3);
      for (const file of components(jsx)) expect(file).toContain("/source/");
      for (const file of components(compiled))
        expect(file).not.toContain("/source/");
    });
  }
});

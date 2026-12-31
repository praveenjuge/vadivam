import { styleIds } from "../../scripts/icon-styles.mjs";
import { describe, expect, test } from "bun:test";
import path from "node:path";
import { iconNames } from "../../scripts/icon-source.mjs";
import { pascalCase } from "../../scripts/icon-styles.mjs";
import { frameworks, targetsById } from "../../scripts/packages.mjs";

const names = await iconNames();
const resolve = (specifier) => Bun.resolveSync(specifier, import.meta.dir);
const exists = (file) => Bun.file(file).exists();
const packageName = (id) => targetsById[id].packageName;
const twinStyles = styleIds.filter((id) => id !== "outline");

const aliases = (name) => [
  pascalCase(name),
  `${pascalCase(name)}Icon`,
  `Vadivam${pascalCase(name)}`,
];
const exportedNames = async (specifier) =>
  new Set(
    new Bun.Transpiler({ loader: "js" }).scan(
      await Bun.file(resolve(specifier)).text(),
    ).exports,
  );
async function iconTypes(name, subpath) {
  const manifestPath = resolve(`${name}/package.json`);
  const { exports } = await Bun.file(manifestPath).json();
  return (icon) =>
    path.join(
      path.dirname(manifestPath),
      exports[subpath].types.replaceAll("*", icon),
    );
}

const importable = ["vue", "preact", "solid"];
const componentFiles = ["svelte", "astro"];
const testedElsewhere = ["angular", "react", "react-native", "lit", "qwik"];

describe("generated framework exports", () => {
  test("every npm framework package is checked", () => {
    const npmFrameworks = frameworks
      .filter((target) => target.registry === "npm")
      .map((target) => target.id);
    expect(
      [...importable, ...componentFiles, ...testedElsewhere].sort(),
    ).toEqual(npmFrameworks.sort());
  });

  for (const id of importable) {
    const name = packageName(id);

    test(`${name} exposes the complete static and dynamic API`, async () => {
      const api = await import(name);
      const direct = await import(`${name}/icons/activity`);
      const dynamic = await import(`${name}/dynamicIconImports`);
      expect(api.Activity).toBeDefined();
      expect(api.ActivityIcon).toBe(api.Activity);
      expect(api.VadivamActivity).toBe(api.Activity);
      expect(api.Icon).toBeDefined();
      expect(api.createVadivamIcon).toBeFunction();
      expect(Object.keys(api.icons)).toHaveLength(names.length);
      expect(direct.default).toBe(api.Activity);
      expect(direct.__iconNode.length).toBeGreaterThan(0);
      expect(dynamic.iconNames).toEqual(names);
      expect((await dynamic.default.activity()).default).toBe(api.Activity);
    });

    test.each(twinStyles)(
      `${name} exposes the same API for %s icons under their own entry`,
      async (style) => {
        const outline = await import(name);
        const twin = await import(`${name}/${style}`);
        const dynamic = await import(`${name}/${style}/dynamicIconImports`);
        expect(twin.Activity).toBeDefined();
        expect(twin.Activity).not.toBe(outline.Activity);
        expect(twin.ActivityIcon).toBe(twin.Activity);
        expect(Object.keys(twin.icons)).toHaveLength(names.length);
        expect(twin.VadivamProvider).toBe(outline.VadivamProvider);
        expect(dynamic.iconNames).toEqual(names);
        expect((await dynamic.default.activity()).default).toBe(twin.Activity);
      },
    );
  }

  for (const id of componentFiles) {
    const name = packageName(id);

    for (const entry of ["", ...twinStyles.map((style) => `/${style}`)]) {
      test(`${name}${entry} exports every icon under all three names and as a subpath`, async () => {
        const exported = await exportedNames(`${name}${entry}`);
        const types = await iconTypes(name, `.${entry}/icons/*`);
        for (const icon of names) {
          for (const alias of aliases(icon))
            expect(exported.has(alias)).toBe(true);
          expect(await exists(resolve(`${name}${entry}/icons/${icon}`))).toBe(
            true,
          );
          expect(await exists(types(icon))).toBe(true);
        }
        const dynamic = await import(`${name}${entry}/dynamicIconImports`);
        expect(dynamic.iconNames).toEqual(names);
        expect(Object.keys(dynamic.default)).toEqual(names);
      });
    }
  }

  test("angular exposes complete APF, registry, aliases, and dynamic entries", async () => {
    await import("@angular/compiler");
    const api = await import("vadivam-angular");
    expect(api.Activity).toBeDefined();
    expect(api.ActivityIcon).toBe(api.Activity);
    expect(api.VadivamActivity).toBe(api.Activity);
    expect(api.Icon).toBeDefined();
    expect(api.DynamicIcon).toBeDefined();
    expect(api.createVadivamIcon).toBeFunction();
    expect(Object.keys(api.icons)).toHaveLength(names.length);
    expect(api.iconNames).toEqual(names);
    expect(Object.keys(api.dynamicIconImports)).toEqual(names);
    const types = await iconTypes("vadivam-angular", "./icons/*");
    for (const icon of names) {
      expect(await exists(resolve(`vadivam-angular/icons/${icon}`))).toBe(true);
      expect(await exists(types(icon))).toBe(true);
    }
  });

  test.each(twinStyles)(
    "angular exposes %s directives as a secondary entry point",
    async (style) => {
      await import("@angular/compiler");
      const outline = await import("vadivam-angular");
      const twin = await import(`vadivam-angular/${style}`);
      expect(twin.Activity).toBeDefined();
      expect(twin.Activity).not.toBe(outline.Activity);
      expect(twin.ActivityIcon).toBe(twin.Activity);
      expect(twin.Icon).not.toBe(outline.Icon);
      expect(twin.provideVadivamConfig).toBe(outline.provideVadivamConfig);
      expect(Object.keys(twin.icons)).toHaveLength(names.length);
      expect(twin.iconNames).toEqual(names);
      for (const icon of names)
        expect(
          await exists(resolve(`vadivam-angular/${style}/icons/${icon}`)),
        ).toBe(true);
    },
  );
});

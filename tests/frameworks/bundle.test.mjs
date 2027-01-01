import { describe, expect, test } from "bun:test";
import { frameworks } from "../../scripts/packages.mjs";
import { bundle } from "../helpers.mjs";

// Bun can't compile .svelte or .astro, and ng-packagr ships one file per entry.
const notBundled = new Set(["svelte", "astro", "angular", "react-native"]);
const bundled = frameworks.filter(
  (target) => target.registry === "npm" && !notBundled.has(target.id),
);
const external = [
  "react",
  "react/*",
  "preact",
  "preact/*",
  "vue",
  "solid-js",
  "solid-js/*",
  "lit",
  "lit/*",
  "@qwik.dev/*",
];
const policyBytes = (result) => result.bytesFrom(/\/runtimePolicy\.js$/);

describe("framework bundles", () => {
  for (const { packageName } of bundled) {
    test(`${packageName} adds little to an app with one icon`, async () => {
      const { code } = await bundle(
        `export { Bell } from "${packageName}";\n`,
        { external, minify: true },
      );
      expect(code).toContain("bell");
      expect(Buffer.byteLength(code)).toBeLessThan(6000);
    });
  }

  for (const { packageName } of bundled) {
    test(`${packageName} named icons leave out the node sanitizer that Icon and createVadivamIcon keep`, async () => {
      const named = await bundle(
        `export { Activity, Bell, House, Search, Settings } from "${packageName}";\n`,
        { external },
      );
      for (const name of ["Icon", "createVadivamIcon"]) {
        const sanitizing = await bundle(
          `export { ${name} } from "${packageName}";\n`,
          { external },
        );
        expect(policyBytes(named)).toBeLessThan(policyBytes(sanitizing));
      }
    });
  }
});

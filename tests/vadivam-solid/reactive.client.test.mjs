// @vitest-environment happy-dom
import { describe, expect, test } from "bun:test";
import path from "node:path";
import { transformAsync } from "@babel/core";
import solidPreset from "babel-preset-solid";
import { repoRoot } from "../helpers.mjs";

// The package ships JSX for the app's own Solid compiler.
const entry = path.join(import.meta.dir, "app.js");
const iconBase = path.join(
  repoRoot,
  "packages/vadivam-solid/dist/source/IconBase.jsx",
);
const { outputs } = await Bun.build({
  entrypoints: [entry],
  files: {
    [entry]: `export { createSignal } from "solid-js";
      export { render } from "solid-js/web";
      export { IconBase } from ${JSON.stringify(iconBase)};`,
  },
  target: "browser",
  plugins: [
    {
      name: "solid",
      setup(build) {
        build.onLoad({ filter: /\.jsx$/ }, async ({ path: filename }) => {
          const { code } = await transformAsync(
            await Bun.file(filename).text(),
            { filename, presets: [solidPreset] },
          );
          return { contents: code, loader: "js" };
        });
      },
    },
  ],
});
const { createSignal, render, IconBase } = await import(
  URL.createObjectURL(outputs[0])
);

describe("vadivam-solid IconBase in the browser", () => {
  test("a label that starts undefined applies and clears reactively", () => {
    const [label, setLabel] = createSignal(undefined);
    const container = document.createElement("div");
    const dispose = render(
      () =>
        IconBase({
          name: "bell",
          iconNode: [],
          get "aria-label"() {
            return label();
          },
        }),
      container,
    );
    const svg = container.querySelector("svg");
    expect(svg.getAttribute("aria-label")).toBeNull();
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    setLabel("Notifications");
    expect(svg.getAttribute("aria-label")).toBe("Notifications");
    expect(svg.getAttribute("aria-hidden")).toBeNull();
    setLabel(undefined);
    expect(svg.getAttribute("aria-label")).toBeNull();
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    dispose();
  });
});

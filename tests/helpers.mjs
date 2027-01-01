import { expect } from "bun:test";
import path from "node:path";
import { $ } from "bun";

export const repoRoot = path.resolve(import.meta.dir, "..");

export async function temporaryDirectory(parent) {
  const template = parent ? [path.join(parent, ".tmp-XXXXXX")] : [];
  const directory = (await $`mktemp -d ${template}`.text()).trim();
  return {
    path: directory,
    async [Symbol.asyncDispose]() {
      await $`rm -rf ${directory}`;
    },
  };
}

export const mcpToolNames = [
  "get_icon",
  "get_usage",
  "list_categories",
  "search_icons",
  "suggest_icons",
];

export const unsafeIconNode = [
  ["script", { href: "https://example.com/x.js", key: "script" }],
  [
    "animate",
    { attributeName: "href", values: "javascript:alert(1)", key: "animate" },
  ],
  ["image", { href: "javascript:alert(1)", key: "image" }],
  [
    "path",
    {
      d: "M4 12h16",
      stroke: "navy",
      onclick: "alert(1)",
      fill: "url(https://example.com/p.svg#x)",
      innerHTML: "<script>alert(1)</script>",
      dangerouslySetInnerHTML: { __html: "<script>alert(1)</script>" },
      key: "safe",
    },
  ],
  [
    "path",
    {
      d: "M2 4h2",
      'bad" onload': "alert(1)",
      ".innerHTML": "<script>alert(1)</script>",
      "prop:innerHTML": "<script>alert(1)</script>",
      key: "malformed",
    },
  ],
];

export function expectSafeIconMarkup(markup) {
  expect(markup).toContain('d="M4 12h16"');
  expect(markup).toContain('stroke="navy"');
  expect(markup).toContain('d="M2 4h2"');
  for (const unsafe of [
    "<script",
    "<animate",
    "<image",
    "onclick",
    "onload",
    "href=",
    "alert(1)",
    "example.com",
    "innerhtml",
    "bad&quot;",
  ]) {
    expect(markup.toLowerCase()).not.toContain(unsafe);
  }
}

export function tagAttributes(markup, tag) {
  return [...markup.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, "g"))].map(
    ([, source]) =>
      Object.fromEntries(
        [...source.matchAll(/([^\s=/]+)(?:="([^"]*)")?/g)].map(
          ([, name, value = ""]) => [name, value],
        ),
      ),
  );
}

export function svgAttributes(markup) {
  const [attributes] = tagAttributes(markup, "svg");
  if (!attributes) throw new Error(`No <svg> in: ${markup}`);
  return attributes;
}

export async function bundle(
  source,
  { external = [], minify = false, conditions = [] } = {},
) {
  const entry = path.join(import.meta.dir, "bundle-entry.jsx");
  const result = await Bun.build({
    entrypoints: [entry],
    files: { [entry]: source },
    external,
    minify,
    conditions,
    target: "browser",
    metafile: true,
  });
  const [output] = Object.values(result.metafile.outputs);
  const inputs = Object.entries(output.inputs);
  const bytesFrom = (pattern) =>
    inputs
      .filter(([file]) => pattern.test(file))
      .reduce((sum, [, { bytesInOutput }]) => sum + bytesInOutput, 0);
  return {
    code: await result.outputs[0].text(),
    modules: Object.keys(result.metafile.inputs),
    bytesFrom,
  };
}

export async function eventually(
  assertion,
  { timeout = 2000, interval = 5 } = {},
) {
  const deadline = Date.now() + timeout;
  for (;;) {
    try {
      return await assertion();
    } catch (error) {
      if (Date.now() > deadline) throw error;
    }
    await Bun.sleep(interval);
  }
}

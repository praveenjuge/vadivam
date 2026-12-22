import path from "node:path";
import { $ } from "bun";
import { styles } from "./icon-styles.mjs";
import { root } from "./lib/paths.mjs";

const transpiler = new Bun.Transpiler({ loader: "js" });

async function buildScripts() {
  const pending = [
    "scripts/icons.mjs",
    ...new Bun.Glob("scripts/generators/*.mjs").scanSync(root),
  ];
  const seen = new Set();
  while (pending.length) {
    const file = pending.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const { path: specifier } of transpiler.scanImports(
      await Bun.file(path.join(root, file)).text(),
    )) {
      if (specifier.startsWith("."))
        pending.push(path.posix.join(path.posix.dirname(file), specifier));
    }
  }
  return [...seen];
}

const scripts = await buildScripts();
const modules = await Promise.all(
  scripts
    .filter((file) => file.endsWith(".mjs"))
    .map((file) => import(path.join(root, file))),
);
const packageInputs = new Set([
  ...scripts,
  ...modules.flatMap((module) => module.buildInputs ?? []),
]);
const releasableDirectories = [
  ...Object.values(styles).map((style) => `${style.sourceDirectory}/`),
  "packages/",
  "apps/figma-plugin/",
  "apps/figma-shared/",
];

export function isReleasablePath(file) {
  return (
    packageInputs.has(file) ||
    releasableDirectories.some((directory) => file.startsWith(directory))
  );
}

if (import.meta.main) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head)
    throw new Error("Usage: bun scripts/release-changes.mjs <base> <head>");

  const changed = (await $`git diff --name-only ${base} ${head}`.text())
    .split("\n")
    .filter(isReleasablePath);
  if (changed.length === 0) {
    console.log(`No releasable changes between ${base} and ${head}.`);
    process.exitCode = 1;
  } else {
    console.log(
      `Releasable changes between ${base} and ${head}:\n${changed.join("\n")}`,
    );
  }
}

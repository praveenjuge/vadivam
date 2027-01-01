import path from "node:path";
import { $ } from "bun";
import { styles } from "./icon-styles.mjs";
import { root } from "./lib/paths.mjs";

const iconDirectories = Object.values(styles).map(
  (style) => `${style.sourceDirectory}/`,
);
const packageGenerators = "scripts/generators/index.mjs";
// These only change the SVGs, which release by themselves.
const svgTools = new Set([
  "scripts/corner-smoothing.mjs",
  "scripts/path-cleanup.mjs",
]);
const unpublishedPackageFile =
  /\/\.gitignore$|^packages\/[^/]+\/(?:tests?|example|src\/test)\//i;

const transpiler = new Bun.Transpiler({ loader: "js" });

async function generatorSources() {
  const seen = new Set();
  const pending = [packageGenerators];
  while (pending.length) {
    const file = pending.pop();
    if (seen.has(file) || svgTools.has(file)) continue;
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

const sources = await generatorSources();
const modules = await Promise.all(
  sources.map((file) => import(path.join(root, file))),
);
const packageInputs = new Set([
  ...sources,
  ...modules.flatMap((module) => module.buildInputs ?? []),
]);

export function isReleasablePath(file) {
  if (file.endsWith(".md")) return false;
  if (iconDirectories.some((directory) => file.startsWith(directory)))
    return file.endsWith(".svg");
  if (file.startsWith("packages/")) return !unpublishedPackageFile.test(file);
  return packageInputs.has(file);
}

// Differs from a crash, which must not pass for "nothing to release".
export const nothingToRelease = 3;

if (import.meta.main) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head)
    throw new Error("Usage: bun scripts/release-changes.mjs <base> <head>");

  const changed = (await $`git diff --name-only ${base} ${head}`.text())
    .split("\n")
    .filter(isReleasablePath);
  if (changed.length === 0) {
    console.log(`No icon or package changes between ${base} and ${head}.`);
    process.exitCode = nothingToRelease;
  } else {
    console.log(
      `Icon and package changes between ${base} and ${head}:\n${changed.join("\n")}`,
    );
  }
}

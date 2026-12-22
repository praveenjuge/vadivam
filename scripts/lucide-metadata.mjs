import path from "node:path";
import { $ } from "bun";
import { styles } from "./icon-styles.mjs";
import { metadataFiles, root } from "./lib/paths.mjs";

const lucideMetadataPath = path.join(root, metadataFiles.lucide);
const lucideAliasesPath = path.join(root, metadataFiles.aliases);

// Lucide 1.25 renamed this canonical SVG without retaining alias metadata.
const missingDeprecatedAliases = { "circle-euro-sign": "circle-euro" };

/** Every deprecated Lucide name and the canonical icon it now points to, sorted. */
export function lucideAliases({ deprecatedAliases }) {
  return new Map(
    [...Object.entries(missingDeprecatedAliases), ...deprecatedAliases].sort(([left], [right]) => left.localeCompare(right)),
  );
}

async function checkoutVersion(directory) {
  const { exitCode, stdout } = await $`git -C ${directory} describe --tags --exact-match`.quiet().nothrow();
  if (exitCode !== 0) throw new Error("Lucide checkout must point to an exact release tag");
  return stdout.toString().trim().replace(/^v/, "");
}

const names = (directory, extension) =>
  [...new Bun.Glob(`*.${extension}`).scanSync(directory)].map((file) => file.slice(0, -extension.length - 1)).sort();
const readJson = (directory, name) => Bun.file(path.join(directory, `${name}.json`)).json();

function validStrings(value, maxLength) {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" && item.length > 0 && item.length <= maxLength)
  );
}

async function readLucideGroups(checkout) {
  const groups = {};
  for (const file of new Bun.Glob("groups/*.json").scanSync(checkout)) {
    groups[path.basename(file, ".json")] = (await Bun.file(path.join(checkout, file)).json()).tags ?? [];
  }
  return groups;
}

// Since 1.65, Lucide metadata can inherit tags and categories with
// `$extends:<icon>`, and pull shared tags with `$group:<group>`. Expand them in
// place the way Lucide's build does, keeping the first occurrence of each value.
function resolveField(name, field, allMetadata, groups, stack = new Set()) {
  if (stack.has(name)) throw new Error(`Lucide metadata extends itself in a cycle: ${name}`);
  stack.add(name);
  const expanded = [];
  for (const value of allMetadata[name][field] ?? []) {
    if (typeof value === "string" && value.startsWith("$extends:")) {
      const parent = value.slice("$extends:".length);
      if (!allMetadata[parent]) throw new Error(`Lucide metadata for ${name} extends unknown icon ${parent}`);
      expanded.push(...resolveField(parent, field, allMetadata, groups, stack));
    } else if (typeof value === "string" && value.startsWith("$group:")) {
      const group = value.slice("$group:".length);
      if (field !== "tags" || !groups[group]) throw new Error(`Lucide metadata for ${name} uses unknown group ${group}`);
      expanded.push(...groups[group]);
    } else {
      expanded.push(value);
    }
  }
  stack.delete(name);
  return [...new Set(expanded)];
}

/**
 * Read canonical names, tags, categories, and deprecated aliases from a Lucide
 * release checkout. Only canonical names are published as icons; the deprecated
 * aliases feed the Figma maintenance plugin's rename tooling and the
 * `vadivam migrate-lucide` codemod, which renames alias imports.
 */
export async function readLucideCheckout(checkout) {
  const directory = path.resolve(checkout);
  const iconsDirectory = path.join(directory, "icons");
  const categoriesDirectory = path.join(directory, "categories");
  const canonicalNames = names(iconsDirectory, "svg");
  const nameSet = new Set(canonicalNames);

  const categories = {};
  for (const id of names(categoriesDirectory, "json")) {
    const { title, description } = await readJson(categoriesDirectory, id);
    if (typeof title !== "string" || title.length === 0) {
      throw new Error(`Lucide category has no title: ${id}.json`);
    }
    categories[id] = { title, ...(typeof description === "string" && { description }) };
  }

  const icons = Object.fromEntries(canonicalNames.map((name) => [name, { tags: [], categories: [] }]));
  const allMetadata = {};
  for (const name of names(iconsDirectory, "json")) {
    if (!nameSet.has(name)) throw new Error(`Lucide metadata has no matching SVG: ${name}.json`);
    allMetadata[name] = await readJson(iconsDirectory, name);
  }
  const groups = await readLucideGroups(directory);
  const deprecatedAliases = new Map();
  for (const [name, metadata] of Object.entries(allMetadata)) {
    const tags = resolveField(name, "tags", allMetadata, groups);
    const iconCategories = resolveField(name, "categories", allMetadata, groups);
    if (!validStrings(tags, 80)) throw new Error(`Lucide metadata has invalid tags: ${name}.json`);
    if (!validStrings(iconCategories, 80) || iconCategories.some((id) => !categories[id])) {
      throw new Error(`Lucide metadata has unknown categories: ${name}.json`);
    }
    icons[name] = {
      tags: [...new Set(tags.map((tag) => tag.trim().toLowerCase()))],
      categories: [...new Set(iconCategories)],
    };
    // Lucide also keeps a few live aliases, such as `bold` for `letter-b`.
    // Vadivam publishes canonical names only, so those rename the same way.
    for (const alias of metadata.aliases ?? []) {
      if (nameSet.has(alias.name)) {
        throw new Error(`Deprecated Lucide alias is also canonical: ${alias.name}`);
      }
      const previous = deprecatedAliases.get(alias.name);
      if (previous && previous !== name) {
        throw new Error(`Ambiguous deprecated Lucide alias: ${alias.name}`);
      }
      deprecatedAliases.set(alias.name, name);
    }
  }

  return { version: await checkoutVersion(directory), names: canonicalNames, categories, icons, deprecatedAliases };
}

/** Writes the tags and categories of the drawn icons, and every deprecated alias. */
export async function writeLucideMetadata(catalog) {
  const { version, categories, icons } = catalog;
  // Only drawn icons get an entry, so a Lucide release can be pinned before
  // every new name has a Vadivam drawing. Rerun after adding icons.
  const drawn = new Set(names(path.join(root, styles.outline.sourceDirectory), "svg"));
  // One line per icon keeps diffs reviewable when Lucide retags an icon.
  const iconLines = Object.keys(icons)
    .filter((name) => drawn.has(name))
    .sort()
    .map((name) => `    ${JSON.stringify(name)}: ${JSON.stringify(icons[name])}`);
  await Bun.write(
    lucideMetadataPath,
    `{\n  "lucideVersion": ${JSON.stringify(version)},\n  "categories": ${JSON.stringify(categories, null, 2).replaceAll("\n", "\n  ")},\n  "icons": {\n${iconLines.join(",\n")}\n  }\n}\n`,
  );
  await Bun.write(lucideAliasesPath, `${JSON.stringify(Object.fromEntries(lucideAliases(catalog)), null, 2)}\n`);
}

if (import.meta.main) {
  const checkout = process.argv[2];
  if (!checkout) throw new Error("Usage: bun run icons:metadata -- /path/to/lucide-checkout");
  const catalog = await readLucideCheckout(checkout);
  await writeLucideMetadata(catalog);
  console.log(
    `Wrote ${path.relative(root, lucideMetadataPath)} and ${path.relative(root, lucideAliasesPath)} for Lucide ${catalog.version}: ${catalog.names.length} icons, ${Object.keys(catalog.categories).length} categories`,
  );
}

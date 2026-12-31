import { createHash } from "node:crypto";

export const iconDataDir = "icon-data";

const hashedFile = (name, data) => {
  const contents = JSON.stringify(data);
  const hash = createHash("sha256").update(contents).digest("hex").slice(0, 10);
  return { path: `${iconDataDir}/${name}.${hash}.json`, contents };
};

// Every `--columns` in apps/docs/pages/icons/index.astro divides this, so chunks meet without a gap.
export const gridChunkSize = 120;

export function countByCategory(icons) {
  const counts = new Map();
  for (const icon of icons)
    for (const id of icon.categories) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

const solidPaths = (icons) =>
  Object.fromEntries(
    icons.map(({ name, solid }) => {
      if (!solid) throw new Error(`${name} has no solid twin`);
      return [name, solid.iconNode.map(([, attributes]) => attributes.d)];
    }),
  );

export function iconDataFiles(icons, categories) {
  const chunks = Array.from(
    { length: Math.ceil(icons.length / gridChunkSize) },
    (_, index) => {
      const members = icons.slice(
        index * gridChunkSize,
        (index + 1) * gridChunkSize,
      );
      return {
        icons: members,
        solid: hashedFile(`solid-${index}`, solidPaths(members)),
      };
    },
  );
  const counts = countByCategory(icons);
  const searchIndex = hashedFile("search", {
    categories: Object.fromEntries(
      categories.map(({ id, title }) => [id, title]),
    ),
    // The rarest category comes first, as it says the most about the icon.
    icons: icons.map((icon) => [
      icon.name,
      icon.tags,
      icon.categories
        .toSorted((left, right) => counts.get(left) - counts.get(right))
        .join(" "),
    ]),
  });
  return { searchIndex, chunks };
}

import { createHash } from "node:crypto";
import { layerText, styles } from "./icon-styles.mjs";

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

/** The styles a page loads on demand, as its tiles come drawn in outline. */
export const loadedStyles = Object.values(styles)
  .filter((style) => style.entryDirectory)
  .map(({ id }) => id);

const styleLayers = (icons, style) =>
  Object.fromEntries(
    icons.map((icon) => {
      if (!icon[style]) throw new Error(`${icon.name} has no ${style} twin`);
      return [
        icon.name,
        icon[style].iconNode.map(([, attributes]) => layerText(attributes)),
      ];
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
        files: Object.fromEntries(
          loadedStyles.map((style) => [
            style,
            hashedFile(`${style}-${index}`, styleLayers(members, style)),
          ]),
        ),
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

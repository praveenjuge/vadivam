import { createHash } from "node:crypto";

// Every column count in apps/docs/theme.css (5, 8, 10, 24) divides this.
export const gridChunkSize = 120;

export const iconDataDir = "icon-data";

const hashedFile = (name, data) => {
  const contents = JSON.stringify(data);
  const hash = createHash("sha256").update(contents).digest("hex").slice(0, 10);
  return { path: `${iconDataDir}/${name}.${hash}.json`, contents };
};

export function iconDataFiles(icons, categories) {
  const searchIndex = hashedFile("search", {
    categories: Object.fromEntries(
      categories.map(({ id, title }) => [id, title]),
    ),
    icons: icons.map((icon) => [
      icon.name,
      icon.tags,
      icon.categories.join(" "),
    ]),
  });
  const solidChunks = [];
  for (let start = 0; start < icons.length; start += gridChunkSize) {
    const chunk = icons.slice(start, start + gridChunkSize);
    solidChunks.push(
      hashedFile(
        `solid-${solidChunks.length}`,
        chunk.map((icon) => {
          if (!icon.solid) throw new Error(`${icon.name} has no solid twin`);
          return icon.solid.iconNode.map(([, attributes]) => attributes.d);
        }),
      ),
    );
  }
  return { searchIndex, solidChunks };
}

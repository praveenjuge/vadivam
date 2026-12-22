import path from "node:path";
import { $ } from "bun";
import { styles } from "../icon-styles.mjs";
import { iconCategories, sourceDirectory } from "../icon-source.mjs";
import { docsPublicDirectory } from "../lib/paths.mjs";
import { iconDataDir, iconDataFiles } from "../web-data.mjs";

// The docs site serves each style's SVGs under its source folder's name, plus
// the homepage's lazily loaded search index and solid path chunks.
export async function buildWebAssets(iconsByStyle) {
  for (const style of Object.values(styles)) {
    const directory = path.join(docsPublicDirectory, style.sourceDirectory);
    await $`rm -rf ${directory}`;
    for (const icon of iconsByStyle[style.id]) {
      await Bun.write(path.join(directory, icon.fileName), Bun.file(path.join(sourceDirectory(style), icon.fileName)));
    }
  }
  const dataDirectory = path.join(docsPublicDirectory, iconDataDir);
  await $`rm -rf ${dataDirectory}`;
  const solidByName = new Map(iconsByStyle.solid.map((icon) => [icon.name, icon]));
  const { searchIndex, solidChunks } = iconDataFiles(
    iconsByStyle.outline.map((icon) => ({ ...icon, solid: solidByName.get(icon.name) })),
    iconCategories,
  );
  for (const file of [searchIndex, ...solidChunks]) {
    await Bun.write(path.join(docsPublicDirectory, file.path), file.contents);
  }
}

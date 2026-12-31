import path from "node:path";
import { $ } from "bun";
import { styles } from "../icon-styles.mjs";
import { iconCategories, sourceDirectory } from "../icon-source.mjs";
import { docsPublicDirectory } from "../lib/paths.mjs";
import { iconDataDir, iconDataFiles, loadedStyles } from "../web-data.mjs";

export async function buildWebAssets(iconsByStyle) {
  for (const style of Object.values(styles)) {
    const directory = path.join(docsPublicDirectory, style.sourceDirectory);
    await $`rm -rf ${directory}`;
    for (const icon of iconsByStyle[style.id]) {
      await Bun.write(
        path.join(directory, icon.fileName),
        Bun.file(path.join(sourceDirectory(style), icon.fileName)),
      );
    }
  }
  const dataDirectory = path.join(docsPublicDirectory, iconDataDir);
  await $`rm -rf ${dataDirectory}`;
  const twins = loadedStyles.map((style) => [
    style,
    new Map(iconsByStyle[style].map((icon) => [icon.name, icon])),
  ]);
  const { searchIndex, chunks } = iconDataFiles(
    iconsByStyle.outline.map((icon) => ({
      ...icon,
      ...Object.fromEntries(
        twins.map(([style, byName]) => [style, byName.get(icon.name)]),
      ),
    })),
    iconCategories,
  );
  for (const file of [
    searchIndex,
    ...chunks.flatMap(({ files }) => Object.values(files)),
  ]) {
    await Bun.write(path.join(docsPublicDirectory, file.path), file.contents);
  }
}

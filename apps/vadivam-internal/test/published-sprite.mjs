import { spriteSource } from "../../../scripts/generators/static.mjs";
import { readIcons } from "../../../scripts/icon-source.mjs";
import { styles } from "../../../scripts/icon-styles.mjs";

export async function canonicalIcons(style) {
  return (await readIcons(styles[style])).map(({ name, svg }) => ({
    name,
    svg,
  }));
}

export async function publishedSprite(style) {
  return spriteSource(await readIcons(styles[style]), styles[style]);
}

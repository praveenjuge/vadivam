import { camelIconName } from "../../../../scripts/package-names.mjs";
import { pascalCase } from "../../../../scripts/icon-styles.mjs";
import type { IconStyle } from "./site";

/** Highlighted at build time, with placeholders where the picked icon's name goes. */
export type CardTemplates = Record<string, Record<IconStyle, string>>;

export const namePlaceholder = "__NAME__";
export const componentPlaceholder = "VadivamComponentName";
export const camelPlaceholder = camelIconName(componentPlaceholder);

export const shownTags = 8;

export function fillSnippet(template: string, name: string) {
  const component = pascalCase(name);
  return template
    .replaceAll(componentPlaceholder, component)
    .replaceAll(camelPlaceholder, camelIconName(component))
    .replaceAll(namePlaceholder, name);
}

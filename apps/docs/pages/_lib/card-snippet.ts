import { pascalCase, styles } from "../../../../scripts/icon-styles.mjs";
import { styleEntry } from "../../../../scripts/package-names.mjs";
import { targetsById } from "../../../../scripts/packages.mjs";
import type { IconStyle } from "./site";

export const cardTabs = [
  { id: "react", label: "React" },
  { id: "vue", label: "Vue" },
  { id: "svelte", label: "Svelte" },
  { id: "html", label: "HTML" },
];

export const shownTags = 8;

/** Shorter than the full component file on the icon's page, so every tab fits the card. */
export function cardSnippet(tab: string, name: string, style: IconStyle) {
  if (tab === "html") {
    const variant = style === "outline" ? "" : `\n  variant="${style}"`;
    return `<vadivam-icon\n  name="${name}"${variant}>\n</vadivam-icon>`;
  }
  const component = pascalCase(name);
  const from = styleEntry(targetsById[tab].packageName, styles[style]);
  const size = tab === "vue" ? ':size="24"' : "size={24}";
  return `import { ${component} }\n  from "${from}";\n\n<${component} ${size} />`;
}

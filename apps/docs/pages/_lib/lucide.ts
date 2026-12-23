import { icons } from "lucide";
import lucidePackage from "lucide/package.json";
import { rootTag, styles } from "../../../../scripts/icon-styles.mjs";
import { escapeHtml } from "./icon-tools";

export const lucideVersion: string = lucidePackage.version;

export function lucideSvg(componentName: string): string | null {
  const node = (icons as Record<string, [string, Record<string, unknown>][]>)[
    componentName
  ];
  if (!node) return null;
  const children = node
    .map(
      ([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs)
          .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
          .join(" ")}/>`,
    )
    .join("");
  return `${rootTag(styles.outline)}${children}</svg>`;
}

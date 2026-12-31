import {
  canvasSize,
  iconSvg,
  styleIds,
  styles,
} from "../../scripts/icon-styles.mjs";
import { siteUrl } from "../../scripts/packages.mjs";

export type IconStyle = keyof typeof styles;

export const iconStyles = styleIds as readonly IconStyle[];

export function isIconStyle(value: unknown): value is IconStyle {
  return (iconStyles as readonly unknown[]).includes(value);
}

export interface CatalogIcon {
  name: string;
  tags: readonly string[];
  categories: readonly string[];
  bodies: Readonly<Record<IconStyle, string>>;
}

export function catalogSvg(icon: CatalogIcon, style: IconStyle): string {
  return iconSvg(styles[style], icon.bodies[style]);
}

/** The layer to recolor or fade on its own in a duotone icon. */
export const secondToneLayer = "Second tone";

export function importIcon(icon: CatalogIcon, style: IconStyle): FrameNode {
  const frame = figma.createNodeFromSvg(catalogSvg(icon, style));
  // Only the second tone has an opacity, and it is always the first element.
  const layer = frame.children[0];
  if (layer && icon.bodies[style].includes(" opacity="))
    layer.name = secondToneLayer;
  return frame;
}

export function createIconComponent(
  icon: CatalogIcon,
  style: IconStyle,
  tag: (component: ComponentNode) => void,
): ComponentNode {
  const frame = importIcon(icon, style);
  try {
    const component = figma.createComponentFromNode(frame);
    tag(component);
    return component;
  } catch (error) {
    if (!frame.removed) frame.remove();
    throw error;
  }
}

export function swapArtwork(target: ChildrenMixin, source: FrameNode): void {
  const oldChildren = [...target.children];
  const moved: SceneNode[] = [];
  try {
    for (const child of [...source.children]) {
      target.appendChild(child);
      moved.push(child);
    }
  } catch (error) {
    for (const child of moved) source.appendChild(child);
    source.remove();
    throw error;
  }
  for (const child of oldChildren) child.remove();
  source.remove();
}

export function documentationLink(iconName?: string): DocumentationLink {
  return {
    uri: iconName
      ? `${siteUrl}/icons/${encodeURIComponent(iconName)}`
      : siteUrl,
  };
}

export const svgExportSettings: ExportSettingsSVG = {
  format: "SVG",
  suffix: "",
  contentsOnly: true,
  svgOutlineText: true,
  svgIdAttribute: false,
  svgSimplifyStroke: true,
  colorProfile: "DOCUMENT",
};

export function describeIconComponent(
  component: ComponentNode,
  icon: CatalogIcon,
  style: IconStyle,
): void {
  component.descriptionMarkdown = [
    `${canvasSize} px ${style} icon from Vadivam.`,
    icon.categories.length > 0
      ? `**Categories:** ${icon.categories.join(", ")}`
      : "",
    icon.tags.length > 0 ? `**Tags:** ${icon.tags.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  component.documentationLinks = [documentationLink(icon.name)];
  component.exportSettings = [svgExportSettings];
}

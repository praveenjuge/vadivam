import path from "node:path";
import { $ } from "bun";
import { isSecondTone, styleOf, styles } from "../icon-styles.mjs";
import { siteUrl } from "../packages.mjs";
import { shadcnItemUrl } from "../snippets.mjs";
import {
  defaultSize,
  defaultStrokeWidth,
  isLabelledSource,
  mergeClassesSource,
  paintBindings,
  rootAttributeMarkup,
  scaledStrokeWidthSource,
  styleLabel,
} from "./shared.mjs";

export const baseItemName = "vadivam-icon";
const registryName = "vadivam";
const author = `Praveen Juge <${siteUrl}>`;
const itemSchema = "https://ui.shadcn.com/schema/registry-item.json";
const registrySchema = "https://ui.shadcn.com/schema/registry.json";

function baseComponentSource(style) {
  const bindings = [
    ["width", "size"],
    ["height", "size"],
    ...paintBindings(style, {
      color: "color",
      strokeWidth: "strokeWidth",
      size: "size",
      absolute: "absoluteStrokeWidth",
    }),
  ];
  const helpers = [
    mergeClassesSource,
    isLabelledSource,
    ...(style.stroked ? [scaledStrokeWidthSource] : []),
  ]
    .map((source) => `${source({ typeScript: true })}\n`)
    .join("");
  return `import ${style.layered ? "" : "type "}* as React from "react";

export type VadivamIconProps = ${style.stroked ? `React.ComponentProps<"svg">` : `Omit<React.ComponentProps<"svg">, "strokeWidth">`} & {
  size?: number | string;
  color?: string;
${style.stroked ? "  strokeWidth?: number | string;\n  absoluteStrokeWidth?: boolean;\n" : ""}${style.layered ? "  secondaryColor?: string;\n  secondaryOpacity?: number | string;\n" : ""}  title?: string;
};

${helpers}
export function VadivamIcon({
  name,
  size = ${defaultSize},
  color = "currentColor",
${style.stroked ? `  strokeWidth = ${defaultStrokeWidth},\n  absoluteStrokeWidth = false,\n` : ""}${style.layered ? "  secondaryColor = color,\n  secondaryOpacity,\n  tone,\n" : ""}  title,
  className,
  children,
  ...props
}: VadivamIconProps & { name: string${style.layered ? "; tone?: React.ReactElement<React.SVGProps<SVGPathElement>>" : ""} }) {
  // Props passed as undefined, like aria-label={maybeLabel} with no label, don't label the icon.
  const labelled = isLabelled(title, Object.entries(props).flatMap(([key, value]) => (value == null ? [] : [key])));
  return (
    <svg
      ${rootAttributeMarkup(style, bindings, { camel: true, separator: "\n      " })}
      className={mergeClasses("vadivam", \`vadivam-\${name}\`, className)}
      aria-hidden={labelled ? undefined : true}
      role={title ? "img" : undefined}
      {...props}
    >
      {title ? <title>{title}</title> : null}
${style.layered ? `      {tone && React.cloneElement(tone, { [tone.props.fill ? "fill" : "stroke"]: secondaryColor, opacity: secondaryOpacity ?? tone.props.opacity })}\n` : ""}      {children}
    </svg>
  );
}
`;
}

function jsxElement([tag, attrs]) {
  const props = Object.entries(attrs)
    .map(([name, value]) => {
      const text = String(value);
      if (!/^[a-z][a-zA-Z0-9]*$/.test(name) || /["{}<>\\]/.test(text)) {
        throw new Error(
          `Unsafe ${tag} attribute for the shadcn registry: ${name}`,
        );
      }
      return ` ${name}="${text}"`;
    })
    .join("");
  return `<${tag}${props} />`;
}

function iconComponentSource(icon) {
  const { componentName, name } = icon;
  const tone = icon.iconNode.find(isSecondTone);
  const children = icon.iconNode
    .filter((node) => node !== tone)
    .map((node) => `      ${jsxElement(node)}`)
    .join("\n");
  return `import { VadivamIcon, type VadivamIconProps } from "./${baseItemName}";

export function ${componentName}(props: VadivamIconProps) {
  return (
    <VadivamIcon name="${name}"${tone ? ` tone={${jsxElement(tone)}}` : ""} {...props}>
${children}
    </VadivamIcon>
  );
}

export { ${componentName} as ${componentName}Icon };
export default ${componentName};
`;
}

function componentFile(name, content, style) {
  const folder = ["icons", style.entryDirectory].filter(Boolean).join("/");
  return {
    path: `registry/${folder}/${name}.tsx`,
    content,
    type: "registry:component",
    target: `@components/${folder}/${name}.tsx`,
  };
}

function baseItem(style) {
  return {
    $schema: itemSchema,
    name: baseItemName,
    type: "registry:component",
    title: "VadivamIcon",
    description: style.stroked
      ? `Shared base component for ${styleLabel(style)}Vadivam icons: size, color, strokeWidth, absoluteStrokeWidth, ${style.layered ? "secondaryColor, secondaryOpacity, " : ""}and title props on a 24px ${style.id} SVG.`
      : `Shared base component for ${style.id} Vadivam icons: size, color, and title props on a 24px filled SVG.`,
    author,
    docs: `Props and usage: ${siteUrl}/docs/shadcn`,
    files: [componentFile(baseItemName, baseComponentSource(style), style)],
  };
}

export function iconItem(icon, { baseUrl = siteUrl, style = "outline" } = {}) {
  const tags = icon.tags.length ? ` Tags: ${icon.tags.join(", ")}.` : "";
  return {
    $schema: itemSchema,
    name: icon.name,
    type: "registry:component",
    title: icon.componentName,
    description: `${icon.componentName} icon from Vadivam, a 24px ${style} icon set.${tags}`,
    author,
    registryDependencies: [shadcnItemUrl(baseItemName, baseUrl, style)],
    files: [
      componentFile(icon.name, iconComponentSource(icon), styleOf(style)),
    ],
    categories: icon.categories,
    meta: { tags: icon.tags, lucide: icon.name },
    docs: `Preview and other formats: ${siteUrl}/icons/${icon.name}`,
  };
}

export function registryItems(icons, options = {}) {
  for (const icon of icons) {
    if (icon.name === baseItemName || icon.name === "registry") {
      throw new Error(
        `Icon name collides with a shadcn registry file: ${icon.name}`,
      );
    }
  }
  return [
    baseItem(styleOf(options.style)),
    ...icons.map((icon) => iconItem(icon, options)),
  ];
}

/** The shadcn directory's rules want no file contents in the index. */
function registryIndex(items, style) {
  return {
    $schema: registrySchema,
    name: [registryName, style.entryDirectory].filter(Boolean).join("-"),
    homepage: siteUrl,
    items: items.map(({ $schema, files, ...item }) => ({
      ...item,
      files: files.map(({ content, ...file }) => file),
    })),
  };
}

export async function buildShadcnRegistry(iconsByStyle, outDir, options = {}) {
  for (const style of Object.values(styles)) {
    const icons = iconsByStyle[style.id];
    if (!icons?.length) continue;
    const directory = path.join(outDir, style.entryDirectory);
    const items = registryItems(icons, { ...options, style: style.id });
    await $`rm -rf ${directory}`;
    await Bun.write(
      path.join(directory, "registry.json"),
      `${JSON.stringify(registryIndex(items, style))}\n`,
    );
    for (const item of items) {
      await Bun.write(
        path.join(directory, `${item.name}.json`),
        `${JSON.stringify(item, null, 2)}\n`,
      );
    }
  }
}

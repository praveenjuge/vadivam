import path from "node:path";
import { $ } from "bun";
import { parsePath, serializePath } from "../icon-geometry.mjs";
import {
  canvasSize,
  isSecondTone,
  paintAttribute,
  rootAttributes,
  styles,
  svgElementTypes,
} from "../icon-styles.mjs";
import { runtimePolicySource } from "./runtime-policy.mjs";

export async function prepareDist(dist) {
  await $`rm -rf ${dist}`;
}

export async function write(dist, relativePath, contents) {
  const output = path.join(dist, relativePath);
  await Bun.write(output, contents);
}

export async function writeRuntimePolicy(dist) {
  await write(dist, "runtimePolicy.js", runtimePolicySource);
  await write(
    dist,
    "runtimePolicy.d.ts",
    `import type { IconNode } from "./types.js";\nexport declare function sanitizeIconNode(iconNode: unknown): IconNode;\nexport declare function sanitizePaint(value: unknown, fallback?: string): string | number;\nexport declare function sanitizeRootAttributes(attrs: unknown, allowEventFunctions?: boolean): Record<string, unknown>;\n`,
  );
}

export async function writeTrustedIconNodes(dist) {
  await write(
    dist,
    "trustedIconNodes.js",
    `// Icon nodes generated with the package. They passed the runtime policy when\n// the package was built, so Icon renders them without sanitizing them again.\nexport const trustedIconNodes = new WeakSet();\n`,
  );
  await write(
    dist,
    "trustedIconNodes.d.ts",
    `export declare const trustedIconNodes: WeakSet<object>;\n`,
  );
}

export const svgElementTypeSource = svgElementTypes
  .map((tag) => JSON.stringify(tag))
  .join(" | ");

export function camelCase(name) {
  return name.replace(/-([a-z0-9])/g, (_match, char) => char.toUpperCase());
}

const packageStyles = Object.fromEntries(
  Object.values(styles).map((style) => [
    style.id,
    { ...style, shared: style.entryDirectory ? "../" : "./" },
  ]),
);

export async function buildStyles(dist, iconsByStyle, buildEntry) {
  for (const [id, styleIcons] of Object.entries(iconsByStyle)) {
    if (!styleIcons?.length) continue;
    const style = packageStyles[id];
    await buildEntry(
      style.entryDirectory ? `${dist}/${style.entryDirectory}` : dist,
      styleIcons,
      style,
    );
  }
}

export const defaultSize = canvasSize;
export const defaultStrokeWidth = styles.outline.paint["stroke-width"];

export function paintBindings(style, { color, strokeWidth, size, absolute }) {
  const bindings = [[paintAttribute(style), color]];
  if (style.stroked)
    bindings.push([
      "stroke-width",
      `scaledStrokeWidth(${strokeWidth}, ${size}, ${absolute})`,
    ]);
  return bindings;
}

function propertyKey(name) {
  return /^[A-Za-z]+$/.test(name) ? name : JSON.stringify(name);
}

export function objectEntries(bindings, { camel = false } = {}) {
  return bindings
    .map(
      ([name, value]) =>
        `${propertyKey(camel ? camelCase(name) : name)}: ${value}`,
    )
    .join(", ");
}

export function rootAttributeMarkup(
  style,
  bindings,
  {
    camel = false,
    bind = (expression) => `{${expression}}`,
    separator = " ",
  } = {},
) {
  const bound = new Map(bindings);
  return Object.entries(rootAttributes(style))
    .map(
      ([name, value]) =>
        `${camel ? camelCase(name) : name}=${bound.has(name) ? bind(bound.get(name)) : JSON.stringify(String(value))}`,
    )
    .join(separator);
}

export function defaultAttributesSource(style, { camel = false } = {}) {
  const entries = Object.entries(rootAttributes(style)).map(([name, value]) => [
    name,
    JSON.stringify(value),
  ]);
  return `{ ${objectEntries(entries, { camel })} }`;
}

const secondToneTypes =
  "secondaryColor?: string; secondaryOpacity?: string | number;";

export function secondTonePropTypes(style) {
  return style.layered ? ` ${secondToneTypes}` : "";
}

export function stylePropTypes(style) {
  return `${style.stroked ? " strokeWidth?: string | number; absoluteStrokeWidth?: boolean;" : ""}${secondTonePropTypes(style)}`;
}

/** Context and provider types: one provider serves the icons of every style. */
export const contextPropTypes = `{ ${secondToneTypes} }`;

/** Doc comments name every style but outline. */
export function styleLabel(style) {
  return style.entryDirectory ? `${style.id} ` : "";
}

/**
 * Paints the second tone of an icon node. It follows the icon's own color
 * unless it gets one, because its currentColor would miss a color prop.
 */
export function withSecondToneSource({
  typeScript = false,
  paint = "sanitizePaint",
} = {}) {
  const [nodes, value, result] = typeScript
    ? [": IconNode", ": unknown", ": IconNode"]
    : ["", "", ""];
  return `function withSecondTone(iconNode${nodes}, color${value}, opacity${value})${result} { return color == null && opacity == null ? iconNode : iconNode.map(([tag, attrs, ...children]) => [tag, attrs.opacity === undefined ? attrs : { ...attrs, ...(color == null ? {} : { [attrs.fill === undefined ? "stroke" : "fill"]: ${paint ? `${paint}(color)` : "color"} }), ...(opacity == null ? {} : { opacity${typeScript ? ": opacity as string | number" : ""} }) }, ...children]${typeScript ? " as unknown as IconNode[number]" : ""}); }`;
}

export function mergeClassesSource({ typeScript = false } = {}) {
  const [values, result] = typeScript ? [": unknown[]", ": string"] : ["", ""];
  return `function mergeClasses(...values${values})${result} { return values.flatMap((value) => typeof value === "string" ? value.split(/\\s+/) : []).filter((value, index, all) => value && all.indexOf(value) === index).join(" "); }`;
}

export function isLabelledSource({ typeScript = false } = {}) {
  const [title, names, result] = typeScript
    ? [": unknown", ": string[]", ": boolean"]
    : ["", "", ""];
  return `function isLabelled(title${title}, attributeNames${names})${result} { return Boolean(title) || attributeNames.some((name) => name.startsWith("aria-") || name === "role" || name === "title"); }`;
}

export function scaledStrokeWidthSource({ typeScript = false } = {}) {
  const [value, absolute, result] = typeScript
    ? [": string | number", ": unknown", ": string | number"]
    : ["", "", ""];
  return `function scaledStrokeWidth(strokeWidth${value}, size${value}, absolute${absolute})${result} { const numericSize = Number(size); const numericStroke = Number(strokeWidth); return absolute && Number.isFinite(numericSize) && numericSize !== 0 && Number.isFinite(numericStroke) ? numericStroke * ${canvasSize} / numericSize : strokeWidth; }`;
}

export const iconAliases = Object.freeze([
  ["", ""],
  ["", "Icon"],
  ["Vadivam", ""],
]);

export function iconExportNames(componentName) {
  return iconAliases.map(
    ([prefix, suffix]) => `${prefix}${componentName}${suffix}`,
  );
}

export function iconNameType(icons) {
  return icons.map(({ name }) => JSON.stringify(name)).join(" | ");
}

export function iconNode(icon) {
  return JSON.stringify(icon.iconNode);
}

export function keyedIconNode(icon) {
  return JSON.stringify(
    icon.iconNode.map(([tag, attrs], index) => [
      tag,
      { ...attrs, key: `${tag}-${index}` },
    ]),
  );
}

const iconModule = (name, { prefix = "./icons/", extension = "js" } = {}) =>
  `${prefix}${name}${extension ? `.${extension}` : ""}`;

export function iconExports(icons, location, aliases = iconAliases) {
  return icons
    .map(
      ({ componentName, name }) =>
        `export { ${aliases.map(([prefix, suffix]) => `default as ${prefix}${componentName}${suffix}`).join(", ")} } from "${iconModule(name, location)}";`,
    )
    .join("\n");
}

export function iconImports(icons, location) {
  return icons
    .map(
      ({ componentName, name }) =>
        `import ${componentName} from "${iconModule(name, location)}";`,
    )
    .join("\n");
}

export function iconRegistryEntries(icons) {
  return icons.map(({ componentName }) => `  ${componentName}`).join(",\n");
}

export function iconRegistryTypes(icons, type) {
  return icons
    .map(({ componentName }) => `  readonly ${componentName}: ${type};`)
    .join("\n");
}

export function dynamicEntries(icons, location) {
  return icons
    .map(
      ({ name }) =>
        `  ${JSON.stringify(name)}: () => import("${iconModule(name, location)}")`,
    )
    .join(",\n");
}

export function dynamicTypes(icons, moduleType = "DynamicIconModule") {
  return icons
    .map(
      ({ name }) =>
        `  readonly ${JSON.stringify(name)}: () => Promise<${moduleType}>;`,
    )
    .join("\n");
}

export const dynamicExports = Object.freeze([
  "DynamicIcon",
  "DynamicIconProps",
  "dynamicIconImports",
  "iconNames",
]);

export function dynamicDeclarations({ imports = "", fallback, declaration }) {
  return `${imports}import type { IconName, VadivamProps } from "./types.js";\nexport interface DynamicIconProps extends VadivamProps { name: IconName; fallback?: ${fallback}; }\n${declaration}\nexport { default as dynamicIconImports, iconNames } from "./dynamicIconImports.js";\nexport default DynamicIcon;\n`;
}

export function exportsSource(list, { declarations = false } = {}) {
  const lines = list.flatMap((item) => {
    if (item.icons)
      return [iconExports(item.icons, item.location, item.aliases)];
    if (item.values)
      return [`export { ${item.values.join(", ")} } from "${item.from}";`];
    return declarations
      ? [`export type { ${item.types.join(", ")} } from "${item.from}";`]
      : [];
  });
  return `${lines.join("\n")}\n`;
}

export async function writeExports(dist, name, list) {
  await write(dist, `${name}.js`, exportsSource(list));
  await write(
    dist,
    `${name}.d.ts`,
    exportsSource(list, { declarations: true }),
  );
}

export function exportedNames(list) {
  return list
    .flatMap((item) => item.values ?? item.types ?? [])
    .map((entry) => entry.split(" as ").pop());
}

export function round(value) {
  const rounded = Math.round(value * 1e4) / 1e4;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function iconSubpaths(icon) {
  return icon.iconNode.flatMap(([tag, attrs]) => {
    if (tag !== "path")
      throw new Error(
        `${icon.name}: native packages support <path> only, found <${tag}>`,
      );
    return parsePath(attrs.d);
  });
}

export function iconPathData(icon) {
  return serializePath(iconSubpaths(icon));
}

/** An icon's lines or shapes, and the second tone drawn under them, if any. */
export function iconLayers(icon) {
  const tone = icon.iconNode.find(isSecondTone);
  if (!tone) return { main: icon };
  const [, { fill, opacity }] = tone;
  return {
    main: { ...icon, iconNode: icon.iconNode.filter((node) => node !== tone) },
    tone: {
      icon: { ...icon, iconNode: [tone] },
      filled: fill !== undefined,
      opacity: Number(opacity),
    },
  };
}

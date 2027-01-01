import path from "node:path";
import { $ } from "bun";
import {
  entryPath,
  pascalCase,
  rootTag,
  styleIds,
  styles,
} from "../icon-styles.mjs";
import {
  iconCategories,
  lucideAliasesFor,
  sourceDirectory,
} from "../icon-source.mjs";
import { root } from "../lib/paths.mjs";
import { siteUrl, targets, targetsById } from "../packages.mjs";
import { buildElements } from "./elements.mjs";
import { runtimePolicyRecursiveSource } from "./runtime-policy.mjs";
import {
  buildStyles,
  defaultAttributesSource,
  exportedNames,
  iconImports,
  iconNameType,
  iconNode,
  iconRegistryEntries,
  iconRegistryTypes,
  isLabelledSource,
  mergeClassesSource,
  prepareDist,
  styleLabel,
  svgElementTypeSource,
  withSecondToneSource,
  writeExports,
} from "./shared.mjs";
import { buildStaticAssets } from "./static.mjs";

export const iconExportAliases = [["", ""]];

const indexExports = (icons, style) => [
  { from: "./createElement.js", values: ["createElement"] },
  { from: "./createIcons.js", values: ["createIcons"] },
  { from: "./iconNodes.js", values: ["icons"] },
  ...(style.entryDirectory
    ? []
    : [
        {
          from: "./manifest.js",
          values: [
            "icons as manifest",
            "iconNames",
            "iconsByName",
            "categories",
            "styles",
          ],
        },
      ]),
  { icons, aliases: iconExportAliases },
  { from: "./createIcons.js", types: ["CreateIconsOptions"] },
  ...(style.entryDirectory
    ? []
    : [
        {
          from: "./manifest.js",
          types: [
            "IconCategoryId",
            "VadivamIconCategory",
            "VadivamIconMetadata",
            "VadivamIconStyle",
            "VadivamIconStyleId",
          ],
        },
      ]),
  {
    from: `${style.shared}types.js`,
    types: ["IconName", "IconNode", "Icons", "SVGElementType", "SVGProps"],
  },
];

export const apiExports = exportedNames(
  indexExports([], { shared: "./", entryDirectory: "" }),
);

const skillFile = "apps/docs/skills/vadivam-icons/SKILL.md";

export const buildInputs = [skillFile];

function packageExportsSource(packageApis) {
  const byLucideName = (field) => Object.fromEntries(targets.flatMap(field));
  const constants = {
    packageExports: Object.fromEntries(
      Object.entries(packageApis).map(([id, api]) => [
        targetsById[id].packageName,
        api,
      ]),
    ),
    lucidePackages: byLucideName(({ lucide = [], packageName }) =>
      lucide.map((name) => [name, packageName]),
    ),
    manualLucidePackages: byLucideName(({ lucideManual = {} }) =>
      Object.entries(lucideManual),
    ),
    siteUrl,
  };
  return `// Generated with each package: its non-icon exports and the aliases ([prefix, suffix]) each icon is exported under,\n// the Lucide packages it replaces, and the ones that need a hand migration.\n${Object.entries(
    constants,
  )
    .map(
      ([name, value]) =>
        `export const ${name} = ${JSON.stringify(value, null, 2)};\n`,
    )
    .join("")}`;
}

export async function build({ iconsByStyle, directory, packageApis }) {
  const icons = iconsByStyle.outline;
  const dist = path.join(directory, "dist");
  await prepareDist(dist);
  await Bun.write(
    path.join(dist, "types.d.ts"),
    `export type SVGElementType = ${svgElementTypeSource};\nexport type SVGProps = Record<string, string | number | boolean | undefined>;\nexport type IconNode = readonly [tag: SVGElementType, attrs: SVGProps, children?: IconNode][];\nexport type Icons = Record<string, IconNode>;\nexport type IconName = ${iconNameType(icons)};\n`,
  );
  await Bun.write(
    path.join(dist, "runtimePolicy.js"),
    runtimePolicyRecursiveSource,
  );
  await buildStyles(dist, iconsByStyle, (entry, styleIcons, style) =>
    buildEntry(entry, styleIcons, style, dist),
  );
  await buildElements(dist, iconsByStyle);
  await writeManifest(dist, iconsByStyle);
  await Bun.write(
    path.join(dist, "package-exports.js"),
    packageExportsSource(packageApis),
  );
  for (const file of ["cli.js", "migrate-lucide.js"]) {
    await Bun.write(
      path.join(dist, file),
      Bun.file(path.join(directory, "src", file)),
    );
  }
  await $`chmod 755 ${path.join(dist, "cli.js")}`;
  await Bun.write(
    path.join(dist, "lucide-aliases.js"),
    lucideAliasesSource(
      await lucideAliasesFor(icons.map((icon) => icon.name)),
      icons,
    ),
  );
  const skills = path.join(directory, "skills");
  await $`rm -rf ${skills}`;
  await Bun.write(
    path.join(skills, "vadivam-icons/SKILL.md"),
    Bun.file(path.join(root, skillFile)),
  );
}

function lucideAliasesSource(aliases, icons) {
  const componentNames = new Map(
    icons.map((icon) => [icon.name, icon.componentName]),
  );
  const componentAliases = Object.fromEntries(
    Object.entries(aliases).map(([alias, name]) => [
      pascalCase(alias),
      componentNames.get(name),
    ]),
  );
  return `// Deprecated Lucide names and the canonical icon each one now points to.\nexport const lucideAliases = ${JSON.stringify(aliases)};\nexport const lucideComponentAliases = ${JSON.stringify(componentAliases)};\n`;
}

async function writeManifest(dist, iconsByStyle) {
  const twinStyles = Object.values(styles).filter(
    (style) => style.entryDirectory,
  );
  const nodes = (style) =>
    Object.fromEntries(
      iconsByStyle[style.id].map(({ name, iconNode }) => [name, iconNode]),
    );
  const twins = twinStyles.map((style) => [style, nodes(style)]);
  const data = iconsByStyle.outline.map(
    ({ name, componentName, tags, categories, iconNode }) => [
      name,
      componentName,
      tags,
      categories,
      iconNode,
      ...twins.map(([, byName]) => byName[name]),
    ],
  );
  const svgSource = (style, node) =>
    `svg(${JSON.stringify(rootTag(style))}, ${node})`;
  await Bun.write(
    path.join(dist, "names.js"),
    `export const iconNames = ${JSON.stringify(data.map(([name]) => name))};\n`,
  );
  await Bun.write(
    path.join(dist, "manifest.js"),
    `export { iconNames } from "./names.js";

const data = ${JSON.stringify(data)};

const svg = (root, node) =>
  root + "\\n" + node.map(([tag, attrs]) => "<" + tag + " " + Object.entries(attrs).map(([name, value]) => name + '="' + value + '"').join(" ") + "/>").join("") + "\\n</svg>\\n";

export const icons = /* @__PURE__ */ data.map(([name, componentName, tags, categories, iconNode, ${twinStyles.map(({ id }) => id).join(", ")}]) => ({
  name,
  componentName,
  fileName: name + ".svg",
  svgPath: "${styles.outline.sourceDirectory}/" + name + ".svg",
  tags,
  categories,
  svg: ${svgSource(styles.outline, "iconNode")},
  iconNode,
${twinStyles.map((style) => `  ${style.id}: { svgPath: "${entryPath(style, "icons")}/" + name + ".svg", svg: ${svgSource(style, style.id)}, iconNode: ${style.id} },\n`).join("")}}));
export const iconsByName = /* @__PURE__ */ (() => Object.fromEntries(icons.map((icon) => [icon.name, icon])))();
export const categories = ${JSON.stringify(iconCategories)};
export const styles = ${JSON.stringify(styleIds)};
export default icons;
`,
  );
  await Bun.write(
    path.join(dist, "manifest.d.ts"),
    `import type { IconName, IconNode } from "./types.js";\nexport interface VadivamIconStyle {\n  svgPath: ${twinStyles.map((style) => `\`${entryPath(style, "icons")}/${"${IconName}"}.svg\``).join(" | ")};\n  svg: string;\n  iconNode: IconNode;\n}\nexport interface VadivamIconMetadata {\n  name: IconName;\n  componentName: string;\n  fileName: \`${"${IconName}"}.svg\`;\n  svgPath: \`${styles.outline.sourceDirectory}/${"${IconName}"}.svg\`;\n  /** Search terms from Lucide's metadata for this icon. */\n  tags: readonly string[];\n  /** Ids from \`categories\`. */\n  categories: readonly IconCategoryId[];\n  svg: string;\n  iconNode: IconNode;\n${twinStyles.map((style) => `  /** The ${style.id} twin, drawn under the same name. */\n  ${style.id}?: VadivamIconStyle;\n`).join("")}}\nexport type IconCategoryId = ${iconCategories.map((category) => JSON.stringify(category.id)).join(" | ")};\nexport interface VadivamIconCategory {\n  id: IconCategoryId;\n  title: string;\n  description?: string;\n}\nexport type VadivamIconStyleId = ${styleIds.map((id) => JSON.stringify(id)).join(" | ")};\nexport declare const icons: readonly VadivamIconMetadata[];\nexport declare const iconNames: readonly IconName[];\nexport declare const iconsByName: Record<IconName, VadivamIconMetadata>;\nexport declare const categories: readonly VadivamIconCategory[];\n/** The styles every icon is drawn in. */\nexport declare const styles: readonly VadivamIconStyleId[];\nexport default icons;\n`,
  );
}

async function buildEntry(dist, icons, style, packageDist) {
  const { shared } = style;
  for (const icon of icons) {
    await Bun.write(
      path.join(dist, "icons", icon.fileName),
      Bun.file(path.join(sourceDirectory(style), icon.fileName)),
    );
    await Bun.write(
      path.join(dist, "icons", `${icon.name}.js`),
      `const ${icon.componentName} = ${iconNode(icon)};\nexport default ${icon.componentName};\n`,
    );
    await Bun.write(
      path.join(dist, "icons", `${icon.name}.d.ts`),
      `import type { IconNode } from "../${shared === "./" ? "" : "../"}types.js";\n/** @name ${icon.name}\n * @description Vadivam ${styleLabel(style)}SVG icon node.\n * @see ${siteUrl}/icons/${icon.name}\n */\ndeclare const ${icon.componentName}: IconNode;\nexport default ${icon.componentName};\n`,
    );
  }
  await Bun.write(
    path.join(dist, "defaultAttributes.js"),
    `const defaultAttributes = ${defaultAttributesSource(style)};\nexport default defaultAttributes;\n`,
  );
  await Bun.write(
    path.join(dist, "createElement.js"),
    `import defaultAttributes from "./defaultAttributes.js";\nimport { sanitizeIconNode, ${style.layered ? "sanitizePaint, " : ""}sanitizeRootAttributes } from "${shared}runtimePolicy.js";\n\n${style.layered ? `${withSecondToneSource()}\n` : ""}function createSvgElement(document, [tag, attrs, children]) {\n  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);\n  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value));\n  for (const child of children ?? []) element.appendChild(createSvgElement(document, child));\n  return element;\n}\n\nexport function createElement(iconNode, customAttrs = {}) {\n  if (typeof document === "undefined") throw new Error("createElement() only works in a browser environment.");\n${style.layered ? `  const { "secondary-color": color = customAttrs.stroke, "secondary-opacity": opacity, ...attrs } = customAttrs;\n` : ""}  return createSvgElement(document, ["svg", { ...defaultAttributes, ...sanitizeRootAttributes(${style.layered ? "attrs" : "customAttrs"}) }, ${style.layered ? "withSecondTone(sanitizeIconNode(iconNode), color, opacity)" : "sanitizeIconNode(iconNode)"}]);\n}\nexport default createElement;\n`,
  );
  await Bun.write(
    path.join(dist, "createElement.d.ts"),
    `import type { IconNode, SVGProps } from "${shared}types.js";\nexport declare function createElement(iconNode: IconNode, customAttrs?: SVGProps): SVGElement;\nexport default createElement;\n`,
  );
  await Bun.write(
    path.join(dist, "iconNodes.js"),
    `${iconImports(icons)}\n\nexport const icons = {\n${iconRegistryEntries(icons)}\n};\nexport default icons;\n`,
  );
  await Bun.write(
    path.join(dist, "iconNodes.d.ts"),
    `import type { IconNode } from "${shared}types.js";\nexport declare const icons: {\n${iconRegistryTypes(icons, "IconNode")}\n};\nexport default icons;\n`,
  );
  await Bun.write(
    path.join(dist, "createIcons.js"),
    `import createElement from "./createElement.js";
import defaultAttributes from "./defaultAttributes.js";
import { sanitizeRootAttributes } from "${shared}runtimePolicy.js";

function attributes(element) {
  return Object.fromEntries(Array.from(element.attributes, ({ name, value }) => [name, value]));
}
${mergeClassesSource()}
${isLabelledSource()}
function replaceElement(element, { nameAttr, icons, attrs }) {
  const name = element.getAttribute(nameAttr);
  if (!name) return;
  const componentName = name.split("-").filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join("");
  const iconNode = icons[componentName];
  if (!iconNode) {
    console.warn(\`\${element.outerHTML} icon name was not found in the provided icons object.\`);
    return;
  }
  const elementAttrs = attributes(element);
  const iconAttrs = { ...defaultAttributes, [nameAttr]: name, ...(isLabelled(null, Object.keys(sanitizeRootAttributes({ ...attrs, ...elementAttrs }))) ? {} : { "aria-hidden": "true" }), ...attrs, ...elementAttrs };
  iconAttrs.class = mergeClasses("vadivam", \`vadivam-\${name}\`, elementAttrs.class, ...[attrs.class].flat());
  element.parentNode?.replaceChild(createElement(iconNode, iconAttrs), element);
}

export function createIcons({ icons = {}, nameAttr = "data-vadivam", attrs = {}, root = globalThis.document, inTemplates = false } = {}) {
  if (!Object.keys(icons).length) throw new Error("Please provide an icons object to createIcons().");
  if (!root) throw new Error("createIcons() only works in a browser environment.");
  if (!/^[A-Za-z_:][A-Za-z0-9_.:-]*$/.test(nameAttr)) throw new Error("createIcons() received an invalid nameAttr.");
  // A valid attribute name may hold "." or ":", which a selector must escape.
  for (const element of root.querySelectorAll(\`[\${nameAttr.replace(/[.:]/g, "\\\\$&")}]\`)) replaceElement(element, { nameAttr, icons, attrs });
  if (inTemplates) {
    for (const template of root.querySelectorAll("template")) createIcons({ icons, nameAttr, attrs, root: template.content, inTemplates });
  }
}
export default createIcons;
`,
  );
  await Bun.write(
    path.join(dist, "createIcons.d.ts"),
    `import type { Icons, SVGProps } from "${shared}types.js";\nexport interface CreateIconsOptions {\n  icons?: Icons;\n  nameAttr?: string;\n  attrs?: SVGProps;\n  root?: Element | Document | DocumentFragment;\n  inTemplates?: boolean;\n}\nexport declare function createIcons(options?: CreateIconsOptions): void;\nexport default createIcons;\n`,
  );
  await writeExports(dist, "index", indexExports(icons, style));
  await buildStaticAssets(icons, {
    iconsDirectory: sourceDirectory(style),
    outputDirectory: dist,
    fontDirectory: path.join(packageDist, "font"),
    style: styles[style.id],
  });
}

import path from "node:path";
import { $ } from "bun";
import { styles } from "../icon-styles.mjs";
import { root } from "../lib/paths.mjs";
import { angularSelectorPrefix } from "../package-names.mjs";
import { runtimePolicyTypeScriptSource } from "./runtime-policy.mjs";
import {
  defaultAttributesSource,
  defaultSize,
  defaultStrokeWidth,
  dynamicEntries,
  iconAliases,
  iconExportNames,
  iconNameType,
  iconNode,
  isLabelledSource,
  objectEntries,
  paintBindings,
  scaledStrokeWidthSource,
  svgElementTypeSource,
  withSecondToneSource,
  write,
} from "./shared.mjs";

function entryOf(style) {
  const primary = !style.entryDirectory;
  return {
    base: style.layered ? "VadivamDuotoneIconBase" : "VadivamIconBase",
    source: primary ? "src" : style.entryDirectory,
    selector: angularSelectorPrefix(style),
    core: primary || style.layered ? "./core" : "vadivam-angular",
    iconCore: primary || style.layered ? "../core" : "vadivam-angular",
    bundle: primary
      ? "vadivam-angular"
      : `vadivam-angular-${style.entryDirectory}`,
    overrides: style.stroked ? "" : "protected override stroked = false; ",
  };
}

export const apiExports = [
  "IconNode",
  "SVGElementType",
  "VadivamIconData",
  "VadivamConfig",
  "VadivamSecondTone",
  "IconName",
  "VADIVAM_CONFIG",
  "provideVadivamConfig",
  "createVadivamIcon",
  "VadivamIconBase",
  "Icon",
  "icons",
  "DynamicIconModule",
  "dynamicIconImports",
  "iconNames",
  "DynamicIcon",
];
export const iconExportAliases = [...iconAliases, ["", "Node"]];
const iconExportsOf = (componentName) =>
  iconExportAliases.map(
    ([prefix, suffix]) => `${prefix}${componentName}${suffix}`,
  );

export async function build({ iconsByStyle, directory }) {
  const generated = path.join(directory, ".generated");
  const dist = path.join(directory, "dist");
  const manifest = await Bun.file(path.join(directory, "package.json")).json();
  await $`rm -rf ${generated}`;
  await $`rm -rf ${dist}`;
  await write(
    generated,
    "package.json",
    `${JSON.stringify(
      {
        name: manifest.name,
        version: "0.0.0",
        peerDependencies: manifest.peerDependencies,
        dependencies: manifest.dependencies,
      },
      null,
      2,
    )}\n`,
  );
  await write(
    generated,
    "ng-package.json",
    `${JSON.stringify(
      {
        $schema: "../../../node_modules/ng-packagr/ng-package.schema.json",
        dest: "../dist",
        lib: { entryFile: "src/public-api.ts" },
      },
      null,
      2,
    )}\n`,
  );
  await write(
    generated,
    "src/runtime-policy.ts",
    `export type SVGElementType = ${svgElementTypeSource};\nexport type IconNode = readonly [tag: SVGElementType, attrs: Record<string, string | number | boolean>][];\n${runtimePolicyTypeScriptSource}`,
  );
  for (const style of Object.values(styles)) {
    if (iconsByStyle[style.id].length)
      await writeEntry(
        path.join(generated, entryOf(style).source),
        iconsByStyle[style.id],
        style,
        iconsByStyle.outline,
      );
  }
  await $`bun x ng-packagr -p ${path.join(generated, "ng-package.json")}`.cwd(
    root,
  );
  // Source maps would be 14 MB, over 40% of the package, for generated code.
  for (const map of new Bun.Glob("**/*.map").scanSync(dist)) {
    await $`rm ${path.join(dist, map)}`;
    const bundle = Bun.file(path.join(dist, map.replace(/\.map$/, "")));
    const source = await bundle.text();
    await bundle.write(source.replace(/\n\/\/# sourceMappingURL=.*\s*$/, "\n"));
  }
  // ng-packagr writes package.json files that the root exports map replaces.
  await $`rm -rf ${path.join(dist, "package.json")}`;
  await $`rm -rf ${path.join(dist, ".npmignore")}`;
  for (const style of Object.values(styles)) {
    const { bundle } = entryOf(style);
    const up = style.entryDirectory ? "../../" : "../";
    if (style.entryDirectory)
      await $`rm -rf ${path.join(dist, style.entryDirectory, "package.json")}`;
    for (const { componentName, name } of iconsByStyle[style.id]) {
      const names = `${componentName} as default, ${iconExportNames(componentName).join(", ")}, ${componentName}Node as __iconNode`;
      const subpath = path.join(style.entryDirectory, "icons", name);
      await write(
        dist,
        `${subpath}.js`,
        `export { ${names} } from "${up}fesm2022/${bundle}.mjs";\n`,
      );
      await write(
        dist,
        `${subpath}.d.ts`,
        `export { ${names} } from "${up}types/${bundle}.d.ts";\n`,
      );
    }
  }
}

async function writeEntry(directory, icons, style, outlineIcons) {
  const { base, selector, core, iconCore, overrides } = entryOf(style);
  if (style.entryDirectory) {
    await write(
      directory,
      "ng-package.json",
      `${JSON.stringify({ lib: { entryFile: "public-api.ts" } }, null, 2)}\n`,
    );
    await write(
      directory,
      "core.ts",
      `import { Directive, effect, input } from "@angular/core";\nimport { VadivamIconBase } from "vadivam-angular";${style.layered ? `\nimport type { VadivamSecondTone } from "vadivam-angular";` : ""}\nimport type { IconNode, VadivamIconData } from "vadivam-angular";\nexport { VADIVAM_CONFIG, createVadivamIcon, provideVadivamConfig } from "vadivam-angular";\nexport type { IconName, IconNode, SVGElementType, VadivamConfig, VadivamIconData } from "vadivam-angular";\n${style.layered ? duotoneBaseSource : ""}${iconDirective(style)}`,
    );
  } else {
    await write(
      directory,
      "core.ts",
      `${baseSource(outlineIcons)}${iconDirective(style)}`,
    );
  }
  const publicExports = [];
  for (const icon of icons) {
    const [componentName, ...aliases] = iconExportNames(icon.componentName);
    await write(
      directory,
      `icons/${icon.name}.ts`,
      `import { Directive } from "@angular/core";\nimport { IconNode, ${base} } from "${iconCore}";\nexport const __iconNode: IconNode = ${iconNode(icon)};\nexport const ${componentName}Node = __iconNode;\n@Directive({ selector: "svg[${selector}${componentName}]", standalone: true })\nexport class ${componentName} extends ${base} { ${overrides}protected override defaultName = "${icon.name}"; protected override defaultIconNode = __iconNode; }\nexport { ${aliases.map((alias) => `${componentName} as ${alias}`).join(", ")} };\nexport default ${componentName};\n`,
    );
    publicExports.push(
      `export { ${iconExportsOf(componentName).join(", ")} } from "./icons/${icon.name}";`,
    );
  }
  const iconImports = icons
    .map(
      ({ componentName, name }) =>
        `import { ${componentName}Node } from "./icons/${name}";`,
    )
    .join("\n");
  const iconData = icons
    .map(
      ({ componentName, name }) =>
        `  ${componentName}: createVadivamIcon("${name}", ${componentName}Node)`,
    )
    .join(",\n");
  await write(
    directory,
    "registry.ts",
    `import { createVadivamIcon } from "${core}";\n${iconImports}\nexport const icons = {\n${iconData}\n} as const;\nexport default icons;\n`,
  );
  await write(
    directory,
    "dynamic.ts",
    `import { Directive, effect, input } from "@angular/core";\nimport { IconName, IconNode, ${base} } from "${core}";\nexport interface DynamicIconModule { __iconNode: IconNode; }\nexport const dynamicIconImports: { readonly [K in IconName]: () => Promise<DynamicIconModule> } = {\n${dynamicEntries(icons, { extension: "" })}\n};\nexport const iconNames = Object.keys(dynamicIconImports) as IconName[];\n@Directive({ selector: "svg[${selector}DynamicIcon]", standalone: true })\nexport class DynamicIcon extends ${base} {\n  ${overrides ? `${overrides.trim()}\n  ` : ""}readonly fallback = input<IconNode>([]);\n  readonly dynamicName = input.required<IconName | string>({ alias: "${selector}DynamicIcon" });\n  private request = 0;\n  constructor() { super(); effect(() => { const name = this.dynamicName(); const fallback = this.fallback(); const id = ++this.request; this.setRuntimeIcon(name, fallback); const importer = Object.prototype.hasOwnProperty.call(dynamicIconImports, name) ? dynamicIconImports[name as IconName] : undefined; if (importer) importer().then((module) => { if (this.request === id) this.setRuntimeIcon(name, module.__iconNode); }, () => { if (this.request === id) this.setRuntimeIcon(name, fallback); }); }); }\n}\n`,
  );
  await write(
    directory,
    "public-api.ts",
    `export * from "./core";\nexport * from "./registry";\nexport * from "./dynamic";\n${publicExports.join("\n")}\n`,
  );
}

const duotoneBaseSource = `@Directive({ standalone: true })\nexport abstract class VadivamDuotoneIconBase extends VadivamIconBase {\n  /** Paints the second tone. Defaults to the icon's color. */\n  readonly secondaryColor = input<string>();\n  /** Opacity of the second tone, from 0 to 1. */\n  readonly secondaryOpacity = input<string | number>();\n  protected override secondTone(): VadivamSecondTone { return { color: this.secondaryColor() ?? this.config.secondaryColor ?? this.color() ?? this.config.color, opacity: this.secondaryOpacity() ?? this.config.secondaryOpacity }; }\n}\n`;

function iconDirective(style) {
  const { base, selector, overrides } = entryOf(style);
  return `@Directive({ selector: "svg[${selector}Icon]", standalone: true })\nexport class Icon extends ${base} {\n  ${overrides ? `${overrides.trim()}\n  ` : ""}readonly definition = input<VadivamIconData | IconNode | null>(null, { alias: "${selector}Icon" });\n  constructor() { super(); effect(() => { const value = this.definition(); if (Array.isArray(value)) this.setRuntimeIcon("", value as IconNode); else if (value && "name" in value) this.setRuntimeIcon(value.name, value.iconNode); }); }\n}\n`;
}

function baseSource(icons) {
  const attributes = (style) =>
    `{ ...${style.stroked ? "strokedAttributes" : "filledAttributes"}, width: size, height: size, ${objectEntries(paintBindings(style, { color: "paint", strokeWidth: "stroke", size: "size", absolute: "absolute" }))} }`;
  return `import { Directive, ElementRef, effect, inject, InjectionToken, input, Provider, Renderer2 } from "@angular/core";\nimport { sanitizeIconNode, sanitizePaint } from "./runtime-policy";\nimport type { IconNode, SVGElementType } from "./runtime-policy";\nexport type { IconNode, SVGElementType } from "./runtime-policy";\nexport interface VadivamIconData { name: string; iconNode: IconNode; }\nexport interface VadivamConfig { size?: string | number; color?: string; strokeWidth?: string | number; absoluteStrokeWidth?: boolean; secondaryColor?: string; secondaryOpacity?: string | number; class?: string; }\nexport interface VadivamSecondTone { color?: string; opacity?: string | number; }\nexport type IconName = ${iconNameType(icons)};\nexport const VADIVAM_CONFIG = new InjectionToken<VadivamConfig>("vadivam-icons", { factory: () => ({}) });\nexport function provideVadivamConfig(config: VadivamConfig): Provider { return { provide: VADIVAM_CONFIG, useValue: Object.freeze({ ...config }) }; }\nexport function createVadivamIcon(name: string, iconNode: IconNode): VadivamIconData { return Object.freeze({ name, iconNode }); }\nconst defaults = { size: ${defaultSize}, color: "currentColor", strokeWidth: ${defaultStrokeWidth} };\nconst strokedAttributes = ${defaultAttributesSource(styles.outline)};\nconst filledAttributes = ${defaultAttributesSource(styles.solid)};\n${isLabelledSource({ typeScript: true })}\n${scaledStrokeWidthSource({ typeScript: true })}\n${withSecondToneSource({ typeScript: true })}\n@Directive({ standalone: true })\nexport abstract class VadivamIconBase {\n  protected defaultName = "";\n  protected defaultIconNode: IconNode = [];\n  /** Outline icons paint a stroke; solid icons override this to paint a fill. */\n  protected stroked = true;\n  /** Paint of the second tone, which duotone icons take from their inputs. */\n  protected secondTone(): VadivamSecondTone { return {}; }\n  readonly name = input<string>();\n  readonly iconNode = input<IconNode>();\n  readonly size = input<string | number>();\n  readonly color = input<string>();\n  readonly strokeWidth = input<string | number>();\n  readonly absoluteStrokeWidth = input<boolean | string>();\n  readonly title = input<string>();\n  protected readonly element = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement;\n  protected readonly renderer = inject(Renderer2);\n  protected readonly config = inject(VADIVAM_CONFIG);\n  private runtimeName?: string;\n  private runtimeIconNode?: IconNode;\n  private rendered: Node[] = [];\n  private generatedClasses = new Set<string>();\n  private decorative = false;\n  private generatedRole = false;\n  constructor() { effect(() => { this.name(); this.iconNode(); this.size(); this.color(); this.strokeWidth(); this.absoluteStrokeWidth(); this.title(); this.render(); }); }\n  protected setRuntimeIcon(name: string, iconNode: IconNode) { this.runtimeName = name; this.runtimeIconNode = iconNode; this.render(); }\n  protected render() {\n    for (const child of this.rendered) this.renderer.removeChild(this.element, child);\n    for (const className of this.generatedClasses) this.renderer.removeClass(this.element, className);\n    if (this.decorative) this.renderer.removeAttribute(this.element, "aria-hidden");\n    if (this.generatedRole && this.element.getAttribute("role") === "img") this.renderer.removeAttribute(this.element, "role");\n    this.rendered = [];\n    this.generatedClasses.clear();\n    this.decorative = false;\n    this.generatedRole = false;\n    const name = this.runtimeName ?? this.name() ?? this.defaultName;\n    // The default node was generated with the package and passed the runtime policy when it was built.\n    const callerIconNode = this.runtimeIconNode ?? this.iconNode();\n    const tone = this.secondTone();\n    const iconNode = withSecondTone(callerIconNode ? sanitizeIconNode(callerIconNode) : this.defaultIconNode, tone.color, tone.opacity);\n    const size = this.size() ?? this.config.size ?? defaults.size;\n    const stroke = this.strokeWidth() ?? this.config.strokeWidth ?? defaults.strokeWidth;\n    const absoluteInput = this.absoluteStrokeWidth();\n    const absolute = absoluteInput === "" || absoluteInput === true || absoluteInput === "true" || (absoluteInput == null && this.config.absoluteStrokeWidth === true);\n    const paint = sanitizePaint(this.color() ?? this.config.color);\n    const attrs: Record<string, string | number> = this.stroked ? ${attributes(styles.outline)} : ${attributes(styles.solid)};\n    for (const [key, value] of Object.entries(attrs)) this.renderer.setAttribute(this.element, key, String(value));\n    const classes = ["vadivam", name && \`vadivam-\${name}\`, ...(this.config.class ?? "").split(/\\s+/)].filter(Boolean) as string[];\n    for (const className of new Set(classes)) { this.renderer.addClass(this.element, className); this.generatedClasses.add(className); }\n    const titleText = this.title();\n    if (titleText) { const title = this.renderer.createElement("title", "svg"); this.renderer.appendChild(title, this.renderer.createText(titleText)); this.renderer.appendChild(this.element, title); this.rendered.push(title); if (!this.element.hasAttribute("role")) { this.renderer.setAttribute(this.element, "role", "img"); this.generatedRole = true; } }\n    if (!isLabelled(titleText, Array.from(this.element.attributes, (attribute) => attribute.name))) { this.renderer.setAttribute(this.element, "aria-hidden", "true"); this.decorative = true; }\n    for (const [tag, nodeAttrs] of iconNode) { const child = this.renderer.createElement(tag, "svg"); for (const [key, value] of Object.entries(nodeAttrs)) if (key !== "key") this.renderer.setAttribute(child, key, String(value)); this.renderer.appendChild(this.element, child); this.rendered.push(child); }\n  }\n}\n`;
}

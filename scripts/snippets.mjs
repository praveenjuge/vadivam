import {
  attributeString,
  canvasSize,
  entryPath,
  packagePath,
  paintAttribute,
  resizeSvg,
  styleIds,
  styleOf,
  styles,
} from "./icon-styles.mjs";
import {
  angularSelectorPrefix,
  composePackage,
  camelIconName,
  iconsOwner,
  shadcnItemPath,
  styleEntry,
} from "./package-names.mjs";
import { frameworks, registryUrl, siteUrl, targetsById } from "./packages.mjs";

export const iconDefaults = Object.freeze({
  size: canvasSize,
  strokeWidth: styles.outline.paint["stroke-width"],
  color: styles.outline.paint.stroke,
  absoluteStrokeWidth: false,
});

const cssColor = (value) =>
  typeof value === "string" && /^[#\w(),.%\s-]{1,64}$/.test(value.trim())
    ? value.trim()
    : undefined;

const optionsStyle = (options) => styleOf(options?.style ?? "outline");

export function resolveOptions(options = {}) {
  const size = Number(options.size);
  const strokeWidth = Number(options.strokeWidth);
  const secondaryOpacity = Number.parseFloat(options.secondaryOpacity);
  return {
    size: Number.isFinite(size) && size > 0 ? size : iconDefaults.size,
    strokeWidth:
      Number.isFinite(strokeWidth) && strokeWidth > 0
        ? strokeWidth
        : iconDefaults.strokeWidth,
    color: cssColor(options.color) ?? iconDefaults.color,
    absoluteStrokeWidth: options.absoluteStrokeWidth === true,
    // Without these, the second tone follows the color at its own opacity.
    secondaryColor: cssColor(options.secondaryColor),
    secondaryOpacity:
      secondaryOpacity >= 0 && secondaryOpacity <= 1
        ? secondaryOpacity
        : undefined,
  };
}

export function effectiveStrokeWidth(options = {}) {
  const { size, strokeWidth, absoluteStrokeWidth } = resolveOptions(options);
  const value = absoluteStrokeWidth
    ? (strokeWidth * canvasSize) / size
    : strokeWidth;
  return Number(value.toFixed(3));
}

/**
 * @param {string} targetId
 * @param {{ manager?: string, version?: string }} [options]
 */
export function installCommand(targetId, { manager = "npm", version } = {}) {
  const target = targetsById[targetId];
  if (!target) throw new Error(`Unknown package: ${targetId}`);
  if (target.registry === "pub") return `flutter pub add ${target.packageName}`;
  if (target.registry === "maven")
    return `implementation("${target.packageName}:${version ?? "<version>"}")`;
  if (target.registry === "swift")
    return `.package(url: "${registryUrl(target)}", from: "${version ?? "<version>"}")`;
  return `${manager} ${manager === "npm" ? "install" : "add"} ${[target.packageName, ...(target.peers ?? [])].join(" ")}`;
}

export function dynamicIconUsage(targetId) {
  const { packageName, dynamicIcon } = targetsById[targetId];
  const docs = `${siteUrl}/docs/dynamic-icons`;
  if (dynamicIcon.lookup) return `${dynamicIcon.lookup} ${docs}`;
  const binding =
    dynamicIcon.export === "default" ? "DynamicIcon" : "{ DynamicIcon }";
  const directive = dynamicIcon.directive
    ? ` (directive: <svg ${dynamicIcon.directive} name="activity"></svg>)`
    : "";
  return `import ${binding} from "${packageName}/dynamic"${directive}. Validate runtime names against iconNames first. ${docs}`;
}

function argbHex(color) {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!hex) return null;
  const full =
    hex.length === 3 ? [...hex].map((char) => char + char).join("") : hex;
  return `0xFF${full.toUpperCase()}`;
}

function swiftColor(color) {
  const channels = argbHex(color ?? "")
    ?.slice(4)
    .match(/../g)
    .map((hex) => Number((parseInt(hex, 16) / 255).toFixed(3)));
  return (
    channels &&
    `Color(red: ${channels[0]}, green: ${channels[1]}, blue: ${channels[2]})`
  );
}

function changedProps(options) {
  const resolved = resolveOptions(options);
  const props = [];
  if (resolved.size !== iconDefaults.size) props.push(["size", resolved.size]);
  if (resolved.color !== iconDefaults.color)
    props.push(["color", resolved.color]);
  if (!optionsStyle(options).stroked) return props;
  if (resolved.strokeWidth !== iconDefaults.strokeWidth)
    props.push(["strokeWidth", resolved.strokeWidth]);
  if (resolved.absoluteStrokeWidth) props.push(["absoluteStrokeWidth", true]);
  if (optionsStyle(options).layered)
    for (const name of ["secondaryColor", "secondaryOpacity"])
      if (resolved[name] !== undefined) props.push([name, resolved[name]]);
  return props;
}

const kebab = (name) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function propsSource(frameworkId, options) {
  const props = changedProps(options);
  if (frameworkId === "flutter") {
    return props
      .map(([name, value]) =>
        name.toLowerCase().endsWith("color")
          ? argbHex(value)
            ? `, ${name}: Color(${argbHex(value)})`
            : ""
          : `, ${name}: ${value}`,
      )
      .join("");
  }
  if (frameworkId === "compose") {
    const { size, strokeWidth, absoluteStrokeWidth } = resolveOptions(options);
    const named = Object.fromEntries(props);
    let source = "";
    if (
      optionsStyle(options).stroked &&
      (named.strokeWidth !== undefined || absoluteStrokeWidth)
    ) {
      source += `.withStrokeWidth(${strokeWidth}f${absoluteStrokeWidth ? `, absoluteSize = ${size}.dp` : ""})`;
    }
    const mainColor = argbHex(named.color ?? "");
    const secondColor = argbHex(named.secondaryColor ?? "");
    if (secondColor || named.secondaryOpacity !== undefined) {
      // Icon tints every layer alike, so two colors are painted into the vector.
      const args = [
        secondColor && `color = Color(${secondColor})`,
        named.secondaryOpacity !== undefined &&
          `opacity = ${named.secondaryOpacity}f`,
        secondColor &&
          `mainColor = ${mainColor ? `Color(${mainColor})` : "LocalContentColor.current"}`,
      ];
      source += `.withSecondTone(${args.filter(Boolean).join(", ")})`;
    }
    source += ",\n    contentDescription = null";
    if (named.size !== undefined)
      source += `,\n    modifier = Modifier.size(${named.size}.dp)`;
    if (secondColor) source += ",\n    tint = Color.Unspecified";
    else if (mainColor) source += `,\n    tint = Color(${mainColor})`;
    return source;
  }
  if (frameworkId === "swift") {
    const { color, secondaryColor, ...named } = Object.fromEntries(props);
    const { secondaryOpacity, ...strokes } = named;
    const main = swiftColor(color);
    const second = swiftColor(secondaryColor);
    // Swift takes labeled arguments in their declared order.
    const args = Object.entries({
      ...strokes,
      ...(second ? { secondaryColor: second } : {}),
      ...(secondaryOpacity === undefined ? {} : { secondaryOpacity }),
    }).map(([name, value]) => `, ${name}: ${value}`);
    if (!args.length && !main) return "";
    const style = main ? `\n    .foregroundStyle(${main})` : "";
    return `${args.join("")})${style}`;
  }
  if (frameworkId === "lit") {
    return props.length
      ? `{ ${props.map(([name, value]) => `${name}: ${typeof value === "string" ? JSON.stringify(value) : value}`).join(", ")} }`
      : "";
  }
  return props
    .map(([name, value]) => {
      if (frameworkId === "vue") {
        // Vue passes a bare attribute to these props as "".
        if (value === true) return `:${kebab(name)}="true"`;
        return typeof value === "number"
          ? `:${kebab(name)}="${value}"`
          : `${kebab(name)}="${value}"`;
      }
      if (frameworkId === "angular") {
        if (value === true) return `[${name}]="true"`;
        return typeof value === "number"
          ? `[${name}]="${value}"`
          : `${name}="${value}"`;
      }
      if (value === true) return name;
      return typeof value === "number"
        ? `${name}={${value}}`
        : `${name}="${value}"`;
    })
    .map((prop) => ` ${prop}`)
    .join("");
}

export function componentSource(
  frameworkId,
  componentName,
  props,
  styleId = "outline",
) {
  const framework = targetsById[frameworkId];
  if (!framework?.framework)
    throw new Error(`Unknown framework: ${frameworkId}`);
  const style = styleOf(styleId);
  const from = styleEntry(framework.packageName, style);
  switch (frameworkId) {
    case "vue":
      return `<script setup>\nimport { ${componentName} } from "${from}";\n</script>\n\n<template>\n  <${componentName}${props} />\n</template>`;
    case "svelte":
      return `<script>\n  import { ${componentName} } from "${from}";\n</script>\n\n<${componentName}${props} />`;
    case "astro":
      return `---\nimport { ${componentName} } from "${from}";\n---\n\n<${componentName}${props} />`;
    case "angular":
      return `import { ${componentName} } from "${from}";\n\n<svg ${angularSelectorPrefix(style)}${componentName}${props}></svg>`;
    case "lit":
      return `import { html } from "lit";\nimport { ${componentName} } from "${from}";\n\nhtml\`\${${componentName}(${props.trim()})}\`;`;
    case "flutter":
      return `import 'package:vadivam/vadivam.dart';\n\nVadivamIcon(${iconsOwner(style)}.${camelIconName(componentName)}${props.trimStart()})`;
    case "compose":
      return `import com.praveenjuge.vadivam.*\nimport ${composePackage(style)}.${componentName}\n\nIcon(\n    imageVector = ${iconsOwner(style)}.${componentName}${props.trimStart()},\n)`;
    case "swift": {
      const scope = style.entryDirectory && `.${style.entryDirectory}`;
      // propsSource closes the call, because the color is a modifier after it.
      return `import SwiftUI\nimport Vadivam\n\nVadivamIcon(${scope}.${camelIconName(componentName)}${props.trimStart() || ")"}`;
    }
    default:
      return `import { ${componentName} } from "${from}";\n\n<${componentName}${props} />`;
  }
}

export function componentSnippet(frameworkId, componentName, options = {}) {
  return componentSource(
    frameworkId,
    componentName,
    propsSource(frameworkId, options),
    optionsStyle(options).id,
  );
}

export function customizeSvg(svg, options = {}) {
  const { size, color, secondaryColor, secondaryOpacity } =
    resolveOptions(options);
  const style = optionsStyle(options);
  const toned = style.layered
    ? svg.replace(/<path\b[^>]* opacity="[^>]*>/, (tone) => {
        // Softened lines take the color of the icon's root until they get their own.
        const colored = tone.includes(' fill="')
          ? tone.replace(/ fill="[^"]*"/, ` fill="${secondaryColor ?? color}"`)
          : secondaryColor
            ? tone.replace(" opacity=", ` stroke="${secondaryColor}" opacity=`)
            : tone;
        return secondaryOpacity === undefined
          ? colored
          : colored.replace(
              / opacity="[^"]*"/,
              ` opacity="${secondaryOpacity}"`,
            );
      })
    : svg;
  const painted = resizeSvg(toned, size).replace(
    new RegExp(` ${paintAttribute(style)}="[^"]*"`),
    ` ${paintAttribute(style)}="${color}"`,
  );
  return style.stroked
    ? painted.replace(
        / stroke-width="[^"]*"/,
        ` stroke-width="${effectiveStrokeWidth(options)}"`,
      )
    : painted;
}

const jsxAttributes = {
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "fill-rule": "fillRule",
  "clip-rule": "clipRule",
  class: "className",
};

export function svgToJsx(svg) {
  return svg
    .trim()
    .replace(/ ([a-z-]+)="/g, (match, name) =>
      jsxAttributes[name] ? ` ${jsxAttributes[name]}="` : match,
    )
    .replace(/<path /g, "\n  <path ")
    .replace(/<(circle|rect|line|polyline|polygon|ellipse) /g, "\n  <$1 ")
    .replace(/\n?<\/svg>$/, "\n</svg>")
    .replace(/\n\n+/g, "\n");
}

export function svgDataUri(svg) {
  const encoded = svg
    .trim()
    .replace(/\s+/g, " ")
    .replace(/"/g, "'")
    .replace(/[\r\n%#()<>?[\\\]^`{|}]/g, encodeURIComponent);
  return `data:image/svg+xml,${encoded}`;
}

export function svgBase64(svg) {
  const bytes = new TextEncoder().encode(svg.trim());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

export function cssMaskSnippet(name, svg, options = {}) {
  const { size } = resolveOptions(options);
  // A CSS mask only reads alpha.
  const mask = svgDataUri(customizeSvg(svg, { ...options, color: "#000" }));
  return `.icon-${name} {\n  display: inline-block;\n  width: ${size}px;\n  height: ${size}px;\n  background-color: currentColor;\n  mask: url("${mask}") no-repeat center / contain;\n}`;
}

export function tailwindMaskSnippet(svg, options = {}) {
  const { size } = resolveOptions(options);
  const mask = svgBase64(customizeSvg(svg, { ...options, color: "#000" }));
  return `<span class="inline-block size-[${size}px] bg-current [mask:url(${mask})_no-repeat_center/contain]" aria-hidden="true"></span>`;
}

const iconFile = (name) => `icons/${name}.svg`;

export function iconAssetPath(name, style = "outline") {
  return entryPath(styleOf(style), iconFile(name));
}

export function cdnUrl(name, version, style = "outline") {
  return `https://cdn.jsdelivr.net/npm/${targetsById.core.packageName}@${version}/${packagePath(styleOf(style), iconFile(name))}`;
}

export function spriteSnippet(name, style = "outline") {
  const { paint, spriteIdPrefix } = styleOf(style);
  const file = style === "outline" ? "sprite.svg" : `sprite-${style}.svg`;
  return `<svg width="${canvasSize}" height="${canvasSize}" ${attributeString(paint)} aria-hidden="true">\n  <use href="/${file}#${spriteIdPrefix}${name}" />\n</svg>`;
}

export function fontSnippet(name, style = "outline") {
  const { baseClass, glyphClassPrefix } = styleOf(style).font;
  return `<i class="${baseClass} ${glyphClassPrefix}${name}" aria-hidden="true"></i>`;
}

// Iconify publishes the outline icons only.
export function iconifySnippet(name) {
  return `vadivam:${name}`;
}

export function shadcnItemUrl(name, baseUrl = siteUrl, style = "outline") {
  return `${baseUrl}/${shadcnItemPath(name, styleOf(style))}`;
}

export function shadcnAddCommand(name, style = "outline") {
  return `npx shadcn@latest add ${shadcnItemUrl(name, siteUrl, style)}`;
}

const styledSvg = (icon, options) => customizeSvg(icon.svg, options);

export const copyFormats = Object.freeze(
  [
    { id: "svg", label: "SVG", render: styledSvg },
    {
      id: "jsx",
      label: "JSX",
      render: (icon, options) => svgToJsx(styledSvg(icon, options)),
    },
    ...frameworks.map(({ id, label }) => ({
      id,
      label,
      framework: true,
      install: id,
      render: (icon, options) =>
        componentSnippet(id, icon.componentName, options),
    })),
    {
      id: "data-uri",
      label: "Data URI",
      render: (icon, options) => svgDataUri(styledSvg(icon, options)),
    },
    {
      id: "base64",
      label: "Base64",
      render: (icon, options) => svgBase64(styledSvg(icon, options)),
    },
    {
      id: "css-mask",
      label: "CSS mask",
      render: (icon, options) => cssMaskSnippet(icon.name, icon.svg, options),
    },
    {
      id: "tailwind",
      label: "Tailwind class",
      render: (icon, options) => tailwindMaskSnippet(icon.svg, options),
    },
    {
      id: "cdn",
      label: "CDN URL",
      render: (icon, options, version) =>
        cdnUrl(icon.name, version, options.style),
    },
    {
      id: "sprite",
      label: "Sprite <use>",
      install: "core",
      render: (icon, options) => spriteSnippet(icon.name, options.style),
    },
    {
      id: "font",
      label: "Icon font",
      styles: styleIds.filter((id) => styles[id].font),
      install: "core",
      render: (icon, options) => fontSnippet(icon.name, options.style),
    },
    {
      id: "iconify",
      label: "Iconify name",
      styles: ["outline"],
      render: (icon) => iconifySnippet(icon.name),
    },
    {
      id: "shadcn",
      label: "shadcn add",
      render: (icon, options) => shadcnAddCommand(icon.name, options.style),
    },
  ].map((format) =>
    Object.freeze({ styles: styleIds, framework: false, ...format }),
  ),
);

export const copyFormatsById = Object.freeze(
  Object.fromEntries(copyFormats.map((format) => [format.id, format])),
);

export function unsupportedStyle(format, style = "outline") {
  return format.styles.includes(style)
    ? null
    : `${format.label} has ${format.styles.join(" and ")} icons only; use another format for ${style} icons.`;
}

export function renderCopyFormat(formatId, icon, options = {}, version) {
  const format = copyFormatsById[formatId];
  if (!format)
    throw new Error(
      `Unknown format "${formatId}". Use one of: ${copyFormats.map(({ id }) => id).join(", ")}.`,
    );
  const problem = unsupportedStyle(format, options.style);
  if (problem) throw new Error(problem);
  return format.render(icon, options, version);
}

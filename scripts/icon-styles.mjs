export const canvasSize = 24;

export const canvasAttributes = Object.freeze({
  xmlns: "http://www.w3.org/2000/svg",
  width: canvasSize,
  height: canvasSize,
  viewBox: `0 0 ${canvasSize} ${canvasSize}`,
});

export const geometryAttributes = Object.freeze({
  path: ["d"],
  circle: ["cx", "cy", "r"],
  line: ["x1", "y1", "x2", "y2"],
  polyline: ["points"],
  polygon: ["points"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  ellipse: ["cx", "cy", "rx", "ry"],
});

export const svgElementTypes = Object.freeze(
  Object.keys(geometryAttributes).sort(),
);

const glyphClassPrefix = "vadivam-icon-";
export const styles = Object.freeze({
  outline: Object.freeze({
    id: "outline",
    sourceDirectory: "icons",
    entryDirectory: "",
    stroked: true,
    paint: Object.freeze({
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    }),
    inkWidth: 2,
    padding: 1,
    spriteIdPrefix: "vadivam-",
    font: Object.freeze({
      fontName: "vadivam",
      fontFamily: "Vadivam Icons",
      baseClass: "vadivam-icon",
      glyphClassPrefix,
    }),
  }),
  solid: Object.freeze({
    id: "solid",
    sourceDirectory: "icons-solid",
    entryDirectory: "solid",
    stroked: false,
    paint: Object.freeze({ fill: "currentColor", "fill-rule": "evenodd" }),
    inkWidth: 0,
    padding: 0.75,
    spriteIdPrefix: "vadivam-solid-",
    font: Object.freeze({
      fontName: "vadivam-solid",
      fontFamily: "Vadivam Icons Solid",
      baseClass: "vadivam-solid-icon",
      glyphClassPrefix,
    }),
  }),
});

export const styleIds = Object.freeze(Object.keys(styles));

export function styleOf(id = "outline") {
  if (!Object.hasOwn(styles, id)) throw new Error(`Unknown icon style: ${id}`);
  return styles[id];
}

export function rootAttributes(style) {
  return { ...canvasAttributes, ...style.paint };
}

export function paintAttribute(style) {
  return Object.keys(style.paint).find(
    (name) => style.paint[name] === "currentColor",
  );
}

export function attributeString(attributes) {
  return Object.entries(attributes)
    .map(([name, value]) => `${name}="${value}"`)
    .join(" ");
}

export function rootTag(style) {
  return `<svg ${attributeString(rootAttributes(style))}>`;
}

export function iconSvg(style, inner) {
  return `${rootTag(style)}\n${inner}\n</svg>\n`;
}

export function svgInner(svg) {
  const open = svg.match(/<svg\b[^>]*>/);
  const close = svg.lastIndexOf("</svg>");
  if (!open || close < 0) throw new Error("SVG is missing its root.");
  return svg.slice(open.index + open[0].length, close).trim();
}

export function svgField(style) {
  return style.entryDirectory ? `${style.id}Svg` : "svg";
}

export function svgPathData(svg) {
  return [...svg.matchAll(/<path\b[^>]*\sd="([^"]*)"/g)].map(
    (match) => match[1],
  );
}

export const iconNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isIconName(name) {
  return typeof name === "string" && iconNamePattern.test(name);
}

export function pascalCase(name) {
  return name
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

export function resizeSvg(svg, size) {
  return svg
    .replace(/ width="[^"]*"/, ` width="${size}"`)
    .replace(/ height="[^"]*"/, ` height="${size}"`);
}

export function pathIconSvg(style, pathData) {
  return iconSvg(style, pathData.map((d) => `<path d="${d}"/>`).join(""));
}

export function entryPath(style, file) {
  return [style.entryDirectory, file].filter(Boolean).join("/");
}

export function packagePath(style, file) {
  return `dist/${entryPath(style, file)}`;
}

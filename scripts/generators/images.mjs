import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import * as fontkit from "fontkit";
import {
  attributeString,
  canvasSize,
  styles,
  svgInner,
} from "../icon-styles.mjs";
import { iconNames, readIcon } from "../icon-source.mjs";
import { docsPublicDirectory, root } from "../lib/paths.mjs";

export const ogPath = path.join(docsPublicDirectory, "og.png");

const width = 1200;
const height = 630;
const pixelRatio = 2;
const margin = 48;
const gap = 20;
const columns = 4;
const rows = 4;
const iconSize = 52;
const headerHeight = 104;
const labelHeight = 92;

const ink = "#14171c";
export const ogPanels = [
  {
    style: styles.outline,
    label: "Outline",
    background: "#ffffff",
    color: ink,
    icons:
      "house heart camera rocket leaf coffee cat map-pin glasses umbrella bell palette gift tree-palm bird calendar",
  },
  {
    style: styles.solid,
    label: "Solid",
    background: "#232a35",
    color: "#ffffff",
    icons:
      "star ghost cloud headphones pizza key moon trophy flame gamepad-2 bookmark fish lightbulb plane crown mic",
  },
  {
    style: styles.duotone,
    label: "Duotone",
    background: "#ffde21",
    color: ink,
    icons:
      "sun cupcake shield package ice-cream-cone panda sofa folder droplet bot sailboat backpack duck puzzle mail cherry",
  },
].map((panel) => ({ ...panel, icons: panel.icons.split(" ") }));

// The renderer can't read WOFF2, so text is drawn as shapes.
async function textDrawer(file) {
  const bytes = await Bun.file(
    path.join(root, "apps/docs/fonts", file),
  ).bytes();
  const font = fontkit.create(Buffer.from(bytes));
  return (text, { x, y, size, color, end = false }) => {
    const { glyphs, positions, advanceWidth } = font.layout(text);
    const scale = size / font.unitsPerEm;
    let pen = 0;
    const shapes = glyphs.map((glyph, index) => {
      const shape = `<path transform="translate(${pen} 0)" d="${glyph.path.toSVG()}"/>`;
      pen += positions[index].xAdvance;
      return shape;
    });
    const left = end ? x - advanceWidth * scale : x;
    return `<g fill="${color}" transform="translate(${left} ${y}) scale(${scale} ${-scale})">${shapes.join("")}</g>`;
  };
}

async function panelSvg({ style, label, background, color, icons }, x, draw) {
  const panelWidth = (width - margin * 2 - gap * 2) / 3;
  const top = headerHeight + margin / 2;
  const panelHeight = height - top - margin;
  const inset = 36;
  const stepX = (panelWidth - inset * 2 - iconSize) / (columns - 1);
  const stepY = (panelHeight - inset - labelHeight - iconSize) / (rows - 1);
  const drawings = await Promise.all(
    icons.map((name) => readIcon(name, style)),
  );
  const tiles = drawings.map(({ svg }, index) => {
    const left = x + inset + (index % columns) * stepX;
    const y = top + inset + Math.floor(index / columns) * stepY;
    return `<g transform="translate(${left} ${y}) scale(${iconSize / canvasSize})">${svgInner(svg)}</g>`;
  });
  return `<rect x="${x}" y="${top}" width="${panelWidth}" height="${panelHeight}" rx="32" fill="${background}"/>
<g color="${color}" ${attributeString(style.paint)}>${tiles.join("")}</g>
${draw(label, { x: x + inset, y: top + panelHeight - 32, size: 38, color })}`;
}

export async function buildOg() {
  const [names, logo, draw] = await Promise.all([
    iconNames(),
    Bun.file(path.join(docsPublicDirectory, "logo.svg")).text(),
    textDrawer("EBGaramond-latin.woff2"),
  ]);
  const panelStep = (width - margin * 2 + gap) / 3;
  const drawn = await Promise.all(
    ogPanels.map((panel, index) =>
      panelSvg(panel, margin + index * panelStep, draw),
    ),
  );
  const image = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="#ebeef2"/>
<g transform="translate(${margin} 44) scale(1.5)">${svgInner(logo)}</g>
${draw(`${names.length.toLocaleString("en-US")} open source icons`, { x: width - margin, y: 82, size: 36, color: ink, end: true })}
${drawn.join("\n")}
</svg>`;

  const png = new Resvg(image, {
    fitTo: { mode: "width", value: width * pixelRatio },
  })
    .render()
    .asPng();
  await Bun.write(ogPath, png);
  console.log(
    `Wrote ${path.relative(root, ogPath)} (${ogPanels.length} styles, ${width * pixelRatio}x${height * pixelRatio}).`,
  );
}

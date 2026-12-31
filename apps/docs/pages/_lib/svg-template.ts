/**
 * Names the highlighted SVG that fits a drawing: how many paths it has, and what
 * its second tone is. Softened lines get a stroke only once they are recolored.
 */
export function svgTemplateId(layers: string[], recolored = false): string {
  const kind = layers[0]?.match(/^(?:fill|line):/)?.[0] ?? "";
  return `${kind}${layers.length}${kind === "line:" && recolored ? ":recolored" : ""}`;
}

export const svgTemplateIds = (layers: string[]): string[] => [
  ...new Set([svgTemplateId(layers), svgTemplateId(layers, true)]),
];

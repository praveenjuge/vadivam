import { highlightCode } from "blume/markdown";
import { icons } from "vadivam/manifest";
import {
  attributeString,
  iconSvg,
  rootAttributes,
  rootTag,
  layerAttributes,
  elementMarkup,
  styles,
  svgLayers,
} from "../../../../scripts/icon-styles.mjs";
import { camelIconName } from "../../../../scripts/package-names.mjs";
import { frameworks } from "../../../../scripts/packages.mjs";
import { componentSource } from "../../../../scripts/snippets.mjs";
import { iconStyles, styleSvg, type IconStyle } from "./site";
import { svgTemplateId, svgTemplateIds } from "./svg-template";

const componentPlaceholder = "VadivamComponentName";
const propsPlaceholder = "__PROPS__";

interface StyleTemplates {
  frameworks: Record<string, { plain: string; props: string }>;
  svg: Record<string, string>;
}

export interface SnippetTemplates {
  component: string;
  camelComponent: string;
  props: string;
  styles: Record<IconStyle, StyleTemplates>;
}

type HighlightThemes = NonNullable<
  Parameters<typeof highlightCode>[2]
>["themes"];

/** One drawing for each shape an icon's code can take. */
function sampleDrawings(style: IconStyle) {
  const samples = new Map<string, string[]>();
  for (const icon of icons) {
    const layers = svgLayers(styleSvg(icon, style));
    samples.set(svgTemplateId(layers), layers);
  }
  return samples.values();
}

function templatePath(layer: string, index: number, recolored: boolean) {
  const { opacity, ...attributes } = layerAttributes(layer);
  if (opacity === undefined)
    return elementMarkup(["path", { d: `__D${index + 1}__` }]);
  return elementMarkup([
    "path",
    {
      ...attributes,
      d: `__D${index + 1}__`,
      ...(attributes.fill
        ? { fill: "__TONE__" }
        : recolored && { stroke: "__TONE__" }),
      opacity: "__TONE_OPACITY__",
    },
  ]);
}

function templateRootTag(style: IconStyle) {
  const attributes: Record<string, string | number> = {
    ...rootAttributes(styles[style]),
    width: "__SIZE__",
    height: "__SIZE__",
  };
  for (const [name, value] of Object.entries(styles[style].paint)) {
    if (value === "currentColor") attributes[name] = "__COLOR__";
    if (name === "stroke-width") attributes[name] = "__STROKE__";
  }
  return `<svg ${attributeString(attributes)}>`;
}

const cache = new Map<string, Promise<SnippetTemplates>>();

export function buildSnippetTemplates(
  themes: HighlightThemes,
): Promise<SnippetTemplates> {
  const key = JSON.stringify(themes);
  let templates = cache.get(key);
  if (!templates) {
    templates = renderSnippetTemplates(themes);
    cache.set(key, templates);
  }
  return templates;
}

export function iconTemplates(
  templates: SnippetTemplates,
  svgs: Record<IconStyle, string>,
): SnippetTemplates {
  const trimmed = (style: IconStyle) => {
    const { svg } = templates.styles[style];
    return {
      ...templates.styles[style],
      svg: Object.fromEntries(
        svgTemplateIds(svgLayers(svgs[style])).map((id) => [id, svg[id] ?? ""]),
      ),
    };
  };
  return {
    ...templates,
    styles: Object.fromEntries(
      iconStyles.map((style) => [style, trimmed(style)]),
    ) as SnippetTemplates["styles"],
  };
}

async function renderStyleTemplates(
  highlight: (code: string, lang: string) => Promise<string>,
  style: IconStyle,
): Promise<StyleTemplates> {
  const result: StyleTemplates = { frameworks: {}, svg: {} };
  const camelPlaceholder = camelIconName(componentPlaceholder);
  for (const framework of frameworks) {
    const plain = await highlight(
      componentSource(framework.id, componentPlaceholder, "", style),
      framework.lang,
    );
    const props = await highlight(
      componentSource(
        framework.id,
        componentPlaceholder,
        ` ${propsPlaceholder}`,
        style,
      ),
      framework.lang,
    );
    const name = ["flutter", "swift"].includes(framework.id)
      ? camelPlaceholder
      : componentPlaceholder;
    if (!plain.includes(name) || !props.includes(propsPlaceholder)) {
      throw new Error(
        `${framework.id} snippet placeholders were split by the highlighter`,
      );
    }
    result.frameworks[framework.id] = { plain, props };
  }
  for (const layers of sampleDrawings(style)) {
    for (const [index, id] of svgTemplateIds(layers).entries()) {
      const paths = layers.map((layer, position) =>
        templatePath(layer, position, index > 0),
      );
      const svg = iconSvg(styles[style], paths.join("")).replace(
        rootTag(styles[style]),
        templateRootTag(style),
      );
      result.svg[id] = await highlight(svg.trimEnd(), "html");
    }
  }
  return result;
}

async function renderSnippetTemplates(
  themes: HighlightThemes,
): Promise<SnippetTemplates> {
  const highlight = (code: string, lang: string) =>
    highlightCode(code, lang, { icons: false, themes });
  const entries = await Promise.all(
    iconStyles.map(
      async (style) =>
        [style, await renderStyleTemplates(highlight, style)] as const,
    ),
  );
  return {
    component: componentPlaceholder,
    camelComponent: camelIconName(componentPlaceholder),
    props: propsPlaceholder,
    styles: Object.fromEntries(entries) as Record<IconStyle, StyleTemplates>,
  };
}

/** `</` would close the script early. */
export function serializeForScript(value: unknown): string {
  return JSON.stringify(value).replaceAll("</", "<\\/");
}

import { highlightCode } from "blume/markdown";
import { icons } from "vadivam/manifest";
import {
  attributeString,
  iconSvg,
  rootAttributes,
  rootTag,
  styleIds,
  styles,
  svgPathData,
} from "../../../../scripts/icon-styles.mjs";
import { camelIconName } from "../../../../scripts/package-names.mjs";
import { frameworks } from "../../../../scripts/packages.mjs";
import { componentSource } from "../../../../scripts/snippets.mjs";
import { defaultStyle, type IconStyle } from "./site";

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

const iconStyles = styleIds as readonly IconStyle[];

type HighlightThemes = NonNullable<
  Parameters<typeof highlightCode>[2]
>["themes"];

const pathCount = (svg: string) => svgPathData(svg).length;

type ManifestIcon = (typeof icons)[number];

function styleSvg(icon: ManifestIcon, style: IconStyle): string {
  if (style === defaultStyle) return icon.svg;
  return (
    (icon as unknown as Partial<Record<IconStyle, { svg: string }>>)[style]
      ?.svg ?? ""
  );
}

function pathCounts(style: IconStyle) {
  const svgs = icons.map((icon) => styleSvg(icon, style));
  return [...new Set(svgs.map(pathCount))]
    .filter((count) => count > 0)
    .sort((left, right) => left - right);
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
    const count = String(pathCount(svgs[style]));
    return {
      ...templates.styles[style],
      svg: { [count]: templates.styles[style].svg[count] ?? "" },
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
  for (const count of pathCounts(style)) {
    const paths = Array.from(
      { length: count },
      (_, index) => `<path d="__D${index + 1}__"/>`,
    ).join("");
    const svg = iconSvg(styles[style], paths).replace(
      rootTag(styles[style]),
      templateRootTag(style),
    );
    result.svg[count] = await highlight(svg.trimEnd(), "html");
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

import { highlightCode } from "blume/markdown";
import { styleIds } from "../../../../scripts/icon-styles.mjs";
import { frameworks, targetsById } from "../../../../scripts/packages.mjs";
import {
  componentSnippet,
  componentSource,
} from "../../../../scripts/snippets.mjs";
import {
  camelPlaceholder,
  componentPlaceholder,
  namePlaceholder,
  type CardTemplates,
} from "./card-snippet";
import type { IconStyle } from "./site";

const html = { id: "html", label: "HTML", lang: "html" };

export const cardTabs = [
  "react",
  "vue",
  "svelte",
  "angular",
  "solid",
  "astro",
  "preact",
  "qwik",
  "lit",
  "html",
  "react-native",
  "flutter",
  "compose",
  "swift",
].map((id) => {
  const { label, lang } = id === "html" ? html : targetsById[id];
  return { id, label: label as string, lang: lang as string };
});
if (cardTabs.length !== frameworks.length + 1)
  throw new Error("A framework is missing from the icon card");

// The card's colors change with the icon, so these stay readable on every `--deep-*` tint.
const theme = (
  type: "light" | "dark",
  colors: Record<"text" | "keyword" | "string" | "name" | "value", string>,
) => ({
  name: `vadivam-card-${type}`,
  type,
  fg: colors.text,
  bg: "#00000000",
  settings: [
    { settings: { foreground: colors.text } },
    {
      scope: ["keyword", "storage"],
      settings: { foreground: colors.keyword },
    },
    {
      scope: ["keyword.operator", "storage.type.function.arrow"],
      settings: { foreground: colors.text },
    },
    { scope: ["string"], settings: { foreground: colors.string } },
    {
      scope: [
        "entity.name",
        "support.class",
        "support.function",
        "variable.other.readwrite.alias",
      ],
      settings: { foreground: colors.name },
    },
    {
      scope: ["entity.other.attribute-name", "constant.numeric"],
      settings: { foreground: colors.value },
    },
  ],
});
export const cardThemes = {
  light: theme("light", {
    text: "#14171c",
    keyword: "#86198f",
    string: "#14532d",
    name: "#1e40af",
    value: "#9a3412",
  }),
  dark: theme("dark", {
    text: "#f3f1ea",
    keyword: "#f0abfc",
    string: "#a7e8b6",
    name: "#a9cbff",
    value: "#ffc79a",
  }),
};

const sized = [
  "react",
  "react-native",
  "svelte",
  "solid",
  "astro",
  "preact",
  "qwik",
];

/** Shorter than the full component file on the icon's page, so every tab fits the card. */
function cardSource(id: string, style: IconStyle): string {
  if (id === "html") {
    const variant = style === "outline" ? "" : ` variant="${style}"`;
    return `<vadivam-icon name="${namePlaceholder}"${variant}></vadivam-icon>`;
  }
  const size =
    id === "vue" ? ' :size="24"' : sized.includes(id) ? " size={24}" : null;
  const source: string = size
    ? componentSource(id, componentPlaceholder, size, style)
    : componentSnippet(id, componentPlaceholder, { style });
  return source
    .replace(/^(?:---|<\/?(?:script|template).*>)\n?/gm, "")
    .trim()
    .replace(/^ {2}(?=<|import)/gm, "");
}

const inner = (highlighted: string) =>
  highlighted.replace(/^<pre[^>]*><code>|<\/code><\/pre>$/g, "");

const highlight = async (code: string, lang: string) =>
  inner(await highlightCode(code, lang, { icons: false, themes: cardThemes }));

// Without its file's wrapper, a component's markup needs a grammar of its own.
const markupLangs: Record<string, string> = {
  vue: "vue-html",
  svelte: "tsx",
  astro: "tsx",
  angular: "html",
};

async function highlightCard(id: string, lang: string, source: string) {
  const markupLang = markupLangs[id];
  if (!markupLang) return highlight(source, lang);
  const [imports, markup] = source.split("\n\n");
  const parts = [highlight(imports!, "ts"), highlight(markup!, markupLang)];
  return (await Promise.all(parts)).join('\n<span class="line"></span>\n');
}

async function renderCardTemplates(): Promise<CardTemplates> {
  const entries = cardTabs.map(async ({ id, lang }) => {
    const styles = (styleIds as IconStyle[]).map(async (style) => {
      const template = await highlightCard(id, lang, cardSource(id, style));
      const placeholders = [
        componentPlaceholder,
        camelPlaceholder,
        namePlaceholder,
      ];
      if (
        !template.includes("--shiki-dark") ||
        !placeholders.some((placeholder) => template.includes(placeholder))
      )
        throw new Error(`The card can't highlight its ${id} snippet`);
      return [style, template] as const;
    });
    return [id, Object.fromEntries(await Promise.all(styles))] as const;
  });
  return Object.fromEntries(await Promise.all(entries)) as CardTemplates;
}

let templates: Promise<CardTemplates> | undefined;
export const cardTemplates = () => (templates ??= renderCardTemplates());

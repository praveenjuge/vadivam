import { styleIds, styleOf, styles } from "../../../../scripts/icon-styles.mjs";

export type IconStyle = keyof typeof styles;

export const defaultStyle = styleOf().id as IconStyle;

type StyledIcon = { svg: string } & Partial<
  Record<Exclude<IconStyle, "outline">, { svg: string }>
>;

export function styleSvg(icon: StyledIcon, style: IconStyle): string {
  if (style === "outline") return icon.svg;
  const twin = icon[style];
  if (!twin) throw new Error(`An icon has no ${style} drawing`);
  return twin.svg;
}

export const iconStyles = styleIds as readonly IconStyle[];

export const styleLabels = {
  outline: "Outline",
  solid: "Solid",
  duotone: "Duotone",
} satisfies Record<IconStyle, string>;

export const isIconStyle = (value: unknown): value is IconStyle =>
  (iconStyles as readonly unknown[]).includes(value);

export const storageKeys = {
  settings: "vadivam:settings",
  tab: "vadivam:tab",
  packageManager: "vadivam:package-manager",
  previewBackground: "vadivam:preview-background",
  compare: "vadivam:compare",
  pixelGrid: "vadivam:pixel-grid",
} as const;

export const defaultTab = "react";

export const sizePresets = [16, 20, 24, 32, 48];

export const figmaPluginUrl =
  "https://www.figma.com/community/plugin/1661323620355050204/vadivam-icons";

export const packageManagers = ["npm", "pnpm", "bun", "yarn"];

export function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows can refuse storage.
  }
}

/** Astro's client router owns history entries, so replace, never push. */
export function setUrlParams(params: Record<string, string | null>) {
  const url = new URL(location.href);
  for (const [name, value] of Object.entries(params)) {
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
  history.replaceState(history.state, "", url);
}

export const styleParam = (style: IconStyle) =>
  style === defaultStyle ? null : style;

export const styleFromUrl = (): IconStyle => {
  const style = new URLSearchParams(location.search).get("style");
  return isIconStyle(style) ? style : defaultStyle;
};

export const iconPagePath = (name: string, style: IconStyle = defaultStyle) => {
  const param = styleParam(style);
  return `/icons/${encodeURIComponent(name)}${param ? `?style=${param}` : ""}`;
};

export const iconFilePath = (name: string, style: IconStyle = defaultStyle) =>
  `/${styles[style].sourceDirectory}/${name}.svg`;

export function statusLine(element: HTMLElement) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (message: string) => {
    element.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => (element.textContent = ""), 2000);
  };
}

export const notFound = {
  title: "Page not found",
  description: "We couldn't find the page you're looking for.",
  suggestions: "Where to go next",
  links: [
    { path: "/icons", label: "Icon catalog" },
    { path: "/docs", label: "Documentation" },
    { path: "/changelog", label: "Changelog" },
    { path: "/sitemap.xml", label: "Sitemap" },
    { path: "/llms.txt", label: "llms.txt" },
    { path: "/openapi.json", label: "OpenAPI description" },
    { path: "/robots.txt", label: "robots.txt" },
  ],
};

const labelTimers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

/** Says in the button's own label whether the copy worked, then puts the label back. */
export async function flashLabel(
  button: HTMLElement,
  copy: Promise<unknown>,
  copied = "Copied",
) {
  const label = button.querySelector<HTMLElement>("[data-label]") ?? button;
  label.dataset.rest ??= label.textContent ?? "";
  label.textContent = await copy.then(
    () => copied,
    () => "Couldn't copy",
  );
  clearTimeout(labelTimers.get(label));
  labelTimers.set(
    label,
    setTimeout(() => (label.textContent = label.dataset.rest ?? ""), 2400),
  );
}

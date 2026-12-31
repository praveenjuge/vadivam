import {
  layerAttributes,
  resizeSvg,
  secondTones,
  styleIds,
  styles,
  svgLayers,
} from "../../../../scripts/icon-styles.mjs";
import { camelIconName } from "../../../../scripts/package-names.mjs";
import {
  componentSnippet,
  copyFormats,
  customizeSvg,
  effectiveStrokeWidth,
  iconDefaults,
  propsSource,
  resolveOptions,
  unsupportedStyle,
} from "../../../../scripts/snippets.mjs";
import { unpackStyles } from "./packed-styles";
import {
  defaultStyle,
  recall,
  remember,
  storageKeys,
  type IconStyle,
} from "./site";
import type { SnippetTemplates } from "./snippet-templates";
import { svgTemplateId } from "./svg-template";

export interface IconSettings {
  size: number;
  strokeWidth: number;
  color: string;
  absoluteStrokeWidth: boolean;
  /** Unset, the second tone follows the color at its own opacity. */
  secondaryColor?: string;
  secondaryOpacity?: number;
}

export interface IconRef {
  name: string;
  componentName: string;
  svg: string;
  style?: IconStyle;
}

const styleOfIcon = (icon: IconRef) => icon.style ?? defaultStyle;

const optionsFor = (icon: IconRef, settings: IconSettings) => ({
  ...settings,
  style: styleOfIcon(icon),
});

const urlKeys = {
  size: "size",
  strokeWidth: "stroke",
  color: "color",
  absoluteStrokeWidth: "absolute",
  secondaryColor: "second",
  secondaryOpacity: "second-opacity",
} as const;

const defaults: IconSettings = iconDefaults;

export const isDefaultSettings = (settings: IconSettings) =>
  (Object.keys(urlKeys) as (keyof IconSettings)[]).every(
    (key) => settings[key] === defaults[key],
  );

function readStoredSettings(): Partial<IconSettings> {
  try {
    return JSON.parse(recall(storageKeys.settings) ?? "{}");
  } catch {
    return {};
  }
}

function readUrlSettings(): Partial<IconSettings> {
  const params = new URLSearchParams(location.search);
  const settings: Partial<IconSettings> = {};
  if (params.has(urlKeys.size))
    settings.size = Number(params.get(urlKeys.size));
  if (params.has(urlKeys.strokeWidth))
    settings.strokeWidth = Number(params.get(urlKeys.strokeWidth));
  if (params.has(urlKeys.color))
    settings.color = params.get(urlKeys.color) ?? undefined;
  if (params.has(urlKeys.absoluteStrokeWidth))
    settings.absoluteStrokeWidth =
      params.get(urlKeys.absoluteStrokeWidth) === "true";
  if (params.has(urlKeys.secondaryColor))
    settings.secondaryColor = params.get(urlKeys.secondaryColor) ?? undefined;
  if (params.has(urlKeys.secondaryOpacity))
    settings.secondaryOpacity = Number(params.get(urlKeys.secondaryOpacity));
  return settings;
}

export function createSettingsStore({ url = false } = {}) {
  const linked = url ? readUrlSettings() : {};
  let settings: IconSettings = resolveOptions(
    Object.keys(linked).length > 0 ? linked : readStoredSettings(),
  );
  const listeners = new Set<(settings: IconSettings) => void>();

  const syncUrl = () => {
    const next = new URL(location.href);
    for (const [key, param] of Object.entries(urlKeys) as [
      keyof IconSettings,
      string,
    ][]) {
      if (settings[key] === defaults[key]) next.searchParams.delete(param);
      else next.searchParams.set(param, String(settings[key]));
    }
    history.replaceState(history.state, "", next);
  };
  if (url && !isDefaultSettings(settings)) syncUrl();

  return {
    get: () => settings,
    set(patch: Partial<IconSettings>) {
      settings = resolveOptions({ ...settings, ...patch });
      remember(storageKeys.settings, JSON.stringify(settings));
      if (url) syncUrl();
      for (const listener of listeners) listener(settings);
    },
    reset() {
      this.set({
        ...iconDefaults,
        secondaryColor: undefined,
        secondaryOpacity: undefined,
      });
    },
    subscribe(listener: (settings: IconSettings) => void) {
      listeners.add(listener);
      listener(settings);
      return () => listeners.delete(listener);
    },
  };
}

export type SettingsStore = ReturnType<typeof createSettingsStore>;

export function readTemplates(id: string): SnippetTemplates | null {
  try {
    return unpackStyles(
      JSON.parse(document.getElementById(id)?.textContent ?? "null"),
    );
  } catch {
    return null;
  }
}

export const escapeHtml = (value: unknown) =>
  String(value).replace(
    /[&<>"]/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char,
  );

export function snippetText(
  tab: string,
  icon: IconRef,
  settings: IconSettings,
) {
  const options = optionsFor(icon, settings);
  return tab === "svg"
    ? customizeSvg(icon.svg, options)
    : componentSnippet(tab, icon.componentName, options);
}

export function snippetHtml(
  templates: SnippetTemplates | null,
  tab: string,
  icon: IconRef,
  settings: IconSettings,
) {
  const fallback = () =>
    `<pre class="astro-code"><code>${escapeHtml(snippetText(tab, icon, settings))}</code></pre>`;
  if (!templates) return fallback();
  const styleTemplates = templates.styles[styleOfIcon(icon)];
  if (tab === "svg") {
    const layers = svgLayers(icon.svg);
    const { size, color, secondaryColor, secondaryOpacity } =
      resolveOptions(settings);
    const template =
      styleTemplates.svg[svgTemplateId(layers, secondaryColor !== undefined)];
    if (!template) return fallback();
    const paths = layers.map(layerAttributes);
    return paths
      .reduce(
        (html, { d }, index) => html.split(`__D${index + 1}__`).join(d),
        template,
      )
      .split("__TONE__")
      .join(escapeHtml(secondaryColor ?? color))
      .split("__TONE_OPACITY__")
      .join(String(secondaryOpacity ?? paths[0]?.opacity))
      .split("__SIZE__")
      .join(String(size))
      .split("__COLOR__")
      .join(escapeHtml(color))
      .split("__STROKE__")
      .join(String(effectiveStrokeWidth(settings)));
  }
  const framework = styleTemplates.frameworks[tab];
  if (!framework) return fallback();
  const props = propsSource(tab, optionsFor(icon, settings)).trimStart();
  const html = props
    ? framework.props.split(templates.props).join(escapeHtml(props))
    : framework.plain;
  return html
    .split(templates.component)
    .join(icon.componentName)
    .split(templates.camelComponent)
    .join(camelIconName(icon.componentName));
}

export const menuFormats = [
  ...copyFormats.filter((format) => !format.framework),
  {
    id: "name",
    label: "Icon name",
    styles: styleIds,
    render: (icon: { name: string }) => icon.name,
  },
  {
    id: "component",
    label: "Component name",
    styles: styleIds,
    render: (icon: { componentName: string }) => icon.componentName,
  },
];

const styled = (icon: IconRef, settings: IconSettings) =>
  customizeSvg(icon.svg, optionsFor(icon, settings));

function resolvedColor(settings: IconSettings, element: Element) {
  return settings.color === iconDefaults.color
    ? getComputedStyle(element).color
    : settings.color;
}

async function pngBlob(
  icon: IconRef,
  settings: IconSettings,
  scale: number,
  element: Element,
) {
  const pixels = Math.round(settings.size * scale);
  const svg = resizeSvg(
    customizeSvg(icon.svg, {
      ...optionsFor(icon, settings),
      color: resolvedColor(settings, element),
    }),
    pixels,
  );
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image(pixels, pixels);
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = pixels;
    canvas.height = pixels;
    canvas.getContext("2d")?.drawImage(image, 0, 0, pixels, pixels);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("PNG export failed")),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const copyText = (value: string) => navigator.clipboard.writeText(value);

export async function runAction(
  action: string,
  icon: IconRef,
  settings: IconSettings,
  version: string,
  element: Element,
) {
  const style = styleOfIcon(icon);
  const baseName = style === defaultStyle ? icon.name : `${icon.name}-${style}`;
  if (action === "download-svg") {
    downloadBlob(
      new Blob([styled(icon, settings)], { type: "image/svg+xml" }),
      `${baseName}.svg`,
    );
    return `Downloaded ${baseName}.svg`;
  }
  const png = action.match(/^download-png-(\d)$/);
  if (png) {
    const scale = Number(png[1]);
    downloadBlob(
      await pngBlob(icon, settings, scale, element),
      `${baseName}${scale > 1 ? `@${scale}x` : ""}.png`,
    );
    return `Downloaded ${baseName}.png`;
  }
  if (action === "copy-png") {
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": pngBlob(icon, settings, 2, element) }),
    ]);
    return "PNG copied.";
  }
  const format = menuFormats.find((item) => `copy-${item.id}` === action);
  if (!format) return "";
  const unsupported = unsupportedStyle(format, style);
  if (unsupported) return unsupported;
  await copyText(format.render(icon, optionsFor(icon, settings), version));
  return `${format.label} copied.`;
}

export function wireMenus(root: ParentNode) {
  for (const menu of root.querySelectorAll<HTMLElement>(
    "[popover][data-menu]",
  )) {
    menu.addEventListener("toggle", (event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      const invoker = root.querySelector<HTMLElement>(
        `[popovertarget="${menu.id}"]`,
      );
      if (!invoker) return;
      const anchor = invoker.getBoundingClientRect();
      const { width, height } = menu.getBoundingClientRect();
      const margin = 8;
      const left = Math.min(
        Math.max(margin, anchor.right - width),
        innerWidth - width - margin,
      );
      const below = anchor.bottom + 4;
      menu.style.left = `${left}px`;
      menu.style.top = `${below + height + margin > innerHeight ? Math.max(margin, anchor.top - height - 4) : below}px`;
      menu.querySelector<HTMLElement>("[data-action]")?.focus();
    });
    menu.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const items = Array.from(
        menu.querySelectorAll<HTMLElement>("[data-action]"),
      );
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next =
        items[
          (index + (event.key === "ArrowDown" ? 1 : items.length - 1)) %
            items.length
        ];
      next?.focus();
    });
    menu.addEventListener("click", (event) => {
      if ((event.target as HTMLElement).closest("[data-action]"))
        menu.hidePopover();
    });
  }
}

function toHex(color: string) {
  const channels = color
    .match(/\d+(\.\d+)?/g)
    ?.slice(0, 3)
    .map(Number) ?? [0, 0, 0];
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

export function bindCustomizer(element: HTMLElement, store: SettingsStore) {
  const input = (name: string) =>
    element.querySelector<HTMLInputElement>(`[data-setting="${name}"]`);
  const output = (name: string) =>
    element.querySelector<HTMLOutputElement>(`[data-output="${name}"]`);
  const size = input("size");
  const stroke = input("strokeWidth");
  const color = input("color");
  const absolute = input("absoluteStrokeWidth");
  const secondaryColor = input("secondaryColor");
  const secondaryOpacity = input("secondaryOpacity");

  size?.addEventListener("input", () =>
    store.set({ size: Number(size.value) }),
  );
  stroke?.addEventListener("input", () =>
    store.set({ strokeWidth: Number(stroke.value) }),
  );
  color?.addEventListener("input", () => store.set({ color: color.value }));
  absolute?.addEventListener("change", () =>
    store.set({ absoluteStrokeWidth: absolute.checked }),
  );
  secondaryColor?.addEventListener("input", () =>
    store.set({ secondaryColor: secondaryColor.value }),
  );
  secondaryOpacity?.addEventListener("input", () =>
    store.set({ secondaryOpacity: Number(secondaryOpacity.value) / 100 }),
  );
  element.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const preset = target.closest<HTMLElement>("[data-size-preset]");
    if (preset) store.set({ size: Number(preset.dataset.sizePreset) });
    if (target.closest("[data-reset-color]"))
      store.set({ color: iconDefaults.color });
    if (target.closest("[data-reset-second-tone]"))
      store.set({ secondaryColor: undefined, secondaryOpacity: undefined });
    if (target.closest("[data-reset-all]")) store.reset();
  });
  const showColor = (picker: HTMLInputElement | null, value: string) => {
    if (!picker || document.activeElement === picker) return;
    picker.value = /^#[0-9a-f]{6}$/i.test(value)
      ? value
      : toHex(getComputedStyle(element).color);
  };

  return store.subscribe((settings) => {
    if (size && document.activeElement !== size)
      size.value = String(settings.size);
    if (stroke && document.activeElement !== stroke)
      stroke.value = String(settings.strokeWidth);
    showColor(color, settings.color);
    showColor(secondaryColor, settings.secondaryColor ?? settings.color);
    const strength = Math.round(
      (settings.secondaryOpacity ??
        Number(element.dataset.toneOpacity ?? secondTones.fill.opacity)) * 100,
    );
    if (secondaryOpacity && document.activeElement !== secondaryOpacity)
      secondaryOpacity.value = String(strength);
    const strengthOutput = output("secondaryOpacity");
    if (strengthOutput) strengthOutput.textContent = `${strength}%`;
    const secondOutput = output("secondaryColor");
    if (secondOutput)
      secondOutput.textContent = settings.secondaryColor ?? "Same as color";
    element
      .querySelector<HTMLElement>("[data-reset-second-tone]")
      ?.toggleAttribute(
        "hidden",
        settings.secondaryColor === undefined &&
          settings.secondaryOpacity === undefined,
      );
    if (absolute) absolute.checked = settings.absoluteStrokeWidth;
    const sizeOutput = output("size");
    if (sizeOutput) sizeOutput.textContent = `${settings.size}px`;
    const strokeOutput = output("strokeWidth");
    if (strokeOutput) strokeOutput.textContent = String(settings.strokeWidth);
    const colorOutput = output("color");
    if (colorOutput) colorOutput.textContent = settings.color;
    for (const preset of element.querySelectorAll<HTMLElement>(
      "[data-size-preset]",
    )) {
      preset.setAttribute(
        "aria-pressed",
        String(Number(preset.dataset.sizePreset) === settings.size),
      );
    }
    element
      .querySelector<HTMLElement>("[data-reset-color]")
      ?.toggleAttribute("hidden", settings.color === iconDefaults.color);
    element
      .querySelector<HTMLElement>("[data-reset-all]")
      ?.toggleAttribute("disabled", isDefaultSettings(settings));
  });
}

/** Shows the settings that change this style's drawing. */
export function showStyleSettings(root: ParentNode, icon: IconRef) {
  const style = styleOfIcon(icon);
  const hasSecondTone = svgLayers(icon.svg).some(
    (layer) => layerAttributes(layer).opacity,
  );
  for (const control of root.querySelectorAll<HTMLElement>(
    "[data-second-tone-setting]",
  ))
    control.hidden = !hasSecondTone;
  for (const control of root.querySelectorAll<HTMLElement>(
    "[data-stroke-setting]",
  ))
    control.hidden = !styles[style].stroked;
}

export function renderPreviews(
  root: ParentNode,
  icon: IconRef,
  settings: IconSettings,
  attribute = "icon-preview",
) {
  for (const preview of root.querySelectorAll<HTMLElement>(
    `[data-${attribute}]`,
  )) {
    const pixels =
      Number(preview.getAttribute(`data-${attribute}`)) || settings.size;
    const options = optionsFor(icon, settings);
    const markup =
      "zoom" in preview.dataset
        ? resizeSvg(customizeSvg(icon.svg, options), pixels)
        : customizeSvg(icon.svg, { ...options, size: pixels });
    // Settings come from the URL, so they must only ever become attribute values.
    svgParser ??= new DOMParser();
    const svg = svgParser.parseFromString(
      markup,
      "image/svg+xml",
    ).documentElement;
    preview.replaceChildren(document.importNode(svg, true));
  }
}

let svgParser: DOMParser | undefined;

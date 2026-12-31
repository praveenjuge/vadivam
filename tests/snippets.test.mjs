import { describe, expect, test } from "bun:test";
import {
  packStyles,
  unpackStyles,
} from "../apps/docs/pages/_lib/packed-styles";
import { frameworks, targets } from "../scripts/packages.mjs";
import {
  componentSnippet,
  copyFormats,
  copyFormatsById,
  cssMaskSnippet,
  customizeSvg,
  effectiveStrokeWidth,
  installCommand,
  propsSource,
  renderCopyFormat,
  resolveOptions,
  svgBase64,
  svgDataUri,
  svgToJsx,
  tailwindMaskSnippet,
  unsupportedStyle,
} from "../scripts/snippets.mjs";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">\n<path d="M4 12h16"/><path d="m12 4 8 8-8 8"/>\n</svg>\n`;
const custom = {
  size: 32,
  strokeWidth: 1.5,
  color: "#e11d48",
  absoluteStrokeWidth: true,
};

describe("copy formats", () => {
  test("default settings render a bare component for every framework", () => {
    for (const { id, packageName } of frameworks.filter(
      (framework) => framework.registry === "npm",
    )) {
      expect(componentSnippet(id, "ArrowRight")).toContain(
        `from "${packageName}"`,
      );
      expect(propsSource(id, {})).toBe("");
    }
    expect(componentSnippet("lit", "ArrowRight")).toContain(
      "html`${ArrowRight()}`",
    );
    expect(componentSnippet("flutter", "ArrowRight")).toBe(
      "import 'package:vadivam/vadivam.dart';\n\nVadivamIcon(VadivamIcons.arrowRight)",
    );
    expect(componentSnippet("compose", "ArrowRight")).toContain(
      "imageVector = VadivamIcons.ArrowRight,\n    contentDescription = null,\n)",
    );
    expect(componentSnippet("swift", "ArrowRight")).toBe(
      "import SwiftUI\nimport Vadivam\n\nVadivamIcon(.arrowRight)",
    );
    expect(componentSnippet("swift", "ArrowRight", { style: "solid" })).toBe(
      "import SwiftUI\nimport Vadivam\n\nVadivamIcon(.solid.arrowRight)",
    );
    expect(componentSnippet("angular", "ArrowRight")).toContain(
      "<svg vadivamArrowRight></svg>",
    );
  });

  test("custom settings use each framework's prop syntax", () => {
    expect(propsSource("react", custom)).toBe(
      ' size={32} color="#e11d48" strokeWidth={1.5} absoluteStrokeWidth',
    );
    expect(propsSource("vue", custom)).toBe(
      ' :size="32" color="#e11d48" :stroke-width="1.5" :absolute-stroke-width="true"',
    );
    expect(propsSource("angular", custom)).toBe(
      ' [size]="32" color="#e11d48" [strokeWidth]="1.5" [absoluteStrokeWidth]="true"',
    );
    expect(propsSource("lit", custom)).toBe(
      '{ size: 32, color: "#e11d48", strokeWidth: 1.5, absoluteStrokeWidth: true }',
    );
    expect(propsSource("flutter", custom)).toBe(
      ", size: 32, color: Color(0xFFE11D48), strokeWidth: 1.5, absoluteStrokeWidth: true",
    );
    expect(propsSource("flutter", { color: "red" })).toBe("");
    expect(componentSnippet("compose", "ArrowRight", custom)).toContain(
      "VadivamIcons.ArrowRight.withStrokeWidth(1.5f, absoluteSize = 32.dp),\n    contentDescription = null,\n    modifier = Modifier.size(32.dp),\n    tint = Color(0xFFE11D48),\n)",
    );
    expect(componentSnippet("swift", "ArrowRight", custom)).toEndWith(
      "VadivamIcon(.arrowRight, size: 32, strokeWidth: 1.5, absoluteStrokeWidth: true)\n    .foregroundStyle(Color(red: 0.882, green: 0.114, blue: 0.282))",
    );
    expect(componentSnippet("swift", "ArrowRight", { color: "red" })).toEndWith(
      "VadivamIcon(.arrowRight)",
    );
  });

  test("install commands follow each package's registry", () => {
    expect(installCommand("core")).toBe("npm install vadivam");
    expect(installCommand("react-native", { manager: "pnpm" })).toBe(
      "pnpm add vadivam-react-native react-native-svg",
    );
    expect(installCommand("qwik", { manager: "bun" })).toBe(
      "bun add vadivam-qwik",
    );
    expect(installCommand("flutter", { manager: "bun" })).toBe(
      "flutter pub add vadivam",
    );
    expect(installCommand("compose", { version: "1.2.3" })).toBe(
      'implementation("com.praveenjuge:vadivam-compose:1.2.3")',
    );
    expect(installCommand("swift", { version: "1.2.3" })).toBe(
      '.package(url: "https://github.com/praveenjuge/vadivam-swift", from: "1.2.3")',
    );
  });

  test("customized SVG matches the components' absolute stroke math", () => {
    expect(effectiveStrokeWidth(custom)).toBe(1.125);
    const result = customizeSvg(svg, custom);
    expect(result).toContain(' width="32" height="32"');
    expect(result).toContain(' stroke="#e11d48" stroke-width="1.125"');
    expect(customizeSvg(svg, {})).toBe(svg);
  });

  test("customized duotone SVG paints only the second tone apart", () => {
    const fill = svg.replace(
      "<path",
      '<path d="M4 4h9v9H4Z" fill="currentColor" stroke="none" opacity="0.25"/><path',
    );
    const line = svg.replace('"/>', '" opacity="0.4"/>');
    const style = "duotone";
    for (const drawing of [fill, line])
      expect(customizeSvg(drawing, { style })).toBe(drawing);
    expect(customizeSvg(fill, { style, color: "navy" })).toContain(
      'd="M4 4h9v9H4Z" fill="navy" stroke="none" opacity="0.25"',
    );
    const second = { style, secondaryColor: "gold", secondaryOpacity: 0 };
    expect(customizeSvg(fill, second)).toBe(
      fill.replace(
        'fill="currentColor" stroke="none" opacity="0.25"',
        'fill="gold" stroke="none" opacity="0"',
      ),
    );
    expect(customizeSvg(line, second)).toBe(
      line.replace('opacity="0.4"', 'stroke="gold" opacity="0"'),
    );
    expect(customizeSvg(svg, { ...second, style: "outline" })).toBe(svg);
  });

  test("second-tone settings reach duotone snippets only", () => {
    const options = { secondaryColor: "#ffd700", secondaryOpacity: 0.5 };
    const snippets = {
      react: '<House secondaryColor="#ffd700" secondaryOpacity={0.5} />',
      vue: '<House secondary-color="#ffd700" :secondary-opacity="0.5" />',
      flutter:
        "VadivamIcon(VadivamDuotoneIcons.house, secondaryColor: Color(0xFFFFD700), secondaryOpacity: 0.5)",
      swift:
        "VadivamIcon(.duotone.house, secondaryColor: Color(red: 1, green: 0.843, blue: 0), secondaryOpacity: 0.5)",
    };
    for (const [id, expected] of Object.entries(snippets))
      expect(
        componentSnippet(id, "House", { ...options, style: "duotone" }),
      ).toContain(expected);
    for (const { id } of frameworks) {
      const plain = componentSnippet(id, "House", {});
      expect(componentSnippet(id, "House", options)).toBe(plain);
    }
  });

  test("rejects unsafe or invalid settings", () => {
    expect(
      resolveOptions({ secondaryColor: '"><script>', secondaryOpacity: 1.5 }),
    ).toEqual(resolveOptions());
    expect(resolveOptions({ secondaryOpacity: " " })).toEqual(resolveOptions());
    expect(
      resolveOptions({ size: -1, strokeWidth: "x", color: '"><script>' }),
    ).toEqual({
      size: 24,
      strokeWidth: 2,
      color: "currentColor",
      absoluteStrokeWidth: false,
    });
  });

  test("CSS mask applies size and stroke settings", () => {
    const css = cssMaskSnippet("arrow", svg, { size: 48, strokeWidth: 1.5 });
    expect(css).toContain("width: 48px;\n  height: 48px;");
    expect(css).toContain("stroke-width='1.5'");
    expect(css).toContain("stroke='%23000'");
    expect(cssMaskSnippet("arrow", svg)).toContain("width: 24px;");
  });

  test("Tailwind mask is one class list with no spaces in the mask value", () => {
    const html = tailwindMaskSnippet(svg, { size: 20, strokeWidth: 1.5 });
    expect(html).toStartWith(
      `<span class="inline-block size-[20px] bg-current [mask:url(data:image/svg+xml;base64,`,
    );
    const mask = html.match(/\[mask:url\(([^)]*)\)/)?.[1] ?? "";
    expect(mask).not.toContain(" ");
    const decoded = atob(mask.split(",")[1]);
    expect(decoded).toContain('stroke-width="1.5"');
    expect(decoded).toContain('stroke="#000"');
    expect(tailwindMaskSnippet(svg)).toContain("size-[24px]");
  });

  test("JSX, data URI, and Base64 outputs", () => {
    const jsx = svgToJsx(svg);
    expect(jsx).toContain(
      'strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"',
    );
    expect(jsx).not.toContain("stroke-width");
    const uri = svgDataUri(svg);
    expect(uri).toStartWith("data:image/svg+xml,%3Csvg");
    expect(uri).not.toMatch(/[<>"#]/);
    const base64 = svgBase64(svg);
    expect(atob(base64.split(",")[1])).toBe(svg.trim());
  });

  test("the copy format registry renders each format and refuses styles it lacks", () => {
    const icon = { name: "arrow", componentName: "Arrow", svg };
    expect(renderCopyFormat("svg", icon, custom)).toBe(
      customizeSvg(svg, custom),
    );
    expect(renderCopyFormat("vue", icon, { size: 20 })).toBe(
      componentSnippet("vue", "Arrow", { size: 20 }),
    );
    expect(renderCopyFormat("cdn", icon, { style: "solid" }, "1.2.3")).toBe(
      "https://cdn.jsdelivr.net/npm/vadivam@1.2.3/dist/solid/icons/arrow.svg",
    );
    expect(renderCopyFormat("iconify", icon)).toBe("vadivam:arrow");
    expect(unsupportedStyle(copyFormatsById.iconify, "solid")).toMatch(
      /outline icons only/,
    );
    expect(() => renderCopyFormat("iconify", icon, { style: "solid" })).toThrow(
      /outline icons only/,
    );
    expect(() => renderCopyFormat("font", icon, { style: "duotone" })).toThrow(
      /font/,
    );
    expect(() => renderCopyFormat("png", icon)).toThrow(/Unknown format/);
    expect(copyFormatsById.sprite.install).toBe("core");
    expect(copyFormatsById["react-native"].install).toBe("react-native");
    expect(
      copyFormats
        .filter((format) => !format.framework)
        .map((format) => format.id),
    ).toEqual([
      "svg",
      "jsx",
      "data-uri",
      "base64",
      "css-mask",
      "tailwind",
      "cdn",
      "sprite",
      "font",
      "iconify",
      "shadcn",
    ]);
  });
});

describe("hand-written docs", () => {
  test("the agent skill installs every package with its peers", async () => {
    const skill = await Bun.file(
      new URL("../apps/docs/skills/vadivam-icons/SKILL.md", import.meta.url),
    ).text();
    for (const target of targets.filter(({ id }) => id !== "mcp")) {
      expect(skill).toContain(installCommand(target.id));
    }
  });
});

describe("packed snippet styles", () => {
  test("each repeated style is stored once and comes back unchanged", () => {
    const span = (style, text) => `<span style="${style}">${text}</span>`;
    const templates = {
      count: 2,
      plain: {
        react:
          span("color:#fff", "a") +
          span("color:#000", "b") +
          span("color:#fff", "c"),
      },
    };
    const packed = packStyles(templates);
    expect(packed.colors).toEqual(["color:#fff", "color:#000"]);
    expect(JSON.stringify(packed.value)).not.toContain("color:");
    expect(unpackStyles(packed)).toEqual(templates);
  });
});

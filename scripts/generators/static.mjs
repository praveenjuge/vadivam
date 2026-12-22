import path from "node:path";
import { $ } from "bun";
import { canvasAttributes, iconNamePattern, styles, svgInner } from "../icon-styles.mjs";
import { root } from "../lib/paths.mjs";
import { siteUrl } from "../packages.mjs";

// Append-only: each icon keeps its font codepoint for good once published.
const fontCodepointsFile = "scripts/font-codepoints.json";
export const fontCodepointsPath = path.join(root, fontCodepointsFile);

/** Data files the build reads here, for scripts/release-changes.mjs. */
export const buildInputs = [fontCodepointsFile];

export const privateUseStart = 0xe000;
export const privateUseEnd = 0xf8ff;

// One font per style (its `font` in icon-styles.mjs).
const fontCacheVersion = "2";

function codepointHex(codepoint) {
  return codepoint.toString(16).padStart(4, "0");
}

function assertValidRegistry(registry) {
  // Keep allocations append-only: names for retired icons remain here so their
  // published codepoints can never be reassigned to a different glyph.
  const allocated = new Map();
  for (const [name, codepoint] of Object.entries(registry)) {
    if (!iconNamePattern.test(name)) {
      throw new Error(`Invalid font codepoint name: ${name}`);
    }
    if (
      !Number.isInteger(codepoint) ||
      codepoint < privateUseStart ||
      codepoint > privateUseEnd
    ) {
      throw new Error(
        `${name}: font codepoint must be inside the BMP Private Use Area from U+${codepointHex(privateUseStart)} to U+${codepointHex(privateUseEnd)}.`,
      );
    }
    if (allocated.has(codepoint)) {
      throw new Error(
        `${name}: font codepoint U+${codepointHex(codepoint)} is already allocated to ${allocated.get(codepoint)}.`,
      );
    }
    allocated.set(codepoint, name);
  }
}

export async function readFontCodepoints(registryPath) {
  const registry = await Bun.file(registryPath).json();
  if (!registry || Array.isArray(registry) || typeof registry !== "object") {
    throw new Error("Font codepoint registry must be a JSON object.");
  }
  assertValidRegistry(registry);
  return registry;
}

export function validateFontCodepoints(icons, registry) {
  assertValidRegistry(registry);
  const missing = icons
    .map(({ name }) => name)
    .filter((name) => registry[name] === undefined);
  if (missing.length) {
    throw new Error(
      `Missing font codepoints for ${missing.join(", ")}. Run \`bun run icons:font-codepoints\` and commit the registry.`,
    );
  }
}

export async function allocateFontCodepoints(icons, registryPath = fontCodepointsPath) {
  const registry = (await Bun.file(registryPath).exists()) ? await readFontCodepoints(registryPath) : {};

  let nextCodepoint = Math.max(privateUseStart - 1, ...Object.values(registry));
  const missing = icons
    .map(({ name }) => name)
    .filter((name) => registry[name] === undefined)
    .sort();
  for (const name of missing) {
    nextCodepoint += 1;
    if (nextCodepoint > privateUseEnd) {
      throw new Error("The BMP Private Use Area has no remaining font codepoints.");
    }
    registry[name] = nextCodepoint;
  }

  await Bun.write(registryPath, `${JSON.stringify(registry, null, 2)}\n`);
  console.log(`Allocated ${missing.length} font codepoint${missing.length === 1 ? "" : "s"}.`);
}

async function buildStrings(icons, outputDirectory) {
  await Promise.all(
    icons.flatMap((icon) => [
      Bun.write(
        path.join(outputDirectory, `${icon.name}.js`),
        `const svg = ${JSON.stringify(icon.svg)};\nexport default svg;\n`,
      ),
      Bun.write(
        path.join(outputDirectory, `${icon.name}.d.ts`),
        `/** @name ${icon.name}\n * @description Vadivam SVG markup string.\n * @see ${siteUrl}/icons/${icon.name}\n */\ndeclare const svg: string;\nexport default svg;\n`,
      ),
    ]),
  );
}

// Solid symbols carry their style in the id, so both sprites can be inlined
// into one page.
export function spriteSource(icons, style) {
  const symbols = icons
    .map(
      (icon) =>
        `  <symbol id="${style.spriteIdPrefix}${icon.name}" viewBox="${canvasAttributes.viewBox}">\n    ${svgInner(icon.svg).replaceAll("\n", "\n    ")}\n  </symbol>`,
    )
    .join("\n");
  return `<svg xmlns="${canvasAttributes.xmlns}">\n${symbols}\n</svg>\n`;
}

function fontCss(icons, registry, { fontName, fontFamily, baseClass, glyphClassPrefix }) {
  const classes = icons
    .map(
      ({ name }) =>
        `.${glyphClassPrefix}${name}::before { content: "\\${codepointHex(registry[name])}"; }`,
    )
    .join("\n");
  return `@font-face {
  font-family: "${fontFamily}";
  src: url("./${fontName}.woff2") format("woff2");
  font-display: block;
  font-style: normal;
  font-weight: normal;
}

.${baseClass} {
  display: inline-block;
  font-family: "${fontFamily}" !important;
  font-style: normal;
  font-variant: normal;
  font-weight: normal;
  line-height: 1;
  speak: never;
  text-transform: none;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

${classes}
`;
}

async function packageVersion(root, packageName) {
  const manifest = await Bun.file(path.join(root, "node_modules", packageName, "package.json")).json();
  return manifest.version;
}

export async function fontCacheKey(icons, registry, root, style = styles.outline) {
  const hash = new Bun.CryptoHasher("sha256");
  hash.update(`vadivam-font-cache:${fontCacheVersion}\n`);
  hash.update(`${style.font.fontName}:${style.font.fontFamily}\n`);
  hash.update(`svgtofont:${await packageVersion(root, "svgtofont")}\n`);
  hash.update(
    `oslllo-svg-fixer:${await packageVersion(root, "oslllo-svg-fixer")}\n`,
  );
  for (const icon of icons) {
    hash.update(`${icon.name}:${registry[icon.name]}\n${icon.svg}\n`);
  }
  return hash.digest("hex");
}

async function generateFont(icons, registry, { iconsDirectory, outputPath, root, style }) {
  const { fontName, fontFamily } = style.font;
  const cacheDirectory = path.join(root, "node_modules", ".cache", "vadivam-font");
  const cachePath = path.join(
    cacheDirectory,
    `${await fontCacheKey(icons, registry, root, style)}.woff2`,
  );
  if (await Bun.file(cachePath).exists()) {
    await Bun.write(outputPath, Bun.file(cachePath));
    return;
  }

  const temporaryRoot = (await $`mktemp -d`.text()).trim();
  const outlinedDirectory = path.join(temporaryRoot, "outlined");
  const fontDirectory = path.join(temporaryRoot, "font");
  await $`mkdir -p ${outlinedDirectory} ${fontDirectory}`;
  try {
    const [{ default: SVGFixer }, { createSVG, createTTF, createWOFF2 }] =
      await Promise.all([
        import("oslllo-svg-fixer"),
        import("svgtofont/lib/utils"),
      ]);
    await SVGFixer(iconsDirectory, outlinedDirectory, {
      showProgressBar: false,
      traceResolution: 800,
    }).fix();
    const options = {
      src: outlinedDirectory,
      dist: fontDirectory,
      fontName,
      startUnicode: privateUseStart,
      log: false,
      svgicons2svgfont: {
        fontName: fontFamily,
        fontId: fontName,
        fontHeight: 1000,
        normalize: false,
      },
      getIconUnicode(name) {
        const codepoint = registry[name];
        if (codepoint === undefined) {
          throw new Error(`No font codepoint is allocated for ${name}.`);
        }
        return [String.fromCodePoint(codepoint), privateUseStart];
      },
    };
    await createSVG(options);
    const ttf = await createTTF(options);
    await createWOFF2(options, ttf);
    const generatedPath = path.join(fontDirectory, `${fontName}.woff2`);
    await Bun.write(cachePath, Bun.file(generatedPath));
    await Bun.write(outputPath, Bun.file(generatedPath));
  } finally {
    await $`rm -rf ${temporaryRoot}`;
  }
}

// Strings and the sprite go in the style's entry; every style's font goes in
// the package's one font/ folder.
export async function buildStaticAssets(
  icons,
  { iconsDirectory, outputDirectory, fontDirectory = path.join(outputDirectory, "font"), registryPath = fontCodepointsPath, style = styles.outline },
) {
  const registry = await readFontCodepoints(registryPath);
  validateFontCodepoints(icons, registry);

  const { font } = style;
  await buildStrings(icons, path.join(outputDirectory, "strings"));
  await Bun.write(path.join(outputDirectory, "sprite.svg"), spriteSource(icons, style));
  await Promise.all([
    Bun.write(path.join(fontDirectory, `${font.fontName}.css`), fontCss(icons, registry, font)),
    generateFont(icons, registry, {
      iconsDirectory,
      outputPath: path.join(fontDirectory, `${font.fontName}.woff2`),
      root,
      style,
    }),
  ]);
}

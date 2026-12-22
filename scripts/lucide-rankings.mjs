// Ranks every canonical Lucide icon by its lucide.dev popularity, for the
// maintenance plugin's catalog and the MCP server's tie-breaks. Writes
// metadata/lucide-rankings.json for the Lucide release a checkout is on.
// Usage: bun run icons:rankings -- /path/to/lucide-checkout
import path from "node:path";
import { metadataFiles, root } from "./lib/paths.mjs";
import { lucideAliases, readLucideCheckout } from "./lucide-metadata.mjs";

const LUCIDE_ICONS_URL = "https://lucide.dev/icons/";
const POPULARITY_RANKING = "Lucide icon-page visitors over the last 12 months";
const rankingsPath = path.join(root, metadataFiles.rankings);

// lucide.dev can trail the newest release by a few days. More unlisted icons
// than this means the site data changed shape rather than just lagging.
export const MAX_UNLISTED_ICONS = 25;

export function decodeStringLiteral(literal) {
  const body = literal.slice(1, -1);
  if (literal[0] === "`" && /(?<!\\)(?:\\\\)*\$\{/.test(body)) {
    throw new Error("Unsupported template substitution in Lucide data");
  }
  const json5 = body.replace(/\\u\{([0-9a-f]{1,6})\}|\\[^]|["\r\n]/gi, (match, codePoint) => {
    if (codePoint) return JSON.stringify(String.fromCodePoint(Number.parseInt(codePoint, 16))).slice(1, -1);
    return match.length === 1 ? JSON.stringify(match).slice(1, -1) : match;
  });
  return Bun.JSON5.parse(`"${json5}"`);
}

// Ranks every canonical icon by lucide.dev popularity, most popular first.
export function rankLucideIcons(canonicalNames, deprecatedAliases, sitePopularity) {
  const popularity = new Map(sitePopularity);
  // A lagging site still lists a renamed icon under its deprecated alias.
  for (const [alias, canonicalName] of deprecatedAliases) {
    const aliasPopularity = popularity.get(alias);
    if (!popularity.has(canonicalName) && aliasPopularity !== undefined) {
      popularity.set(canonicalName, aliasPopularity);
    }
  }
  const unlisted = canonicalNames.filter((name) => !popularity.has(name));
  if (unlisted.length > MAX_UNLISTED_ICONS) {
    throw new Error(`Lucide site is missing ${unlisted.length} canonical icons: ${unlisted.join(", ")}`);
  }
  const icons = canonicalNames
    // Icons released after the site's last deploy have no visitors yet.
    .map((name) => ({ name, popularity: popularity.get(name) ?? 0 }))
    .sort(
      (left, right) =>
        right.popularity - left.popularity || left.name.localeCompare(right.name),
    )
    .map((icon, index) => ({ ...icon, rank: index + 1 }));
  return { icons, unlisted };
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "vadivam-lucide-catalog-updater" },
  });
  if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  return response.text();
}

async function fetchLucidePopularity() {
  const page = await fetchText(LUCIDE_ICONS_URL);
  const chunkPath = page.match(
    /\/assets\/chunks\/useIconsWithExternalLibs\.[A-Za-z0-9_-]+\.js/,
  )?.[0];
  if (!chunkPath) throw new Error("Could not locate Lucide icon data asset");

  const source = await fetchText(new URL(chunkPath, LUCIDE_ICONS_URL));
  const literal = source.match(/=JSON\.parse\((`\{"icons":\[(?:\\[^]|[^`\\])*`|'\{"icons":\[(?:\\[^]|[^'\\])*')\)/)?.[1];
  if (!literal) throw new Error("Could not locate Lucide icon catalog data");
  const catalog = JSON.parse(decodeStringLiteral(literal));
  if (!Array.isArray(catalog.icons)) throw new Error("Lucide site icon data is invalid");

  const popularity = new Map();
  for (const icon of catalog.icons) {
    if (
      !icon ||
      typeof icon.name !== "string" ||
      !Number.isSafeInteger(icon.popularity) ||
      icon.popularity < 0 ||
      popularity.has(icon.name)
    ) {
      throw new Error("Lucide site contains invalid popularity data");
    }
    popularity.set(icon.name, icon.popularity);
  }
  return popularity;
}

if (import.meta.main) {
  const checkout = process.argv[2];
  if (!checkout) throw new Error("Usage: bun run icons:rankings -- /path/to/lucide-checkout");
  const catalog = await readLucideCheckout(checkout);
  const { icons, unlisted } = rankLucideIcons(catalog.names, lucideAliases(catalog), await fetchLucidePopularity());
  const rankings = {
    lucideVersion: catalog.version,
    source: LUCIDE_ICONS_URL,
    retrievedAt: new Date().toISOString(),
    ranking: POPULARITY_RANKING,
    icons,
  };
  await Bun.write(rankingsPath, `${JSON.stringify(rankings)}\n`);
  console.log(`Wrote ${path.relative(root, rankingsPath)} for Lucide ${catalog.version}: ${icons.length} icons ranked by popularity`);
  if (unlisted.length > 0) {
    console.log(`Not on lucide.dev yet, ranked with zero popularity: ${unlisted.join(", ")}`);
  }
}

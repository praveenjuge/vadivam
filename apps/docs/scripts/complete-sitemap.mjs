import path from "node:path";
import { icons } from "vadivam/manifest";
import { iconLastmods } from "./icon-lastmods.mjs";
import { docsPaths, fromRoot } from "./paths.mjs";

const xmlEscape = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const asArray = (value) =>
  Array.isArray(value) ? value : value ? [value] : [];

export function completeSitemap(xml, iconNames, iconLastmod = {}) {
  const entries = asArray(Bun.XML.parse(xml).urlset?.url);
  const locs = entries.map(({ loc }) => loc);
  if (!locs.length) throw new Error("Generated sitemap contains no URLs");
  if (new Set(locs).size !== locs.length) {
    throw new Error("Generated sitemap contains duplicate URLs");
  }

  const origin = new URL(locs[0]).origin;
  const byLocation = new Map(entries.map((entry) => [entry.loc, entry]));
  for (const name of iconNames) {
    const loc = `${origin}/icons/${encodeURIComponent(name)}`;
    if (byLocation.has(loc)) throw new Error(`Duplicate icon URL: ${loc}`);
    const lastmod = iconLastmod[name];
    byLocation.set(loc, lastmod ? { loc, lastmod } : { loc });
  }

  const expectedCount = entries.length + iconNames.length;
  if (byLocation.size !== expectedCount) {
    throw new Error(
      `Expected ${expectedCount} sitemap URLs, found ${byLocation.size}`,
    );
  }

  const rows = [...byLocation.values()]
    .sort((a, b) => a.loc.localeCompare(b.loc))
    .map(({ loc, lastmod }) => {
      const modified = lastmod
        ? `<lastmod>${xmlEscape(String(lastmod))}</lastmod>`
        : "";
      return `  <url><loc>${xmlEscape(loc)}</loc>${modified}</url>`;
    });
  const output = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;

  return output;
}

export async function completeSitemapFiles() {
  const sitemapPath = path.join(fromRoot(docsPaths.client), "sitemap.xml");
  const xml = await Bun.file(sitemapPath).text();
  const lastmods = iconLastmods();
  const iconNames = icons.map(({ name }) => name);
  await Bun.write(
    sitemapPath,
    completeSitemap(xml, iconNames, Object.fromEntries(lastmods)),
  );
  const applied = iconNames.filter((name) => lastmods.has(name)).length;
  console.log(
    `Completed sitemap.xml with ${icons.length} icon URLs (${applied} carrying lastmod).`,
  );
}

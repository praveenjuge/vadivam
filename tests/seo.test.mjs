import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { icons } from "vadivam/manifest";
import docsConfig from "../apps/docs/blume.config.ts";
import { agentPrompt } from "../apps/docs/pages/_lib/agent-prompt.ts";
import { docsPaths, fromRoot, repoRoot as root } from "../apps/docs/scripts/paths.mjs";
import { frameworks, siteUrl as site } from "../scripts/packages.mjs";
import { gridChunkSize } from "../scripts/web-data.mjs";
import { tagAttributes } from "./helpers.mjs";

const dist = fromRoot(docsPaths.client);
const readDist = (...segments) =>
  readFileSync(path.join(dist, ...segments), "utf8");

/** The `content` of each <meta> with the given `property` or `name`. */
const metaContent = (html, key) =>
  tagAttributes(html, "meta")
    .filter((meta) => meta.property === key || meta.name === key)
    .map((meta) => meta.content);
/** The `href` of each <link> with the given `rel`. */
const linkHrefs = (html, rel) =>
  tagAttributes(html, "link")
    .filter((link) => link.rel === rel)
    .map((link) => link.href);
/** The routes of the pages built under a folder of the site, as site URLs. */
const builtPages = (folder) =>
  readdirSync(path.join(dist, folder), { recursive: true })
    .filter((file) => path.basename(file) === "index.html")
    .map((file) => [site, folder, ...path.dirname(file).split(path.sep)].filter((part) => part !== ".").join("/"));

/** The names of the icons in the current commit. */
const committedIcons = () => {
  const files = execFileSync("git", ["ls-tree", "--name-only", "HEAD", "icons/"], { cwd: root, encoding: "utf8" });
  return new Set(files.trim().split("\n").map((file) => path.basename(file, ".svg")));
};

/** Parse every inline JSON-LD script and flatten all @graph nodes. */
function jsonLdNodes(html) {
  const graphs = [
    ...html.matchAll(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    ),
  ].map(({ 1: json }) => JSON.parse(json));
  return graphs.flatMap(({ "@graph": graph }) => graph ?? [graph]);
}

describe("website SEO", () => {
  test.each(["activity", "person-wheelchair-mobility"])(
    "%s has one self-canonical URL across metadata",
    (name) => {
      const html = readDist("icons", name, "index.html");
      const url = `${site}/icons/${name}`;
      expect(linkHrefs(html, "canonical")).toEqual([url]);
      expect(metaContent(html, "og:url")).toEqual([url]);
      expect(metaContent(html, "og:image")).toEqual([`${site}/og.png`]);
      expect(metaContent(html, "twitter:site")).toEqual(["@praveenjuge"]);
      expect(metaContent(html, "twitter:creator")).toEqual(["@praveenjuge"]);
      expect(jsonLdNodes(html).find(({ "@type": type }) => type === "WebPage")?.url).toBe(url);
    },
  );

  test.each(["activity", "person-wheelchair-mobility"])(
    "%s links an ImageObject as its primary image",
    (name) => {
      const nodes = jsonLdNodes(readDist("icons", name, "index.html"));
      const byId = new Map(nodes.map((node) => [node["@id"], node]));
      const page = nodes.find(({ "@type": type }) => type === "WebPage");
      const imageId = `${site}/icons/${name}#image`;
      expect(page?.primaryImageOfPage).toEqual({ "@id": imageId });
      expect(byId.get(imageId)).toMatchObject({
        "@type": "ImageObject",
        contentUrl: `${site}/icons/${name}.svg`,
        encodingFormat: "image/svg+xml",
      });
    },
  );

  test("homepage declares JSON-LD before the bulky icon grid", () => {
    const html = readDist("index.html");
    const ldIndex = html.indexOf('type="application/ld+json"');
    const gridIndex = html.indexOf('id="iconGrid"');
    expect(ldIndex).toBeGreaterThan(-1);
    expect(gridIndex).toBeGreaterThan(-1);
    // Crawlers that truncate the response must still see the identity graph.
    expect(ldIndex).toBeLessThan(gridIndex);
    // Measure bytes through the closing tag, since crawlers truncate bytes.
    const ldEnd = html.indexOf("</script>", ldIndex) + "</script>".length;
    expect(Buffer.byteLength(html.slice(0, ldEnd), "utf8")).toBeLessThan(
      64 * 1024,
    );
    expect(jsonLdNodes(html).map((node) => node["@type"])).toEqual([
      "WebSite",
      "WebPage",
      "SoftwareApplication",
    ]);
  });

  test("homepage stays lean: path-only tiles, lazy tags, and a size budget", () => {
    const html = readDist("index.html");
    // Tiles carry only path data; presentation attributes live in CSS. A click
    // opens the drawer, so tiles opt out of Astro's hover prefetch.
    expect(html).toContain('<a href="/icons/activity" aria-label="activity" data-astro-prefetch="false"><svg viewBox="0 0 24 24"><path');
    // Tiles render in chunks so off-screen chunks skip style and layout.
    const chunks = [...html.matchAll(/<div class="icon-chunk" data-solid="\/(icon-data\/solid-\d+\.[0-9a-f]{10}\.json)">/g)];
    expect(chunks).toHaveLength(Math.ceil(icons.length / gridChunkSize));
    expect(html).toContain(`style="--chunk-size: ${gridChunkSize}"`);
    expect(Buffer.byteLength(html, "utf8")).toBeLessThan(1024 * 1024);
    // Each chunk's solid paths load on demand, in tile order.
    const solid = chunks.flatMap(([, file]) => JSON.parse(readDist(file)));
    expect(solid).toEqual(icons.map((icon) => icon.solid.iconNode.map(([, { d }]) => d)));
    // Tags and categories load on demand, so they never weigh down the HTML.
    expect(html).not.toContain("heart rate monitor");
    const indexPath = html.match(/data-index="\/(icon-data\/search\.[0-9a-f]{10}\.json)"/)?.[1];
    expect(indexPath).toBeDefined();
    const index = JSON.parse(readDist(indexPath));
    expect(index.icons.map(([name]) => name)).toEqual(icons.map((icon) => icon.name));
    expect(index.icons.find(([name]) => name === "activity")[1]).toContain("heart rate monitor");
    // Tags are arrays, so tags containing separators such as "->|" survive.
    expect(index.icons.find(([name]) => name === "arrow-right-to-line")[1]).toContain("->|");
    expect(index.categories.arrows).toBe("Arrows");
  });

  test("homepage icon data is served from the asset layer and cached for good", () => {
    // Content-hashed names change whenever the data does.
    const rules = JSON.parse(
      readFileSync(fromRoot(docsPaths.generatedConfig), "utf8"),
    ).assets?.run_worker_first;
    expect(rules).toContain("!/icon-data/*");
    expect(readDist("_headers")).toMatch(
      /^\/icon-data\/\*\n {2}Cache-Control: public, max-age=31536000, immutable$/m,
    );
  });

  test("icon pages show Lucide tags and categories with filter links", () => {
    const html = readDist("icons", "activity", "index.html");
    expect(html).toContain('href="/?q=pulse"');
    expect(html).toContain('href="/?category=medical"');
    expect(html).toContain("data-customizer");
  });

  test("homepage and icon pages date their WebPage from icon history", () => {
    const pages = [
      readDist("index.html"),
      readDist("icons", "activity", "index.html"),
    ];
    for (const html of pages) {
      const page = jsonLdNodes(html).find(
        ({ "@type": type }) => type === "WebPage",
      );
      expect(page?.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  test("docs publish the hand-written agent skill and a site footer", () => {
    const skill = readDist("skill.md");
    expect(skill).toStartWith("---\nname: vadivam-icons\n");
    expect(skill).toContain("## Gotchas");
    const html = readDist("docs", "index.html");
    expect(html).toContain('href="https://icon-sets.iconify.design/vadivam/"');
    expect(html).toContain('href="https://x.com/praveenjuge"');
  });

  test("homepage keeps WebSite identity without obsolete SearchAction markup", () => {
    const html = readDist("index.html");
    expect(html).toContain('"@type":"WebSite"');
    expect(html).not.toContain("SearchAction");
    // Read copy from its source so rewording the homepage never breaks this test.
    expect(metaContent(html, "description")).toEqual([docsConfig.description]);
    expect(metaContent(html, "twitter:site")).toEqual(["@praveenjuge"]);
    expect(metaContent(html, "twitter:creator")).toEqual(["@praveenjuge"]);
    expect(html).toContain('id="agentPromptCopy"');
    // The prompt ships in a hidden, read-only textarea that the copy button
    // reveals with its text selected when the browser blocks the clipboard.
    expect(html).toMatch(/<textarea[^>]*id="agentPromptText"[^>]*readonly[^>]*hidden[^>]*>/);
    expect(html).toContain(`>${agentPrompt.split("\n")[0]}`);
    expect(html).toContain('href="/icons/activity"');
    expect(html).toContain('data-tab="react-native"');
    expect(html).toContain("vadivam-react-native");
  });

  test("icon pages include a React Native usage snippet", () => {
    const html = readDist("icons", "activity", "index.html");
    expect(html).toContain("vadivam-react-native");
    expect(html).toContain('data-title="React Native"');
  });

  test("icon pages install each framework's own package and link related icons", () => {
    const html = readDist("icons", "bell", "index.html");
    expect(html).toContain('data-install="vue">npm install vadivam-vue</code>');
    expect(html).toContain('data-install="react-native">npm install vadivam-react-native react-native-svg</code>');
    expect(html).toContain('data-install="core">npm install vadivam</code>');
    expect(html).toContain(`https://cdn.jsdelivr.net/npm/vadivam@`);
    expect(html).toContain('class="related-tile" href="/icons/bell-ring"');
    expect(html).toContain('rel="prev"');
    expect(html).toContain('rel="next"');
  });

  test("homepage declares the library as a free SoftwareApplication", () => {
    const app = jsonLdNodes(readDist("index.html")).find(
      ({ "@type": type }) => type === "SoftwareApplication",
    );
    const { version } = JSON.parse(
      readFileSync(path.join(root, "package.json"), "utf8"),
    );
    expect(app).toMatchObject({
      "@id": `${site}#software`,
      applicationCategory: "DesignApplication",
      operatingSystem: "Any",
      softwareVersion: version,
      screenshot: `${site}/preview.png`,
      license: "https://github.com/praveenjuge/vadivam/blob/main/LICENSE",
      author: { "@type": "Person", name: "Praveen Juge" },
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
  });

  test("robots allows search, AI grounding, and AI training", () => {
    expect(readDist("robots.txt")).toContain(
      "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    );
  });

  test("llms index includes the custom icon catalog homepage", () => {
    const llms = readDist("llms.txt");
    expect(llms).toContain(`- [Browse all Vadivam icons](${site}/)`);
    expect(llms.split(`](${site}/)`)).toHaveLength(2);
  });

  test("dynamic icon pages share a valid social image", () => {
    const image = readFileSync(path.join(dist, "og.png"));
    expect(image.subarray(1, 4).toString()).toBe("PNG");
    expect(image.readUInt32BE(16)).toBe(1200);
    expect(image.readUInt32BE(20)).toBe(630);
  });

  test("changelog renders GitHub releases with a discoverable RSS feed", () => {
    const html = readDist("changelog", "index.html");
    const feed = new XMLParser().parse(readDist("changelog", "rss.xml"));
    const releases = Array.isArray(feed.rss.channel.item)
      ? feed.rss.channel.item
      : [feed.rss.channel.item];

    expect(html).toContain("<h1>Changelog</h1>");
    expect(html).toContain('href="/changelog">Changelog</a>');
    expect(linkHrefs(html, "alternate")).toContain("/changelog/rss.xml");
    expect(releases.length).toBeGreaterThan(0);
    expect(html).toContain(`href="${new URL(releases[0].link).pathname}"`);
  });

  test("sitemap contains exactly the homepage, docs, changelog, and canonical icon routes", () => {
    const xml = readDist("sitemap.xml");
    expect(XMLValidator.validate(xml)).toBe(true);
    const parsed = new XMLParser().parse(xml);
    const entries = Array.isArray(parsed.urlset.url)
      ? parsed.urlset.url
      : [parsed.urlset.url];
    const locations = entries.map(({ loc }) => loc);
    const feed = new XMLParser().parse(readDist("changelog", "rss.xml"));
    const releases = Array.isArray(feed.rss.channel.item)
      ? feed.rss.channel.item
      : [feed.rss.channel.item];
    // The RSS feed holds only the latest 50 releases, while every release
    // has a page in the sitemap, so the routes come from the built pages.
    const changelog = builtPages("changelog");
    for (const { link } of releases) expect(changelog).toContain(link);
    const docs = builtPages("docs");
    expect(docs).toContain(`${site}/docs`);
    expect(docs).toContain(`${site}/docs/installation`);
    const expected = [
      site + "/",
      ...changelog,
      ...docs,
      ...icons.map(({ name }) => `${site}/icons/${name}`),
    ].sort();
    expect(locations).toHaveLength(expected.length);
    expect(new Set(locations).size).toBe(locations.length);
    expect(locations.sort()).toEqual(expected);
    const iconEntries = entries.filter(({ loc }) =>
      loc.startsWith(`${site}/icons/`),
    );
    expect(iconEntries).toHaveLength(icons.length);
    // Dates come from git history, so only an icon that isn't committed yet has none.
    const committed = committedIcons();
    expect(committed.size).toBeGreaterThan(0);
    const undated = iconEntries.filter(({ lastmod }) => lastmod === undefined).map(({ loc }) => loc.split("/").at(-1));
    expect(undated.filter((name) => committed.has(name))).toEqual([]);
    // Dates are in the committer's time zone, which can be a day ahead of UTC.
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    for (const { lastmod } of iconEntries) {
      if (lastmod === undefined) continue;
      expect(lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(lastmod <= tomorrow).toBe(true);
    }
  });

  for (const { id, label, title = label } of frameworks) {
    test(`${id} docs have a search-focused title and compact visible heading`, () => {
      const html = readDist("docs", id, "index.html");
      const [, pageTitle] = html.match(/<title>([^<]*)<\/title>/);
      expect(pageTitle).toStartWith(`${title} Icons – `);
      expect(pageTitle).toContain("Outline");
      expect(pageTitle).toEndWith(" - Vadivam Icons");
      expect(html).toContain("free, open-source Vadivam");
      expect(html).toContain(`>${title}</h1>`);
    });
  }

  test("tracked icon counts and Cloudflare canonical policy stay aligned", () => {
    const readme = readFileSync(path.join(root, "README.md"), "utf8");
    const docsIndex = readFileSync(
      path.join(root, "apps/docs/docs/index.mdx"),
      "utf8",
    );
    const wrangler = readFileSync(
      path.join(root, "apps/docs/wrangler.jsonc"),
      "utf8",
    );
    expect(readme).toContain(
      `library of ${icons.length} pixel-perfect 24px SVG icons, each in an outline and a solid style`,
    );
    expect(docsIndex).toContain(
      `set of ${icons.length} pixel-perfect 24px icons, each in an outline and a [solid](/docs/design-guide#solid) style`,
    );
    expect(wrangler).toContain('"html_handling": "drop-trailing-slash"');
  });

  // tests/docs-worker.test.mjs asks the running Worker for Markdown and /mcp.
  test("Cloudflare serves raw Markdown files from the asset layer", () => {
    const config = JSON.parse(readFileSync(fromRoot(docsPaths.generatedConfig), "utf8"));
    const rules = config.assets?.run_worker_first ?? [];
    expect(rules).toContain("/*");
    expect(rules).toContain("!/*.md");
    expect(rules).toContain("!/*.mdx");
  });

  test("shadcn registry ships as static JSON with CORS headers", () => {
    const rules = JSON.parse(
      readFileSync(fromRoot(docsPaths.generatedConfig), "utf8"),
    ).assets?.run_worker_first;
    expect(rules).toContain("!/r/*");
    const registry = JSON.parse(readDist("r", "registry.json"));
    expect(registry.items).toHaveLength(icons.length + 1);
    expect(JSON.parse(readDist("r", "activity.json")).name).toBe("activity");
    expect(readDist("_headers")).toMatch(
      /^\/r\/\*\n {2}Access-Control-Allow-Origin: \*$/m,
    );
  });
});

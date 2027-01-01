import { describe, expect, test } from "bun:test";
import path from "node:path";
import { $ } from "bun";
import { categories, icons } from "vadivam/manifest";
import docsConfig from "../../apps/docs/blume.config.ts";
import { agentPrompt } from "../../apps/docs/pages/_lib/agent-prompt.ts";
import {
  docsPaths,
  fromRoot,
  repoRoot as root,
} from "../../apps/docs/scripts/paths.mjs";
import { frameworks, siteUrl as site } from "../../scripts/packages.mjs";
import { layeredIconSvg, styles } from "../../scripts/icon-styles.mjs";
import { iconDataFiles } from "../../scripts/web-data.mjs";
import { shelfIcons } from "../../apps/docs/pages/_lib/landing/shelves.ts";
import { tagAttributes } from "../helpers.mjs";

const dist = fromRoot(docsPaths.client);
const readDist = (...segments) => Bun.file(path.join(dist, ...segments)).text();

const metaContent = (html, key) =>
  tagAttributes(html, "meta")
    .filter((meta) => meta.property === key || meta.name === key)
    .map((meta) => meta.content);
const linkHrefs = (html, rel) =>
  tagAttributes(html, "link")
    .filter((link) => link.rel === rel)
    .map((link) => link.href);
const builtPages = (folder) =>
  [...new Bun.Glob("**/index.html").scanSync(path.join(dist, folder))].map(
    (file) =>
      [site, folder, ...path.dirname(file).split(path.sep)]
        .filter((part) => part !== ".")
        .join("/"),
  );

const committedIcons = async () => {
  const files = await $`git ls-tree --name-only HEAD icons/`.cwd(root).text();
  return new Set(
    files
      .trim()
      .split("\n")
      .map((file) => path.basename(file, ".svg")),
  );
};

function jsonLdNodes(html) {
  const graphs = [
    ...html.matchAll(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    ),
  ].map(({ 1: json }) => JSON.parse(json));
  return graphs.flatMap((data) => data["@graph"] ?? [data]);
}

describe("website SEO", () => {
  test.each(["activity", "person-wheelchair-mobility"])(
    "%s has one self-canonical URL across metadata",
    async (name) => {
      const html = await readDist("icons", name, "index.html");
      const url = `${site}/icons/${name}`;
      expect(linkHrefs(html, "canonical")).toEqual([url]);
      expect(metaContent(html, "og:url")).toEqual([url]);
      expect(metaContent(html, "og:image")).toEqual([`${site}/og.png`]);
      expect(metaContent(html, "twitter:site")).toEqual(["@praveenjuge"]);
      expect(metaContent(html, "twitter:creator")).toEqual(["@praveenjuge"]);
      expect(
        jsonLdNodes(html).find(({ "@type": type }) => type === "WebPage")?.url,
      ).toBe(url);
    },
  );

  test.each(["activity", "person-wheelchair-mobility"])(
    "%s links an ImageObject as its primary image",
    async (name) => {
      const nodes = jsonLdNodes(await readDist("icons", name, "index.html"));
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

  test.each([
    ["homepage", ["index.html"], ["WebSite", "WebPage", "SoftwareApplication"]],
    ["icon catalog", ["icons", "index.html"], ["CollectionPage"]],
  ])("%s declares JSON-LD before its bulky markup", async (_, file, types) => {
    const html = await readDist(...file);
    const ldIndex = html.indexOf('type="application/ld+json"');
    expect(ldIndex).toBeGreaterThan(-1);
    const ldEnd = html.indexOf("</script>", ldIndex) + "</script>".length;
    expect(ldEnd).toBeLessThan(html.search(/class="[^"]*icon-tiles"/));
    expect(Buffer.byteLength(html.slice(0, ldEnd), "utf8")).toBeLessThan(
      64 * 1024,
    );
    expect(jsonLdNodes(html).map((node) => node["@type"])).toEqual(types);
  });

  test("icon catalog stays lean: path-only tiles, lazy tags, and a size budget", async () => {
    const html = await readDist("icons", "index.html");
    expect(html).toContain(
      '<a href="/icons/activity" aria-label="activity" data-astro-prefetch="false"><svg viewBox="0 0 24 24"><path',
    );
    const { chunks } = iconDataFiles(icons, categories);
    expect(Buffer.byteLength(html, "utf8")).toBeLessThan(1024 * 1024);
    for (const style of ["solid", "duotone"]) {
      const files = Array.from(
        html.matchAll(
          new RegExp(
            `data-${style}="/(icon-data/${style}-\\d+\\.[0-9a-f]{10}\\.json)"`,
            "g",
          ),
        ),
        ([, file]) => file,
      );
      expect(files).toHaveLength(chunks.length);
      for (const [index, { icons: members }] of chunks.entries()) {
        const drawings = JSON.parse(await readDist(files[index]));
        expect(Object.keys(drawings)).toEqual(members.map(({ name }) => name));
        for (const icon of members)
          expect(layeredIconSvg(styles[style], drawings[icon.name])).toBe(
            icon[style].svg,
          );
      }
    }
    expect(html).not.toContain("heart rate monitor");
    const indexPath = html.match(
      /data-index="\/(icon-data\/search\.[0-9a-f]{10}\.json)"/,
    )?.[1];
    expect(indexPath).toBeDefined();
    const index = JSON.parse(await readDist(indexPath));
    const tiles = [
      ...html.matchAll(/<a href="\/icons\/([a-z0-9-]+)" aria-label=/g),
    ].map(([, name]) => name);
    expect(tiles.toSorted()).toEqual(icons.map(({ name }) => name).toSorted());
    expect(index.icons.map(([name]) => name)).toEqual(tiles);
    expect(index.icons.find(([name]) => name === "activity")[1]).toContain(
      "heart rate monitor",
    );
    expect(
      index.icons.find(([name]) => name === "arrow-right-to-line")[1],
    ).toContain("->|");
    expect(index.categories.arrows).toBe("Arrows");
  });

  test("homepage stays within its size budget", async () => {
    const html = await readDist("index.html");
    expect(Buffer.byteLength(html, "utf8")).toBeLessThan(400 * 1024);
  });

  test("homepage mixes the three styles", async () => {
    const html = await readDist("index.html");
    const tiles = [
      ...html.matchAll(
        /<a href="\/icons\/([a-z0-9-]+)(?:\?style=(solid|duotone))?" aria-label=/g,
      ),
    ];
    expect(tiles.map(([, name]) => name)).toEqual(shelfIcons);
    const styleCounts = Object.values(
      Object.groupBy(tiles, ([, , style]) => style ?? "outline"),
    ).map((group) => group.length);
    expect(styleCounts).toHaveLength(3);
    expect(Math.max(...styleCounts) - Math.min(...styleCounts)).toBeLessThan(2);
  });

  test("homepage forwards links from when the catalog lived there", async () => {
    const html = await readDist("index.html");
    const script = html.match(
      /<script>([^<]*location\.replace\([^<]*)<\/script>/,
    )?.[1];
    expect(script).toBeDefined();
    const visit = (search) => {
      let target = null;
      new Function("location", script)({
        search,
        replace: (url) => (target = url),
      });
      return target;
    };
    expect(visit("?q=ship&style=solid")).toBe("/icons?q=ship&style=solid");
    expect(visit("?utm_source=x&category=medical")).toBe(
      "/icons?utm_source=x&category=medical",
    );
    expect(visit("?icon=sun")).toBe("/icons?icon=sun");
    expect(visit("?utm_source=x")).toBeNull();
  });

  test("homepage icon data is served from the asset layer and cached for good", async () => {
    const rules = (await Bun.file(fromRoot(docsPaths.generatedConfig)).json())
      .assets?.run_worker_first;
    expect(rules).toContain("!/icon-data/*");
    expect(await readDist("_headers")).toMatch(
      /^\/icon-data\/\*\n {2}Cache-Control: public, max-age=31536000, immutable$/m,
    );
  });

  test("icon pages show Lucide tags and categories with filter links", async () => {
    const html = await readDist("icons", "activity", "index.html");
    expect(html).toContain('href="/icons?q=pulse"');
    expect(html).toContain('href="/icons?category=medical"');
    expect(html).toContain("data-customizer");
  });

  test("homepage and icon pages date their WebPage from icon history", async () => {
    const pages = [
      await readDist("index.html"),
      await readDist("icons", "activity", "index.html"),
    ];
    for (const html of pages) {
      const page = jsonLdNodes(html).find(
        ({ "@type": type }) => type === "WebPage",
      );
      expect(page?.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  test("docs publish the hand-written agent skill and a site footer", async () => {
    const skill = await readDist("skill.md");
    expect(skill).toStartWith("---\nname: vadivam-icons\n");
    expect(skill).toContain("## Gotchas");
    const html = await readDist("docs", "index.html");
    for (const [label, href] of [
      ["npm", "https://www.npmjs.com/package/vadivam"],
      ["Iconify", "https://icon-sets.iconify.design/vadivam/"],
      ["X", "https://x.com/praveenjuge"],
    ])
      expect(html).toContain(`href="${href}" aria-label="${label}"`);
  });

  test("homepage keeps WebSite identity without obsolete SearchAction markup", async () => {
    const html = await readDist("index.html");
    expect(html).toContain('"@type":"WebSite"');
    expect(html).not.toContain("SearchAction");
    expect(metaContent(html, "description")).toEqual([docsConfig.description]);
    expect(metaContent(html, "twitter:site")).toEqual(["@praveenjuge"]);
    expect(metaContent(html, "twitter:creator")).toEqual(["@praveenjuge"]);
    expect(html).toContain('id="agentPromptCopy"');
    expect(html).toMatch(
      /<textarea[^>]*id="agentPromptText"[^>]*readonly[^>]*hidden[^>]*>/,
    );
    expect(html).toContain(`>${agentPrompt.split("\n")[0]}`);
    expect(html).toContain('href="/icons"');
    for (const { documentation } of frameworks)
      expect(html).toContain(`href="${documentation}"`);
  });

  test("icon pages include a React Native usage snippet", async () => {
    const html = await readDist("icons", "activity", "index.html");
    expect(html).toContain("vadivam-react-native");
    expect(html).toContain('data-title="React Native"');
  });

  test("icon pages install each framework's own package and link related icons", async () => {
    const html = await readDist("icons", "bell", "index.html");
    expect(html).toContain('data-install="vue">npm install vadivam-vue</code>');
    expect(html).toContain(
      'data-install="react-native">npm install vadivam-react-native react-native-svg</code>',
    );
    expect(html).toContain('data-install="core">npm install vadivam</code>');
    expect(html).toContain(`https://cdn.jsdelivr.net/npm/vadivam@`);
    expect(html).toContain('class="related-tile" href="/icons/bell-ring"');
    expect(html).toContain('rel="prev"');
    expect(html).toContain('rel="next"');
  });

  test("homepage declares the library as a free SoftwareApplication", async () => {
    const app = jsonLdNodes(await readDist("index.html")).find(
      ({ "@type": type }) => type === "SoftwareApplication",
    );
    const { version } = await Bun.file(path.join(root, "package.json")).json();
    expect(app).toMatchObject({
      "@id": `${site}#software`,
      applicationCategory: "DesignApplication",
      operatingSystem: "Any",
      softwareVersion: version,
      screenshot: `${site}/og.png`,
      license: "https://github.com/praveenjuge/vadivam/blob/main/LICENSE",
      author: { "@type": "Person", name: "Praveen Juge" },
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
  });

  test("robots allows search, AI grounding, and AI training", async () => {
    expect(await readDist("robots.txt")).toContain(
      "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    );
  });

  test("llms index includes the custom icon catalog", async () => {
    const llms = await readDist("llms.txt");
    expect(llms.split(`](${site}/icons)`)).toHaveLength(2);
  });

  test("dynamic icon pages share a valid social image", async () => {
    const image = Buffer.from(
      await Bun.file(path.join(dist, "og.png")).bytes(),
    );
    expect(image.subarray(1, 4).toString()).toBe("PNG");
    expect(image.readUInt32BE(16)).toBe(2400);
    expect(image.readUInt32BE(20)).toBe(1260);
  });

  test("changelog renders GitHub releases with a discoverable RSS feed", async () => {
    const html = await readDist("changelog", "index.html");
    const feed = Bun.XML.parse(await readDist("changelog", "rss.xml"));
    const releases = Array.isArray(feed.rss.channel.item)
      ? feed.rss.channel.item
      : [feed.rss.channel.item];

    expect(html).toMatch(/<h1[^>]*>What’s <em[^>]*>new\.<\/em><\/h1>/);
    expect(html).toContain('href="/changelog">Changelog</a>');
    expect(linkHrefs(html, "alternate")).toContain("/changelog/rss.xml");
    expect(releases.length).toBeGreaterThan(0);
    for (const { link } of releases)
      expect(html).toContain(`href="${new URL(link).pathname}"`);
  });

  test("sitemap contains exactly the homepage, catalog, docs, changelog, and canonical icon routes", async () => {
    const xml = await readDist("sitemap.xml");
    const parsed = Bun.XML.parse(xml);
    const entries = Array.isArray(parsed.urlset.url)
      ? parsed.urlset.url
      : [parsed.urlset.url];
    const locations = entries.map(({ loc }) => loc);
    const feed = Bun.XML.parse(await readDist("changelog", "rss.xml"));
    const releases = Array.isArray(feed.rss.channel.item)
      ? feed.rss.channel.item
      : [feed.rss.channel.item];
    const changelog = builtPages("changelog");
    for (const { link } of releases) expect(changelog).toContain(link);
    const docs = builtPages("docs");
    expect(docs).toContain(`${site}/docs`);
    expect(docs).toContain(`${site}/docs/installation`);
    const expected = [
      site + "/",
      `${site}/icons`,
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
    const committed = await committedIcons();
    expect(committed.size).toBeGreaterThan(0);
    const undated = iconEntries
      .filter(({ lastmod }) => lastmod === undefined)
      .map(({ loc }) => loc.split("/").at(-1));
    expect(undated.filter((name) => committed.has(name))).toEqual([]);
    // Dates are in the committer's time zone, which can be a day ahead of UTC.
    const tomorrow = new Date(Date.now() + 86_400_000)
      .toISOString()
      .slice(0, 10);
    for (const { lastmod } of iconEntries) {
      if (lastmod === undefined) continue;
      expect(lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(lastmod <= tomorrow).toBe(true);
    }
  });

  for (const { id, label, title = label } of frameworks) {
    test(`${id} docs have a search-focused title and compact visible heading`, async () => {
      const html = await readDist("docs", id, "index.html");
      const [, pageTitle] = html.match(/<title>([^<]*)<\/title>/);
      expect(pageTitle).toStartWith(`${title} Icons – `);
      expect(pageTitle).toMatch(/Outline, Solid, Duotone|24px ImageVectors/);
      expect(pageTitle).toEndWith(" - Vadivam Icons");
      expect(html).toContain("free, open-source Vadivam");
      expect(html).toContain(`>${title}</h1>`);
    });
  }

  test("no page's search or social text leaves out a style", async () => {
    const pages = ["index.html", "icons/index.html", "icons/house/index.html"];
    for (const file of new Bun.Glob("docs/**/index.html").scanSync(dist))
      pages.push(file);
    const partial = [];
    for (const page of pages) {
      const html = await readDist(page);
      const texts = [
        html.match(/<title>([^<]*)<\/title>/)?.[1],
        ...[
          "description",
          "og:title",
          "og:description",
          "og:image:alt",
        ].flatMap((key) => metaContent(html, key)),
        ...jsonLdNodes(html).flatMap(({ name, description }) => [
          name,
          description,
        ]),
      ];
      for (const text of new Set(texts.filter(Boolean))) {
        const named = Object.keys(styles).filter((id) =>
          new RegExp(`\\b${id}\\b`, "i").test(text),
        );
        if (named.includes("outline") && named.length < 3)
          partial.push(`${page}: ${text}`);
      }
    }
    expect(partial).toEqual([]);
  });

  test("tracked icon counts and Cloudflare canonical policy stay aligned", async () => {
    const readme = await Bun.file(path.join(root, "README.md")).text();
    const docsIndex = await Bun.file(
      path.join(root, "apps/docs/docs/index.mdx"),
    ).text();
    const wrangler = await Bun.file(
      path.join(root, "apps/docs/wrangler.jsonc"),
    ).text();
    expect(readme).toContain(
      `library of ${icons.length} pixel-perfect 24px SVG icons, each in an outline, a solid, and a duotone style`,
    );
    expect(docsIndex).toContain(
      `set of ${icons.length} pixel-perfect 24px icons, each in an outline, a [solid](/docs/design-guide#solid), and a [duotone](/docs/design-guide#duotone) style`,
    );
    expect(wrangler).toContain('"html_handling": "drop-trailing-slash"');
  });

  test("Cloudflare serves raw Markdown files from the asset layer", async () => {
    const config = await Bun.file(fromRoot(docsPaths.generatedConfig)).json();
    const rules = config.assets?.run_worker_first ?? [];
    expect(rules).toContain("/*");
    expect(rules).toContain("!/*.md");
    expect(rules).toContain("!/*.mdx");
  });

  test("shadcn registry ships as static JSON with CORS headers", async () => {
    const rules = (await Bun.file(fromRoot(docsPaths.generatedConfig)).json())
      .assets?.run_worker_first;
    expect(rules).toContain("!/r/*");
    const registry = JSON.parse(await readDist("r", "registry.json"));
    expect(registry.items).toHaveLength(icons.length + 1);
    expect(JSON.parse(await readDist("r", "activity.json")).name).toBe(
      "activity",
    );
    expect(await readDist("_headers")).toMatch(
      /^\/r\/\*\n {2}Access-Control-Allow-Origin: \*$/m,
    );
  });
});

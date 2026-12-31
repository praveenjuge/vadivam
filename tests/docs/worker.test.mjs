import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import path from "node:path";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import {
  docsPaths,
  fromRoot,
  repoRoot,
} from "../../apps/docs/scripts/paths.mjs";
import { icons } from "vadivam/manifest";
import { renamedIcons } from "../../apps/docs/scripts/icon-redirects.mjs";
import { mcpRoute } from "../../apps/docs/worker/routes.mjs";
import { notFound } from "../../apps/docs/pages/_lib/site.ts";
import { siteUrl } from "../../scripts/packages.mjs";
import { mcpToolNames } from "../helpers.mjs";

const clientDir = fromRoot(docsPaths.client);
const serverDir = fromRoot(docsPaths.server);

// Blume skips the Markdown and JSON 404 twins when pages/404.astro exists.
describe("docs 404 twins", () => {
  test("Markdown twin explains the error and links to recovery targets", async () => {
    const file = path.join(clientDir, "404.md");
    const body = await Bun.file(file).text();
    expect(body).toContain("not found");
    for (const { path: recovery } of notFound.links) {
      expect(body).toContain(`(${siteUrl}${recovery})`);
    }
  });

  test("JSON twin is a valid RFC 9457 problem document", async () => {
    const file = path.join(clientDir, "404.json");
    const body = await Bun.file(file).json();
    expect(body.status).toBe(404);
    expect(body.title).toBeTruthy();
    expect(body.code).toBe("PAGE_NOT_FOUND");
    expect(body.links.map(({ href }) => href)).toEqual(
      notFound.links.map(({ path: route }) => `${siteUrl}${route}`),
    );
  });

  test("asset routing sends missing pages to the Worker", async () => {
    const config = await Bun.file(path.join(serverDir, "wrangler.json")).json();
    expect(config.assets.directory).toBe("../client");
    const routes = config.assets.run_worker_first;
    expect(routes).toContain("/*");
    expect(routes).not.toContain("!/*");
    expect(routes).not.toContain("!/**/*.html");
  });
});

describe("renamed icon pages", () => {
  test("map every deprecated name whose icon is drawn to that icon", () => {
    const map = renamedIcons();
    const drawn = new Set(icons.map((icon) => icon.name));
    expect(map.accessibility).toBe("person-wheelchair-mobility");
    expect(map["alert-circle"]).toBe("circle-exclamation-point");
    for (const [alias, name] of Object.entries(map)) {
      expect(drawn.has(name)).toBe(true);
      expect(drawn.has(alias)).toBe(false);
    }
  });

  test("are inlined into the built Worker", async () => {
    const worker = await Bun.file(
      path.join(serverDir, "vadivam-worker.mjs"),
    ).text();
    expect(worker).toContain('"person-wheelchair-mobility"');
    expect(worker).not.toContain("icon-redirects");
  });
});

describe("built docs Worker", () => {
  let server;
  let origin;

  beforeAll(async () => {
    const node = Bun.which("node");
    if (!node) throw new Error("The docs Worker tests need Node on PATH.");
    server = Bun.spawn(
      [node, path.join(import.meta.dir, "worker-server.mjs")],
      {
        cwd: repoRoot,
        stdin: "pipe",
        stdout: "pipe",
        stderr: "inherit",
      },
    );
    let output = "";
    for await (const chunk of server.stdout.pipeThrough(
      new TextDecoderStream(),
    )) {
      output += chunk;
      origin = output.match(/^docs worker: (\S+)$/m)?.[1];
      if (origin) return;
    }
    throw new Error(
      `The docs Worker exited with ${await server.exited}:\n${output}`,
    );
  }, 60_000);

  afterAll(async () => {
    if (!server) return;
    server.stdin.end();
    const timer = setTimeout(() => server.kill(), 10_000);
    await server.exited;
    clearTimeout(timer);
  }, 30_000);

  test("serves negotiated 404s for missing pages", async () => {
    const url = `${origin}/this-page-does-not-exist`;
    for (const [accept, type, marker] of [
      ["text/markdown", "text/markdown", "# Page not found"],
      [
        "application/json",
        "application/problem+json",
        '"code":"PAGE_NOT_FOUND"',
      ],
    ]) {
      const response = await fetch(url, { headers: { Accept: accept } });
      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toStartWith(type);
      expect(response.headers.get("vary")).toContain("Accept");
      expect((await response.text()).replaceAll(/\s+/g, "")).toContain(
        marker.replaceAll(/\s+/g, ""),
      );
    }
    const browser = await fetch(url, { headers: { Accept: "text/html" } });
    expect(browser.status).toBe(404);
    expect(browser.headers.get("content-type")).toStartWith("text/html");
  });

  test("sends a trailing slash to the one canonical address", async () => {
    for (const [from, to] of [
      ["/icons/heart/?ref=old", "/icons/heart?ref=old"],
      ["/docs//", "/docs"],
      ["//example.com/", "/example.com"],
    ]) {
      const response = await fetch(`${origin}${from}`, { redirect: "manual" });
      expect(response.status).toBe(301);
      expect(response.headers.get("location")).toBe(`${origin}${to}`);
    }
    const home = await fetch(`${origin}/`, { redirect: "manual" });
    expect(home.status).toBe(200);
  });

  test("sends a renamed icon's old page to its current one", async () => {
    const response = await fetch(`${origin}/icons/accessibility?ref=old`, {
      redirect: "manual",
    });
    expect(response.status).toBe(301);
    expect(new URL(response.headers.get("location"), origin).href).toBe(
      `${origin}/icons/person-wheelchair-mobility?ref=old`,
    );
    const current = await fetch(`${origin}/icons/person-wheelchair-mobility`, {
      redirect: "manual",
    });
    expect(current.status).toBe(200);
  });

  test("serves Markdown to clients that ask for it", async () => {
    const response = await fetch(`${origin}/docs`, {
      headers: { Accept: "text/markdown" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toStartWith("text/markdown");
    expect(response.headers.get("vary")).toContain("Accept");
  });

  test(`answers MCP clients at ${mcpRoute}`, async () => {
    const client = new Client({ name: "vadivam-docs-test", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`${origin}${mcpRoute}`)),
    );
    try {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(mcpToolNames);
    } finally {
      await client.close();
    }
  });
});

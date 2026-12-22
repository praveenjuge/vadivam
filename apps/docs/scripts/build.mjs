import path from "node:path";
import { siteUrl } from "../../../scripts/packages.mjs";
import { notFound } from "../pages/_lib/site.ts";
import { completeSitemapFiles } from "./complete-sitemap.mjs";
import { buildDocsWorker, syncWranglerConfig } from "./docs-worker.mjs";
import { docsPaths, fromRoot } from "./paths.mjs";

async function writeNotFoundTwins() {
  const links = notFound.links.map(({ path: route, label }) => ({
    href: `${siteUrl}${route}`,
    label,
  }));
  const markdown = [
    `# ${notFound.title}`,
    "",
    notFound.description,
    "",
    `## ${notFound.suggestions}`,
    "",
    ...links.map(({ href, label }) => `- [${label}](${href})`),
    "",
  ].join("\n");
  const problem = {
    type: "about:blank",
    title: notFound.title,
    status: 404,
    detail: notFound.description,
    code: "PAGE_NOT_FOUND",
    resolution: `${notFound.suggestions}: ${links.map(({ href }) => href).join(", ")}`,
    links,
  };
  const publicDirectory = fromRoot(docsPaths.public);
  await Promise.all([
    Bun.write(path.join(publicDirectory, "404.md"), markdown),
    Bun.write(
      path.join(publicDirectory, "404.json"),
      `${JSON.stringify(problem, null, 2)}\n`,
    ),
  ]);
}

async function blumeBuild() {
  const child = Bun.spawn([fromRoot(docsPaths.blume), "build"], {
    cwd: fromRoot(docsPaths.docs),
    stdio: ["inherit", "inherit", "inherit"],
  });
  const exitCode = await child.exited;
  if (exitCode !== 0) process.exit(exitCode);
}

await writeNotFoundTwins();
await blumeBuild();
await buildDocsWorker();
await syncWranglerConfig();
await completeSitemapFiles();

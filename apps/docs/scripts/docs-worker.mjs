import path from "node:path";
import { blumeWorkerEntry, mcpRoute } from "../worker/routes.mjs";
import { docsPaths, fromRoot, repoRoot } from "./paths.mjs";

export const WORKER_ENTRY = "vadivam-worker.mjs";

// public/_headers (CORS, caching) only applies on the asset layer.
export const staticRules = ["!/r/*", "!/icon-data/*"];

export function withWorkerEntry(config) {
  const next = structuredClone(config);
  if (next.main !== blumeWorkerEntry && next.main !== WORKER_ENTRY) {
    throw new Error(
      `Unexpected Worker entry "${next.main}" in the generated Wrangler config`,
    );
  }
  next.main = WORKER_ENTRY;
  if (!Array.isArray(next.assets?.run_worker_first)) {
    throw new Error(
      "The generated Wrangler config has no assets.run_worker_first list",
    );
  }
  const routes = next.assets.run_worker_first.filter(
    (rule) => rule !== mcpRoute && !staticRules.includes(rule),
  );
  routes.push(...staticRules);
  next.assets.run_worker_first = routes;
  // Wrangler rejects a rule that another rule already covers.
  if (!runsWorkerFirst(routes, mcpRoute)) routes.unshift(mcpRoute);
  if (!runsWorkerFirst(routes, mcpRoute)) {
    throw new Error(`${mcpRoute} is excluded from assets.run_worker_first`);
  }
  return next;
}

function matchesRoute(rule, pathname) {
  const [first = "", ...rest] = rule.replace(/^!/, "").split("*");
  if (!pathname.startsWith(first)) return false;
  if (rest.length === 0) return pathname === first;
  let index = first.length;
  for (const [position, part] of rest.entries()) {
    if (position === rest.length - 1)
      return pathname.length - part.length >= index && pathname.endsWith(part);
    const found = pathname.indexOf(part, index);
    if (found < 0) return false;
    index = found + part.length;
  }
  return false;
}

export function runsWorkerFirst(routes, pathname) {
  const included = routes.some(
    (rule) => !rule.startsWith("!") && matchesRoute(rule, pathname),
  );
  const excluded = routes.some(
    (rule) => rule.startsWith("!") && matchesRoute(rule, pathname),
  );
  return included && !excluded;
}

export async function buildDocsWorker() {
  const blumeImport = `./${blumeWorkerEntry}`;
  const result = await Bun.build({
    entrypoints: [fromRoot(docsPaths.workerSource)],
    outdir: fromRoot(docsPaths.server),
    naming: WORKER_ENTRY,
    target: "browser",
    format: "esm",
    conditions: ["workerd", "worker", "browser"],
    minify: { syntax: true, whitespace: false, identifiers: false },
    plugins: [
      {
        name: "blume-worker-external",
        setup(build) {
          build.onResolve({ filter: /^\.\// }, ({ path: specifier }) =>
            specifier === blumeImport
              ? { path: blumeImport, external: true }
              : undefined,
          );
        },
      },
    ],
  });
  if (!result.success) {
    throw new AggregateError(result.logs, "Could not bundle the docs Worker");
  }
  const configPath = fromRoot(docsPaths.generatedConfig);
  const config = await Bun.file(configPath).json();
  await Bun.write(
    configPath,
    `${JSON.stringify(withWorkerEntry(config), null, 2)}\n`,
  );
  const output = result.outputs[0];
  console.log(
    `Bundled ${path.relative(fromRoot("."), output.path)} (${(output.size / 1024).toFixed(0)} KiB) with the MCP endpoint at ${mcpRoute}.`,
  );
}

export const GENERATED_ONLY_KEYS = [
  "configPath",
  "userConfigPath",
  "topLevelName",
  "definedEnvironments",
];

// Cloudflare Workers Builds runs `wrangler deploy` from the repository root.
export function toRootConfig(
  generated,
  {
    rootDir = repoRoot,
    generatedPath = docsPaths.generatedConfig,
    pathModule = path,
  } = {},
) {
  const config = structuredClone(generated);
  for (const key of GENERATED_ONLY_KEYS) delete config[key];

  const generatedDirectory = pathModule.dirname(
    pathModule.resolve(rootDir, generatedPath),
  );
  const toRootRelative = (target) =>
    pathModule
      .relative(rootDir, pathModule.resolve(generatedDirectory, target))
      .split(pathModule.sep)
      .join("/");

  if (typeof config.main !== "string") {
    throw new Error(`${generatedPath} is missing a "main" entry`);
  }
  config.main = toRootRelative(config.main);
  if (typeof config.assets?.directory === "string") {
    config.assets.directory = toRootRelative(config.assets.directory);
  }
  return config;
}

export async function syncWranglerConfig() {
  const generated = await Bun.file(fromRoot(docsPaths.generatedConfig)).json();
  const config = toRootConfig(generated);
  await Bun.write(
    fromRoot(docsPaths.rootConfig),
    `${JSON.stringify(config, null, 2)}\n`,
  );
  return config;
}

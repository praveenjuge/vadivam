import path from "node:path";
import { root } from "./lib/paths.mjs";
import { npmPackages } from "./packages.mjs";

const registry = "https://registry.npmjs.org";
const attempts = 3;
const retryDelayMs = 15_000;
// npm can take over five minutes to serve a version it has accepted.
const verifyTimeoutMinutes = 30;
const verifyIntervalMs = 15_000;

// `bun publish` supports neither npm Trusted Publishing nor provenance.
function npmPublish(cwd) {
  return Bun.spawnSync(["npm", "publish", "--access", "public"], { cwd });
}

function versionExists({ stderr }) {
  return /EPUBLISHCONFLICT|cannot publish over the previously published version/i.test(
    String(stderr ?? ""),
  );
}

function failureReason({ stdout, stderr }) {
  return `${stdout ?? ""}\n${stderr ?? ""}`
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("npm notice"))
    .join("\n");
}

// Signing can fail with "an equivalent entry already exists in the transparency
// log". A new publish signs with a new key.
export async function publishPackage(
  label,
  cwd,
  { publish = npmPublish, delayMs = retryDelayMs } = {},
) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let reason;
    try {
      const result = publish(cwd);
      if (result.exitCode === 0 || versionExists(result)) return true;
      reason = failureReason(result);
    } catch (error) {
      reason = error.message;
    }
    console.error(
      `npm publish failed for ${label} (attempt ${attempt} of ${attempts}):\n${reason}`,
    );
    if (attempt < attempts) await Bun.sleep(delayMs);
  }
  return false;
}

async function isPublished(name, version) {
  const response = await fetch(`${registry}/${name}/${version}`, {
    headers: { accept: "application/json", "cache-control": "no-cache" },
  });
  if (response.ok) return true;
  if (response.status === 404) return false;
  throw new Error(
    `Could not query ${name}@${version}: HTTP ${response.status}`,
  );
}

const warnAndReturnFalse = (error) => {
  console.warn(error.message);
  return false;
};

const packages = () =>
  Promise.all(
    npmPackages.map(async ({ packageName: name, directory }) => {
      const cwd = path.join(root, directory);
      const { version } = await Bun.file(path.join(cwd, "package.json")).json();
      return { name, version, cwd, label: `${name}@${version}` };
    }),
  );

export async function publishAll(publishOptions) {
  const failed = [];
  for (const { name, version, cwd, label } of await packages()) {
    if (await isPublished(name, version).catch(warnAndReturnFalse)) {
      console.log(`Already published: ${label}`);
    } else if (await publishPackage(label, cwd, publishOptions)) {
      console.log(`Submitted: ${label}`);
    } else {
      failed.push(label);
    }
  }
  if (failed.length > 0)
    throw new Error(`npm publish failed for ${failed.join(", ")}.`);
}

/** Waits until `isVisible` is true for every package, and returns the rest. */
export async function waitUntilVisible(
  entries,
  {
    isVisible = ({ name, version }) => isPublished(name, version),
    timeoutMs = verifyTimeoutMinutes * 60_000,
    intervalMs = verifyIntervalMs,
  } = {},
) {
  let pending = entries;
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const waiting = [];
    for (const entry of pending) {
      if (await isVisible(entry).catch(warnAndReturnFalse))
        console.log(`Published: ${entry.label}`);
      else waiting.push(entry);
    }
    pending = waiting;
    if (pending.length === 0 || Date.now() >= deadline) return pending;
    await Bun.sleep(intervalMs);
  }
}

async function confirmAll() {
  const missing = await waitUntilVisible(await packages());
  if (missing.length > 0)
    throw new Error(
      `${missing.map(({ label }) => label).join(", ")} did not become visible on npm within ${verifyTimeoutMinutes} minutes.`,
    );
  console.log(`Confirmed ${npmPackages.length} package versions on npm.`);
}

if (import.meta.main)
  await (process.argv[2] === "--confirm" ? confirmAll() : publishAll());

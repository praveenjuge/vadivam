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

async function publishAll() {
  const pending = new Map();
  const failed = [];
  for (const { packageName: name, directory } of npmPackages) {
    const cwd = path.join(root, directory);
    const { version } = await Bun.file(path.join(cwd, "package.json")).json();
    const label = `${name}@${version}`;
    if (await isPublished(name, version).catch(warnAndReturnFalse)) {
      console.log(`Already published: ${label}`);
    } else if (await publishPackage(label, cwd)) {
      console.log(`Submitted: ${label}`);
      pending.set(label, [name, version]);
    } else {
      failed.push(label);
    }
  }

  const deadline = Date.now() + verifyTimeoutMinutes * 60_000;
  while (pending.size > 0) {
    for (const [label, entry] of pending) {
      if (!(await isPublished(...entry).catch(warnAndReturnFalse))) continue;
      pending.delete(label);
      console.log(`Published: ${label}`);
    }
    if (pending.size === 0 || Date.now() >= deadline) break;
    await Bun.sleep(verifyIntervalMs);
  }

  const problems = [];
  if (failed.length > 0)
    problems.push(`npm publish failed for ${failed.join(", ")}.`);
  if (pending.size > 0) {
    problems.push(
      `${[...pending.keys()].join(", ")} did not become visible on npm within ${verifyTimeoutMinutes} minutes.`,
    );
  }
  if (problems.length > 0) throw new Error(problems.join("\n"));
  console.log(`Confirmed ${npmPackages.length} package versions on npm.`);
}

if (import.meta.main) await publishAll();

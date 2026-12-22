// Publishes one npm package, trying again when npm fails.
import { spawnSync } from "node:child_process";

const attempts = 3;
const retryDelayMs = 15_000;

// npm lists every file it packs. For vadivam that is over 1 MB, the default
// `maxBuffer`, and going past the limit kills npm before it uploads.
function npmPublish(cwd) {
  return spawnSync("npm", ["publish", "--access", "public"], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

// An earlier attempt or run can reach a version npm accepted but does not serve yet.
function versionExists(result) {
  return /EPUBLISHCONFLICT|cannot publish over the previously published version/i.test(result.stderr ?? "");
}

// The reason without the list of packed files. Output is null when npm could not start.
function failureReason(result) {
  const lines = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.split("\n");
  const reason = lines.filter((line) => line.trim() && !line.startsWith("npm notice"));
  if (result.error) reason.push(result.error.message);
  return reason.join("\n");
}

/**
 * Resolves to whether npm accepted the package. Signing the provenance fails
 * now and then with "an equivalent entry already exists in the transparency
 * log", when the log's reply is lost and npm sends the same entry twice. A new
 * `npm publish` signs with a new key, so it does not hit that conflict.
 */
export async function publishPackage(label, cwd, { publish = npmPublish, delayMs = retryDelayMs } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const result = publish(cwd);
    if (result.status === 0 || versionExists(result)) return true;
    console.error(`npm publish failed for ${label} (attempt ${attempt} of ${attempts}):\n${failureReason(result)}`);
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return false;
}

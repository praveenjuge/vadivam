import { appendFile } from "node:fs/promises";
import { targetsById } from "./packages.mjs";

// Maven Central rejects uploads over these monthly limits, which reset at 00:00
// UTC on the 1st: https://central.sonatype.com/publishing/usage
export const monthlyLimits = { bytes: 80_000_000, releases: 7 };
const growthAllowance = 1.05;

const [groupId, artifactId] = targetsById.compose.packageName.split(":");
const repository = `https://repo1.maven.org/maven2/${groupId.replaceAll(".", "/")}/${artifactId}`;

const month = (date) => new Date(date).toISOString().slice(0, 7);

/** `releases` lists published versions, newest first. */
export function publishDecision({ version, releases, now = new Date() }) {
  if (releases.some((release) => release.version === version))
    return {
      publish: false,
      reason: `${version} is already on Maven Central.`,
    };
  const current = releases.filter(
    ({ publishedAt }) => month(publishedAt) === month(now),
  );
  const used = current.reduce((total, { bytes }) => total + bytes, 0);
  const expected = Math.ceil((releases[0]?.bytes ?? 0) * growthAllowance);
  const usage = `${current.length} of ${monthlyLimits.releases} releases and ${(used / 1e6).toFixed(1)} of ${monthlyLimits.bytes / 1e6} MB used this month`;
  if (
    current.length >= monthlyLimits.releases ||
    used + expected > monthlyLimits.bytes
  )
    return {
      publish: false,
      deferred: true,
      reason: `${version} waits for Maven Central's monthly limit: ${usage}. The daily run publishes the newest release when it fits.`,
    };
  return { publish: true, reason: `Publishing ${version}: ${usage}.` };
}

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

async function publishedRelease(version) {
  const files = await Promise.all(
    [".aar", "-sources.jar", "-javadoc.jar"].map((suffix) =>
      request(`${repository}/${version}/${artifactId}-${version}${suffix}`, {
        method: "HEAD",
      }),
    ),
  );
  return {
    version,
    publishedAt: new Date(files[0].headers.get("last-modified")),
    bytes: files.reduce(
      (total, { headers }) => total + Number(headers.get("content-length")),
      0,
    ),
  };
}

async function publishedReleases(now) {
  const metadata = await request(`${repository}/maven-metadata.xml`);
  const versions = [
    ...(await metadata.text()).matchAll(/<version>([^<]+)<\/version>/g),
  ].map((match) => match[1]);
  const releases = [];
  for (const version of versions.reverse()) {
    const release = await publishedRelease(version);
    releases.push(release);
    if (month(release.publishedAt) !== month(now)) break;
  }
  return releases;
}

if (import.meta.main) {
  const version = process.argv[2]?.replace(/^v/, "");
  if (!version)
    throw new Error("Usage: bun scripts/maven-budget.mjs <version>");
  const now = new Date();
  const { publish, deferred, reason } = publishDecision({
    version,
    releases: await publishedReleases(now),
    now,
  });
  console.log(deferred ? `::warning::${reason}` : reason);
  if (process.env.GITHUB_OUTPUT)
    await appendFile(process.env.GITHUB_OUTPUT, `publish=${publish}\n`);
}

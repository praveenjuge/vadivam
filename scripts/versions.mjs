import path from "node:path";
import { root } from "./lib/paths.mjs";
import {
  mcpServerManifest,
  versionedNativePackages,
  releaseManifests,
  targets,
} from "./packages.mjs";

const lockfile = "bun.lock";
const readmes = [
  "README.md",
  ...targets.map(({ directory }) => `${directory}/README.md`),
];
const workspaces = releaseManifests
  .map((file) => path.dirname(file))
  .filter((directory) => directory !== ".");

function workspaceVersionRange(contents, workspace) {
  const entry = contents.indexOf(`"${workspace}": {`);
  const key = '"version": "';
  const start = contents.indexOf(key, entry) + key.length;
  if (
    entry < 0 ||
    start < key.length ||
    contents.lastIndexOf("}", start) > entry
  ) {
    throw new Error(`${lockfile} has no version for workspace ${workspace}`);
  }
  return [start, contents.indexOf('"', start)];
}

const readmeVersions = [
  {
    pattern: /og\.png(?:\?v=([^)\s"']+))?/g,
    text: (version) => `og.png?v=${version}`,
  },
  {
    pattern: /vadivam-compose:(\d+\.\d+\.\d+)/g,
    text: (version) => `vadivam-compose:${version}`,
  },
  {
    pattern: /vadivam-swift", from: "(\d+\.\d+\.\d+)"/g,
    text: (version) => `vadivam-swift", from: "${version}"`,
  },
];

const manifest = {
  read: (contents) => [JSON.parse(contents).version],
  write: (contents, version) =>
    `${JSON.stringify({ ...JSON.parse(contents), version }, null, 2)}\n`,
};

const serverManifest = {
  read(contents) {
    const server = JSON.parse(contents);
    return [server.version, ...server.packages.map((entry) => entry.version)];
  },
  write(contents, version) {
    const server = JSON.parse(contents);
    const packages = server.packages.map((entry) => ({ ...entry, version }));
    return `${JSON.stringify({ ...server, version, packages }, null, 2)}\n`;
  },
};

const lock = {
  read: (contents) =>
    workspaces.map((workspace) =>
      contents.slice(...workspaceVersionRange(contents, workspace)),
    ),
  write: (contents, version) =>
    workspaces.reduce((updated, workspace) => {
      const [start, end] = workspaceVersionRange(updated, workspace);
      return `${updated.slice(0, start)}${version}${updated.slice(end)}`;
    }, contents),
};

const readme = {
  read: (contents) =>
    readmeVersions.flatMap(({ pattern }) =>
      [...contents.matchAll(pattern)].map((match) => match[1]),
    ),
  write: (contents, version) =>
    readmeVersions.reduce(
      (updated, { pattern, text }) => updated.replace(pattern, text(version)),
      contents,
    ),
};

const versionLineOf = ({ versionFile, versionPattern, versionLine }) => ({
  read: (contents) => [contents.match(versionPattern)?.[1].trim()],
  write(contents, version) {
    if (!versionPattern.test(contents))
      throw new Error(`${versionFile} has no version line`);
    return contents.replace(versionPattern, versionLine(version));
  },
});

const versionedFiles = [
  ...releaseManifests.map((file) => [file, manifest]),
  ...versionedNativePackages.map((target) => [
    target.versionFile,
    versionLineOf(target),
  ]),
  [mcpServerManifest, serverManifest],
  [lockfile, lock],
  ...readmes.map((file) => [file, readme]),
];

const repoFile = (file) => Bun.file(path.join(root, file));

const commands = {
  async bump() {
    const { version } = await repoFile("package.json").json();
    const next = version.replace(
      /^(\d+\.\d+\.)(\d+)$/,
      (_match, prefix, patch) => `${prefix}${Number(patch) + 1}`,
    );
    if (next === version)
      throw new Error(`Unsupported version "${version}" in package.json`);
    for (const [file, { write }] of versionedFiles) {
      const original = await repoFile(file).text();
      const updated = write(original, next);
      if (updated !== original) await repoFile(file).write(updated);
    }
    process.stdout.write(next);
  },
  list() {
    console.log(versionedFiles.map(([file]) => file).join("\n"));
  },
  async check(requested) {
    const expected = requested?.replace(/^v/, "");
    if (!expected) throw new Error("Pass a release version, such as v1.2.3.");
    let count = 0;
    for (const [file, { read }] of versionedFiles) {
      for (const version of read(await repoFile(file).text())) {
        if (version !== expected)
          throw new Error(
            `${file} version ${version} does not match ${requested}`,
          );
        count += 1;
      }
    }
    console.log(`All ${count} release versions match v${expected}.`);
  },
};

const [command, ...args] = process.argv.slice(2);
if (!Object.hasOwn(commands, command ?? ""))
  throw new Error(
    `Usage: bun scripts/versions.mjs <${Object.keys(commands).join("|")}>`,
  );
await commands[command](...args);

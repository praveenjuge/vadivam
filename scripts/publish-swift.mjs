import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import { registryUrl, targetsById } from "./packages.mjs";
import { root } from "./lib/paths.mjs";

const { swift } = targetsById;
const contents = ["LICENSE", "Package.swift", "README.md", "Sources", "Tests"];
const gitignore = ".build/\n.swiftpm/\nPackage.resolved\n";

const temporaryDirectory = async () =>
  (
    await $`mktemp -d ${path.join(tmpdir(), "vadivam-swift-XXXXXX")}`.text()
  ).trim();

/** Commits the built package to its own repository and tags the version. */
export async function publishSwift({ remote, version, directory }) {
  // SwiftPM reads versions from tags, such as 1.2.3.
  const tag = version.replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+$/.test(tag))
    throw new Error(`Not a version: ${version}`);
  for (const file of [...contents, "Sources/Vadivam/Generated"])
    if (!existsSync(path.join(directory, file)))
      throw new Error(`${file} is missing; run bun run icons:build`);
  if ((await $`git ls-remote --tags ${remote} refs/tags/${tag}`.text()).trim())
    return false;

  const checkout = await temporaryDirectory();
  try {
    await $`git clone --quiet ${remote} ${checkout}`.quiet();
    await $`git symbolic-ref HEAD refs/heads/main`.cwd(checkout);
    await $`git rm -r --quiet --ignore-unmatch .`.cwd(checkout);
    for (const file of contents)
      await $`cp -R ${path.join(directory, file)} ${checkout}`;
    await Bun.write(path.join(checkout, ".gitignore"), gitignore);
    await $`git add --all`.cwd(checkout);
    const identity = [
      "-c",
      "user.name=github-actions[bot]",
      "-c",
      "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    ];
    await $`git ${identity} commit --quiet --allow-empty -m ${`v${tag}`}`.cwd(
      checkout,
    );
    await $`git ${identity} tag -a ${tag} -m ${`v${tag}`}`.cwd(checkout);
    await $`git push --quiet --atomic origin main ${`refs/tags/${tag}`}`.cwd(
      checkout,
    );
  } finally {
    await $`rm -rf ${checkout}`;
  }
  return true;
}

/** Fails when the token can't push, without changing the repository. */
export async function checkAccess(remote) {
  const checkout = await temporaryDirectory();
  try {
    await $`git init --quiet`.cwd(checkout);
    await $`git -c user.name=check -c user.email=check@localhost commit --quiet --allow-empty -m check`.cwd(
      checkout,
    );
    await $`git push --dry-run ${remote} HEAD:refs/heads/access-check`.cwd(
      checkout,
    );
  } finally {
    await $`rm -rf ${checkout}`;
  }
}

if (import.meta.main) {
  const [argument] = process.argv.slice(2);
  const { SWIFT_REPO_TOKEN: token } = process.env;
  if (!argument || !token)
    throw new Error(
      "Usage: SWIFT_REPO_TOKEN=… bun scripts/publish-swift.mjs <version|--check>",
    );
  const url = new URL(registryUrl(swift));
  url.username = "x-access-token";
  url.password = token;
  const remote = `${url}.git`;
  if (argument === "--check") {
    await checkAccess(remote);
    console.log(`The token can push to ${registryUrl(swift)}.`);
  } else {
    const published = await publishSwift({
      remote,
      version: argument,
      directory: path.join(root, swift.directory),
    });
    console.log(
      `${published ? "Published" : "Already published"}: ${swift.packageName} ${argument}`,
    );
  }
}

import { $ } from "bun";

// Nothing here reaches the Flutter, Compose or Swift packages.
const websiteFile = /^(?:apps|tests\/docs)\/|^[^/]+\.md$/;

export const needsNativeTests = (files) =>
  files.some((file) => !websiteFile.test(file));

if (import.meta.main) {
  const [base, head] = process.argv.slice(2);
  // A force push can leave a base that no longer exists, so that runs the tests.
  const diff = await $`git diff --name-only ${base} ${head}`.nothrow().quiet();
  const files = diff.text().split("\n").filter(Boolean);
  console.log(diff.exitCode !== 0 || needsNativeTests(files));
}

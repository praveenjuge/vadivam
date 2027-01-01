import { describe, expect, test } from "bun:test";
import path from "node:path";
import { repoRoot } from "./helpers.mjs";

const workflow = async (name) =>
  Bun.YAML.parse(
    await Bun.file(path.join(repoRoot, ".github/workflows", name)).text(),
  );
const ci = await workflow("icons-optimize.yml");
const release = await workflow("release.yml");
const compose = await workflow("publish-compose.yml");

const jobs = [ci, release, compose].flatMap(({ jobs }) => Object.entries(jobs));
const commands = (job) => (job.steps ?? []).map(({ run = "" }) => run);
const needs = (job) => [job.needs ?? []].flat();
const jobWith = ({ jobs }, text) =>
  Object.entries(jobs).find(([, job]) =>
    commands(job).some((run) => run.includes(text)),
  );

describe("workflows", () => {
  test("every job that draws the icon fonts restores them first", () => {
    const drawsFonts = /icons:build\s*(?:$|&&)|bun run test(?::core)?\s*$/m;
    const builders = jobs.filter(([, job]) =>
      commands(job).some((run) => drawsFonts.test(run)),
    );
    expect(builders.length).toBeGreaterThan(2);
    for (const [name, { steps }] of builders) {
      const restore = steps.findIndex(
        ({ uses }) => uses === "./.github/actions/font-cache",
      );
      const build = steps.findIndex(({ run = "" }) => drawsFonts.test(run));
      expect(restore, name).toBeGreaterThan(-1);
      expect(restore, name).toBeLessThan(build);
      // The cache key reads the font tools' versions from node_modules.
      const install = steps.findIndex(
        ({ uses, run = "" }) =>
          uses === "./.github/actions/setup" || run.includes("bun install"),
      );
      expect(install, name).toBeGreaterThan(-1);
      expect(install, name).toBeLessThan(restore);
    }
  });

  test("a release is tagged only after the native and Swift tests", () => {
    const [, tagging] = jobWith(ci, "git tag -a");
    for (const command of ["test:native", "test:swift", "bun run test"]) {
      const [tester, job] = jobWith(ci, command);
      expect(needs(tagging), command).toContain(tester);
      expect(job.if ?? "", command).not.toBe(
        "github.event_name == 'pull_request'",
      );
    }
  });

  test("a pull request compares all of its changes, not only the last push", () => {
    const { env } = ci.jobs.plan.steps.find(({ id }) => id === "native");
    expect(env.BEFORE).toBe(
      "${{ github.event_name == 'push' && github.event.before || 'HEAD^1' }}",
    );
  });

  // That job checks out the released tag, which may be older than the action.
  test("the scheduled Compose publish uses no local actions", () => {
    for (const { uses = "" } of compose.jobs.publish.steps)
      expect(uses).not.toStartWith("./");
  });

  test("the other registries don't wait for npm to serve the packages", () => {
    const [publisher] = jobWith(release, "release:publish");
    const [waiter] = jobWith(release, "release:confirm");
    expect(waiter).not.toBe(publisher);
    for (const name of ["publish-flutter", "publish-compose", "publish-swift"])
      expect(needs(release.jobs[name])).toEqual([publisher]);
  });
});

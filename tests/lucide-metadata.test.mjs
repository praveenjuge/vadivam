import { describe, expect, test } from "bun:test";
import path from "node:path";
import { $ } from "bun";
import {
  lucideAliases,
  readLucideCheckout,
} from "../scripts/lucide-metadata.mjs";
import { temporaryDirectory } from "./helpers.mjs";

async function read(icons, { tag = "1.2.3", groups = {} } = {}) {
  await using directory = await temporaryDirectory();
  const write = (file, contents) =>
    Bun.write(
      path.join(directory.path, file),
      typeof contents === "string" ? contents : JSON.stringify(contents),
    );
  await write("categories/shapes.json", { title: "Shapes", icon: "circle" });
  for (const [name, tags] of Object.entries(groups))
    await write(`groups/${name}.json`, { tags });
  for (const [name, metadata] of Object.entries(icons)) {
    await write(`icons/${name}.svg`, "<svg/>");
    await write(`icons/${name}.json`, {
      tags: [],
      categories: [],
      ...metadata,
    });
  }
  const git = (...args) =>
    $`git -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false -c tag.gpgsign=false -c core.hooksPath=/dev/null ${args}`
      .cwd(directory.path)
      .quiet();
  await git("init");
  await git("add", "-A");
  await git("commit", "-m", "icons");
  if (tag) await git("tag", tag);
  return await readLucideCheckout(directory.path);
}

describe("Lucide checkout", () => {
  test("reads names, tags, categories and aliases from a release", async () => {
    const catalog = await read(
      {
        circle: { tags: [" Round ", "round"], categories: ["shapes"] },
        disc: {
          tags: ["$extends:circle", "$group:music"],
          categories: ["$extends:circle"],
          aliases: [{ name: "record" }],
        },
      },
      { groups: { music: ["vinyl"] } },
    );
    expect(catalog.version).toBe("1.2.3");
    expect(catalog.names).toEqual(["circle", "disc"]);
    expect(catalog.categories).toEqual({ shapes: { title: "Shapes" } });
    expect(catalog.icons).toEqual({
      circle: { tags: ["round"], categories: ["shapes"] },
      disc: { tags: ["round", "vinyl"], categories: ["shapes"] },
    });
    expect(lucideAliases(catalog).get("record")).toBe("disc");
  });

  test.each([
    [
      "an unknown category",
      { circle: { categories: ["nope"] } },
      "unknown categories",
    ],
    [
      "an unknown parent",
      { circle: { tags: ["$extends:nope"] } },
      "unknown icon nope",
    ],
    [
      "an unknown group",
      { circle: { tags: ["$group:nope"] } },
      "unknown group nope",
    ],
    [
      "a cycle",
      { a: { tags: ["$extends:b"] }, b: { tags: ["$extends:a"] } },
      "cycle",
    ],
    [
      "an alias that is also an icon",
      { a: { aliases: [{ name: "b" }] }, b: {} },
      "also canonical",
    ],
    [
      "an alias with two icons",
      { a: { aliases: [{ name: "c" }] }, b: { aliases: [{ name: "c" }] } },
      "Ambiguous",
    ],
  ])("rejects %s", async (_label, icons, message) => {
    await expect(read(icons)).rejects.toThrow(message);
  });

  test("rejects a checkout that isn't on a release", async () => {
    await expect(read({ circle: {} }, { tag: null })).rejects.toThrow(
      "exact release tag",
    );
  });
});

import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import {
  publishPackage,
  waitUntilVisible,
} from "../scripts/publish-packages.mjs";

const published = { exitCode: 0, stdout: "", stderr: "" };
const conflict = {
  exitCode: 1,
  stdout: "",
  stderr:
    "npm notice 1.1kB LICENSE\nnpm error code TLOG_CREATE_ENTRY_ERROR\nnpm error error creating tlog entry - (409) an equivalent entry already exists in the transparency log\n",
};

async function publishWith(...results) {
  let attempts = 0;
  const accepted = await publishPackage("vadivam@1.0.0", ".", {
    publish: () => results[attempts++],
    delayMs: 0,
  });
  return { accepted, attempts };
}

describe("npm publishing", () => {
  let log;
  beforeEach(
    () => (log = spyOn(console, "error").mockImplementation(() => {})),
  );
  afterEach(() => log.mockRestore());

  test("publishes once when npm accepts the package", async () => {
    expect(await publishWith(published)).toEqual({
      accepted: true,
      attempts: 1,
    });
  });

  test("tries again after a transparency log conflict and logs only the reason", async () => {
    expect(await publishWith(conflict, published)).toEqual({
      accepted: true,
      attempts: 2,
    });
    expect(log.mock.calls[0][0]).toContain("TLOG_CREATE_ENTRY_ERROR");
    expect(log.mock.calls[0][0]).not.toContain("LICENSE");
  });

  test("counts a version npm already has as published", async () => {
    const exists = {
      exitCode: 1,
      stdout: "",
      stderr:
        "npm error You cannot publish over the previously published versions: 1.0.0.",
    };
    expect(await publishWith(conflict, exists)).toEqual({
      accepted: true,
      attempts: 2,
    });
  });

  test("gives up after three attempts, even when npm cannot start", async () => {
    let attempts = 0;
    const publish = () => {
      attempts++;
      throw new Error("Executable not found in $PATH: npm");
    };
    expect(
      await publishPackage("vadivam@1.0.0", ".", { publish, delayMs: 0 }),
    ).toBe(false);
    expect(attempts).toBe(3);
    expect(log.mock.calls[2][0]).toContain("not found");
  });
});

describe("waiting for npm", () => {
  let log;
  beforeEach(() => (log = spyOn(console, "log").mockImplementation(() => {})));
  afterEach(() => log.mockRestore());

  const entries = [{ label: "a@1.0.0" }, { label: "b@1.0.0" }];

  test("asks again only for the packages npm doesn't serve yet", async () => {
    const asked = [];
    const missing = await waitUntilVisible(entries, {
      isVisible: async ({ label }) => {
        asked.push(label);
        return label === "a@1.0.0" || asked.length > 3;
      },
      intervalMs: 0,
    });
    expect(missing).toEqual([]);
    expect(asked).toEqual(["a@1.0.0", "b@1.0.0", "b@1.0.0", "b@1.0.0"]);
  });

  test("returns the packages that never appear", async () => {
    const missing = await waitUntilVisible(entries, {
      isVisible: async ({ label }) => label === "a@1.0.0",
      timeoutMs: 0,
      intervalMs: 0,
    });
    expect(missing.map(({ label }) => label)).toEqual(["b@1.0.0"]);
  });
});

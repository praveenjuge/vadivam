import { afterEach, describe, expect, spyOn, test } from "bun:test";
import {
  decide as decideFromMaven,
  publishDecision,
} from "../scripts/maven-budget.mjs";

const now = new Date("2026-12-22T10:00:00Z");
const release = (version, bytes, publishedAt = "2026-12-04T13:00:00Z") => ({
  version,
  bytes,
  publishedAt,
});
const decide = (releases, date = now) =>
  publishDecision({ version: "0.0.90", releases, now: date });

describe("Maven Central monthly budget", () => {
  test("publishes a release that fits", () => {
    expect(decide([release("0.0.89", 19e6)]).publish).toBe(true);
  });

  test("defers a release that would pass the size limit", () => {
    const releases = [release("0.0.89", 40e6), release("0.0.88", 39e6)];
    expect(decide(releases)).toMatchObject({ publish: false, deferred: true });
  });

  test("defers a release that would pass the release count", () => {
    const releases = Array.from({ length: 7 }, (_, index) =>
      release(`0.0.${89 - index}`, 1e6),
    );
    expect(decide(releases)).toMatchObject({ publish: false, deferred: true });
  });

  test("starts fresh at midnight UTC on the 1st", () => {
    const releases = [release("0.0.89", 40e6), release("0.0.88", 39e6)];
    expect(decide(releases, new Date("2026-12-31T23:59:00Z")).publish).toBe(
      false,
    );
    expect(decide(releases, new Date("2027-01-01T00:00:00Z")).publish).toBe(
      true,
    );
  });
});

describe("Maven Central's replies", () => {
  let fetched;
  afterEach(() => fetched.mockRestore());

  const serve = (published, { size = "19000000" } = {}) => {
    fetched = spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (url.endsWith("maven-metadata.xml"))
        return new Response(
          Object.keys(published)
            .map((version) => `<version>${version}</version>`)
            .join("\n"),
        );
      const version = url.split("/").at(-2);
      return new Response(null, {
        headers: {
          "last-modified": published[version],
          ...(size && { "content-length": size }),
        },
      });
    });
  };

  test("skips a version Maven Central already has", async () => {
    serve({ "0.0.90": "Tue, 01 Dec 2026 10:00:00 GMT" });
    expect(await decideFromMaven("0.0.90", now)).toEqual({
      publish: false,
      reason: "0.0.90 is already on Maven Central.",
    });
  });

  test("adds up this month's releases and stops at the month before", async () => {
    serve({
      "0.0.86": "Sun, 01 Nov 2026 10:00:00 GMT",
      "0.0.87": "Mon, 30 Nov 2026 10:00:00 GMT",
      "0.0.88": "Tue, 01 Dec 2026 10:00:00 GMT",
    });
    const decision = await decideFromMaven("0.0.90", now);
    expect(decision).toMatchObject({ publish: false, deferred: true });
    expect(decision.reason).toContain("1 of 7 releases and 57.0 of 80 MB");
    expect(fetched.mock.calls.flat().join()).not.toContain("0.0.86");
  });

  test("fails instead of guessing when Maven Central sends no size", async () => {
    serve({ "0.0.89": "Tue, 01 Dec 2026 10:00:00 GMT" }, { size: null });
    await expect(decideFromMaven("0.0.90", now)).rejects.toThrow(
      "no date or size",
    );
  });

  test("fails when Maven Central is down", async () => {
    fetched = spyOn(globalThis, "fetch").mockImplementation(
      async () => new Response("", { status: 503 }),
    );
    await expect(decideFromMaven("0.0.90", now)).rejects.toThrow("HTTP 503");
  });
});

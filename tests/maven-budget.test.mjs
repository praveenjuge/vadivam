import { describe, expect, test } from "bun:test";
import { publishDecision } from "../scripts/maven-budget.mjs";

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

  test("skips a version that is already published", () => {
    const decision = decide([release("0.0.90", 19e6)]);
    expect(decision.publish).toBe(false);
    expect(decision.deferred).toBeUndefined();
  });
});

import { describe, expect, test } from "bun:test";
import { nextVersion } from "../scripts/versions.mjs";

describe("release version", () => {
  test("is the next patch unless a commit asks for another", () => {
    expect(nextVersion("0.0.99")).toBe("0.0.100");
    expect(nextVersion("0.1.0", "")).toBe("0.1.1");
    expect(nextVersion("0.0.99", "0.1.0")).toBe("0.1.0");
    expect(nextVersion("0.9.9", "1.0.0")).toBe("1.0.0");
  });

  test("never goes back, repeats or takes a malformed version", () => {
    for (const requested of ["0.1.0", "0.0.100", "v0.2.0", "0.2", "0.2.0-beta"])
      expect(() => nextVersion("0.1.0", requested)).toThrow();
  });
});

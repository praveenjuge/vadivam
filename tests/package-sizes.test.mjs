import { describe, expect, test } from "bun:test";
import { assertPackageSize, sizeLimits } from "../scripts/package-sizes.mjs";
import { npmPackages } from "../scripts/packages.mjs";

const react = {
  name: "vadivam-react",
  unpackedSize: 11.3e6,
  entryCount: 13_345,
};

describe("package sizes", () => {
  test("every npm package has a limit", () => {
    expect(Object.keys(sizeLimits).sort()).toEqual(
      npmPackages.map(({ packageName }) => packageName).sort(),
    );
  });

  test("normal growth fits, and a jump in size or files doesn't", () => {
    expect(() => assertPackageSize(react)).not.toThrow();
    // What adding duotone did to React.
    expect(() =>
      assertPackageSize({ ...react, unpackedSize: react.unpackedSize * 1.54 }),
    ).toThrow("over its limit");
    expect(() => assertPackageSize({ ...react, entryCount: 20_000 })).toThrow(
      "over its limit",
    );
  });
});

import { expect, test } from "bun:test";
import { draftDuotone } from "../scripts/duotone-draft.mjs";
import { readIcon } from "../scripts/icon-source.mjs";
import { styles } from "../scripts/icon-styles.mjs";
import hints from "../metadata/duotone-hints.json";

// One icon for each way a duotone is drawn.
test.each([
  ["house", "a filled shape"],
  ["arrow-right", "softened lines"],
  ["minus", "a single stroke"],
  ["ampersand", "a closed loop"],
  ["bell-off", "a slash"],
  ["map-pin-pen", "another icon's solid"],
])("the draft of %s, %s, is its saved duotone", async (name) => {
  const [outline, solid, duotone] = await Promise.all([
    readIcon(name, styles.outline),
    readIcon(hints.solids[name] ?? name, styles.solid),
    readIcon(name, styles.duotone),
  ]);
  expect(
    draftDuotone(outline.iconNode, solid.iconNode[0][1].d, {
      softLines: hints.lines[name],
      gap: hints.gaps[name],
      counters: hints.counters.includes(name),
      off: name.endsWith("-off"),
    }),
  ).toBe(duotone.svg);
});

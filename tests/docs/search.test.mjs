import { afterEach, expect, test } from "bun:test";
import path from "node:path";
import { docsPaths, fromRoot } from "../../apps/docs/scripts/paths.mjs";

// Blume's browser search client is built from this module, so exercising it
// here covers the code patched in patches/blume@*.patch.
const { buildOramaIndex, queryOramaIndex } = await import(
  Bun.resolveSync("blume/search/orama-index.ts", fromRoot(docsPaths.docs))
);
const records = await Bun.file(path.join(fromRoot(docsPaths.client), "blume-search.json")).json();

const { maximize } = Intl.Locale.prototype;
afterEach(() => {
  Intl.Locale.prototype.maximize = maximize;
});

test("docs search survives ICU rejecting Orama's tokenizer language", async () => {
  // Chromium 141 throws here for Orama's default language, which broke every
  // docs search until Blume's resolveLocale was patched to fall back.
  Intl.Locale.prototype.maximize = function () {
    if (this.language === "english") {
      throw new RangeError("Incorrect locale information provided");
    }
    return maximize.call(this);
  };

  const db = await buildOramaIndex(records);
  const hits = await queryOramaIndex(db, "installation", 5);
  expect(hits.map(({ route }) => route)).toContain("/docs/installation");
});

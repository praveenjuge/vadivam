import { expect, test } from "bun:test";
import { forEachConcurrently } from "../scripts/lib/concurrency.mjs";

test("forEachConcurrently throws the first failure and starts nothing after it", async () => {
  const started = [];
  const run = forEachConcurrently([30, 5, 1], 2, async (delay) => {
    started.push(delay);
    await Bun.sleep(delay);
    throw new Error(`failed after ${delay}`);
  });
  await expect(run).rejects.toThrow("failed after 5");
  expect(started).toEqual([30, 5]);
});

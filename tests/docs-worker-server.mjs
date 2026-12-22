// Serves the built docs Worker for tests/docs-worker.test.mjs and prints its
// URL. Runs on Node, because Wrangler's test harness can't answer requests
// under Bun. Unlike `wrangler dev`, the harness doesn't watch the built files:
// there are over 10,000, and macOS refuses to start workerd with that many open.
// The server stops when its stdin closes, so it never outlives the tests.
import { createTestHarness } from "wrangler";

const server = createTestHarness({ root: process.cwd(), workers: [{ configPath: "wrangler.jsonc" }] });
const { url } = await server.listen();
console.log(`docs worker: ${url.origin}`);
process.stdin.resume().once("end", async () => {
  await server.close();
  process.exit(0);
});

// Wrangler's test harness can't answer requests under Bun, so this runs on Node.
// Unlike `wrangler dev`, it doesn't watch the built files, which are more than
// macOS lets a process open.
import { createTestHarness } from "wrangler";

const server = createTestHarness({
  root: process.cwd(),
  workers: [{ configPath: "wrangler.jsonc" }],
});
const { url } = await server.listen();
console.log(`docs worker: ${url.origin}`);
process.stdin.resume().once("end", async () => {
  await server.close();
  process.exit(0);
});

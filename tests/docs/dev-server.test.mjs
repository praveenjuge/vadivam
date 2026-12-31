import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { docsPaths, fromRoot } from "../../apps/docs/scripts/paths.mjs";

const startTimeout = 120_000;

async function freePort() {
  const server = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = server;
  await server.stop(true);
  return port;
}

describe("docs dev server", () => {
  let child;
  let origin;

  beforeAll(async () => {
    const port = await freePort();
    origin = `http://localhost:${port}`;
    child = Bun.spawn(
      [fromRoot(docsPaths.blume), "dev", "--port", String(port)],
      { cwd: fromRoot(docsPaths.docs), stdout: "ignore", stderr: "inherit" },
    );
    const deadline = Date.now() + startTimeout;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`blume dev exited with code ${child.exitCode}`);
      }
      const response = await fetch(origin).catch(() => null);
      if (response) return;
      await Bun.sleep(250);
    }
    throw new Error("blume dev did not start");
  }, startTimeout + 5_000);

  afterAll(async () => {
    child?.kill();
    await child?.exited;
  });

  test.each([
    ["/", 200],
    ["/icons", 200],
    ["/icons/heart", 200],
    ["/docs", 200],
    ["/changelog", 200],
    ["/missing-page", 404],
  ])("renders %s", async (route, status) => {
    const response = await fetch(`${origin}${route}`);
    expect(response.status).toBe(status);
    expect(await response.text()).toContain("<h1");
  });
});

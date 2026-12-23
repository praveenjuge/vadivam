import { describe, expect, test } from "bun:test";
import { $ } from "bun";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import manifest from "../../packages/vadivam-mcp/package.json";
import { mcpToolNames, repoRoot } from "../helpers.mjs";

const cli = `${repoRoot}/packages/vadivam-mcp/${manifest.bin["vadivam-mcp"]}`;
const runtime = Bun.which("node") ?? process.execPath;

describe("vadivam-mcp CLI", () => {
  test("is an executable Node script", async () => {
    expect(await Bun.file(cli).text()).toStartWith("#!/usr/bin/env node\n");
    expect((await Bun.file(cli).stat()).mode & 0o111).not.toBe(0);
    expect((await $`${runtime} ${cli} --version`.text()).trim()).toBe(
      manifest.version,
    );
  });

  for (const mode of [undefined, "auto"]) {
    test(`answers over stdio (${mode ?? "2025"} negotiation)`, async () => {
      const client = new Client(
        { name: "vadivam-stdio-test", version: "1.0.0" },
        mode ? { versionNegotiation: { mode } } : undefined,
      );
      await client.connect(
        new StdioClientTransport({
          command: runtime,
          args: [cli],
          stderr: "pipe",
        }),
      );
      try {
        expect(client.getServerVersion()).toMatchObject({
          name: "vadivam",
          version: manifest.version,
        });
        const { tools } = await client.listTools();
        expect(tools.map((tool) => tool.name).sort()).toEqual(mcpToolNames);
        const found = await client.callTool({
          name: "search_icons",
          arguments: { query: "trash", limit: 1 },
        });
        expect(found.structuredContent.results[0].name).toBe("trash");
        const icon = await client.callTool({
          name: "get_icon",
          arguments: { name: "trash", format: "vue" },
        });
        expect(icon.structuredContent.code).toContain('from "vadivam-vue"');
      } finally {
        await client.close();
      }
    }, 30_000);
  }
});

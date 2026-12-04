// The docs site's Worker entry. It answers the remote MCP endpoint, sends a
// renamed icon's old page to its current one, and hands every other request
// to Blume's generated Worker unchanged.
// apps/docs/scripts/docs-worker.mjs bundles this file next to Blume's build
// output, where this import (blumeWorkerEntry in routes.mjs) resolves.
import { createVadivamHttpHandler } from "vadivam-mcp";
import { renamedIcons } from "../scripts/icon-redirects.mjs" with { type: "macro" };
import blume from "./blume-worker.mjs";
import { mcpRoute } from "./routes.mjs";

// Computed when the Worker is bundled. Static `_redirects` rules would not
// apply here, because Cloudflare skips them for requests the Worker serves.
const renamed = new Map(Object.entries(renamedIcons()));

/** A 301 from a renamed icon's old page, or null for any other path. */
function renamedIconRedirect(url) {
  const current = renamed.get(url.pathname.match(/^\/icons\/([a-z0-9-]+)\/?$/)?.[1]);
  if (!current) return null;
  const target = new URL(url);
  target.pathname = `/icons/${current}`;
  return Response.redirect(target, 301);
}

// The endpoint is public, read-only, and uncredentialed, so browser-based
// MCP clients may call it from any origin.
const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-expose-headers": "mcp-session-id, mcp-protocol-version",
};

let mcp;

async function handleMcp(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
        "access-control-allow-headers":
          request.headers.get("access-control-request-headers") ??
          "content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id",
        "access-control-max-age": "86400",
      },
    });
  }
  mcp ??= createVadivamHttpHandler();
  const response = await mcp.fetch(request);
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(corsHeaders)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.pathname === mcpRoute || url.pathname === `${mcpRoute}/`) return handleMcp(request);
    return renamedIconRedirect(url) ?? blume.fetch(request, env, context);
  },
};

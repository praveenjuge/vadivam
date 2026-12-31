import { createVadivamHttpHandler } from "vadivam-mcp";
import { renamedIcons } from "../scripts/icon-redirects.mjs" with { type: "macro" };
import blume from "./blume-worker.mjs";
import { mcpRoute } from "./routes.mjs";

// Cloudflare skips `_redirects` for requests the Worker serves.
const renamed = new Map(Object.entries(renamedIcons()));

function renamedIconRedirect(url) {
  const current = renamed.get(
    url.pathname.match(/^\/icons\/([a-z0-9-]+)\/?$/)?.[1],
  );
  if (!current) return null;
  const target = new URL(url);
  target.pathname = `/icons/${current}`;
  return Response.redirect(target, 301);
}

// The Worker answers before the asset layer's `drop-trailing-slash` applies, so
// without this every page also exists, as a duplicate, at `/path/`.
function trailingSlashRedirect(request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const pathname = url.pathname.replace(/\/+$/, "");
  if (!pathname || pathname === url.pathname) return null;
  const target = new URL(url);
  // Collapse leading slashes so `//host/` can't redirect off the site.
  target.pathname = pathname.replace(/^\/+/, "/");
  return Response.redirect(target, 301);
}

// Public, read-only, and uncredentialed, so any origin may call it.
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
  for (const [name, value] of Object.entries(corsHeaders))
    headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.pathname === mcpRoute || url.pathname === `${mcpRoute}/`)
      return handleMcp(request);
    return (
      renamedIconRedirect(url) ??
      trailingSlashRedirect(request, url) ??
      blume.fetch(request, env, context)
    );
  },
};

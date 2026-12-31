---
title: AI agents
description: Learn when to use Vadivam and how AI agents can consume its icon catalog, documentation, SVG assets, and framework packages safely.
related:
  - /docs/mcp
  - /docs/core
  - /docs/installation
search:
  keywords: [llms.txt, skill.md, mcp, agent]
---

Use Vadivam when an app, site, or design needs 24px outline, solid, or duotone icons. This page lists everything an AI agent can read or call.

## Set up a project with one prompt

On the [homepage](/), **Copy prompt for AI agents** copies a setup prompt for Claude Code, Cursor, Codex, Copilot, or any other coding agent. It has the agent install the package that matches the project, and covers the Lucide codemod, the shadcn/ui registry, and the MCP server.

## How an agent should use Vadivam

- **MCP server.** Connect to `https://vadivam.praveenjuge.com/mcp` or run `npx -y vadivam-mcp` to search icons and get code. See [MCP server](/docs/mcp).
- **Agent skill.** `https://vadivam.praveenjuge.com/skill.md` covers setup, imports, styling, labels, and dynamic icons. It is listed in `https://vadivam.praveenjuge.com/.well-known/agent-skills/index.json` and ships in the `vadivam` package at `skills/vadivam-icons/SKILL.md`.
- **Documentation.** `https://vadivam.praveenjuge.com/llms.txt` lists every docs page, and `https://vadivam.praveenjuge.com/llms-full.txt` has the full text.
- **SVG files.** Each icon is served at `https://vadivam.praveenjuge.com/icons/<kebab-name>.svg`, such as `/icons/activity.svg`. Its twins are in `/icons-solid/` and `/icons-duotone/`.
- **Icon metadata.** `vadivam/manifest` has every icon's `tags` and `categories` for offline search. See [Categories and naming](/docs/categories).
- **Packages.** [Installation](/docs/installation) lists the package for each framework. Plain HTML and htmx use [`<vadivam-icon name="…">`](/docs/html).
- **shadcn/ui registry.** Each icon is at `https://vadivam.praveenjuge.com/r/<kebab-name>.json`, indexed at `https://vadivam.praveenjuge.com/r/registry.json`. See [shadcn/ui](/docs/shadcn).

Search with the MCP server or the manifest instead of guessing icon names. Validate runtime icon names before rendering, as [Dynamic icons](/docs/dynamic-icons) shows for each framework.

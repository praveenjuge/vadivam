# AGENTS.md

`apps/docs/docs` is the source of truth for the icons and packages, and its [contributing page](<apps/docs/docs/(project)/01-contributing.mdx>) lists the setup, icon steps, and checks. Read the relevant page before you change icons, packages, or docs, and update it in the same change.

## Where things are

- `icons/` and `icons-solid/` hold the SVG source from Figma, and `icons-duotone/` the drawings that `bun run icons:draft-duotone` makes from them. Everything in `dist`, `apps/docs/public/r`, and the generated sections of the docs comes from `bun run icons:build`. Never edit it by hand.
- `scripts/icons.mjs` is the icon CLI. `validateSvgContent` in `scripts/icon-source.mjs` decides what an SVG may contain. `scripts/icon-styles.mjs` is the contract every consumer shares, and must stay browser-safe.
- `scripts/packages.mjs` lists every published package, with one generator each in `scripts/generators/`. The Flutter, Compose, and Swift packages aren't npm workspaces, and releases copy the Swift package to `praveenjuge/vadivam-swift`.
- `apps/docs/scripts/build.mjs` builds the docs site and writes the root `wrangler.jsonc`. `apps/docs/worker` serves `/mcp`, which `bun run dev` doesn't.
- `apps/figma-plugin` is the public plugin, and `apps/vadivam-internal` the private one for the source file. They share `apps/figma-shared`.

## Conventions

- Use Bun's APIs in scripts and tests. Code that ships in a package, and `scripts/web-data.mjs` and the pages in `apps/docs`, must also run on Node.
- Write a comment only for an outside constraint the code can't show, or as public API docs.
- Keep one implementation path. Remove the old code when you replace behavior.
- When every icon passes a design guide rule that a script can check, enforce it in `validateSvgContent` and mark it **Checked** in the guide.
- Keep the website minimal: compact type, simple ruled sections, no nested cards. Check UI changes in a browser at desktop and mobile widths.
- Tests that need a DOM start with `// @vitest-environment happy-dom`. SSR and export tests run without one.
- Run `bun run test` before you commit.
- Never commit secrets, tokens, or `.env` files.

## Releases

After a push to `main`, CI bumps the version, tags it, and publishes every package, but only when icons or package code changed since the last release. `scripts/release-changes.mjs` decides. Website, docs, and tooling changes never start a release. A commit trailer such as `Release-As: 0.1.0` picks the version; otherwise it is the next patch. Don't publish by hand unless asked.

## Cloud environments

- `.agents/setup` installs Bun, Node, and Chromium.
- On macOS, `wrangler dev` can't start with this many built files. Use `node tests/docs/worker-server.mjs`.

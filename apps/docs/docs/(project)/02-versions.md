---
title: Versions and compatibility
description: How Vadivam packages are versioned and released together, what every release is tested against, and how to verify a published package.
related:
  - /docs/installation
  - /docs/how-icons-are-built
  - /docs/contributing
search:
  keywords: [version, upgrade, release, changelog, compatibility, provenance, peer dependencies, ssr]
---

## One version for every package

Every Vadivam package shares one version number and is released together. That includes the Flutter package on pub.dev, the Compose library on Maven Central, and the Swift package in its own [GitHub repository](https://github.com/praveenjuge/vadivam-swift). When you use more than one, keep them on the same version.

A new version is released only when icons or package code change. Changes to package READMEs ship with the next release.

Vadivam is before 1.0, so any release can change an API. Read the [changelog](/changelog) before upgrading.

A release that moves to a newer Lucide version can add icons and adopt Lucide's renamed icons. See [Categories and naming](/docs/categories).

## Tested in every release

A release is published only from a commit that passed the full test suite:

- Production builds of real apps that install the freshly built packages: Next.js, Vite with React, TanStack Start, Vue, Svelte, Solid, Angular, Astro, Preact, Qwik, Lit, and a plain HTML page with `<vadivam-icon>`. All but the three React apps are also checked in Chromium.
- React Native through an Expo app, exported for Android and iOS.
- React client rendering, React server rendering with no DOM, and Lit server rendering with Lit SSR.
- The Flutter package through `flutter analyze`, widget tests that draw every icon, and a pub.dev dry run.
- The Compose library through an Android release build and unit tests that build every icon's `ImageVector`.
- The Swift package through unit tests on macOS that build every icon's path, and builds for iOS, tvOS, watchOS, and visionOS. A release build of a small app checks that unused icons are left out.
- The [shadcn/ui registry](/docs/shadcn), installed with the real `shadcn` CLI into a fresh project.
- The [MCP server](/docs/mcp) tools, over both stdio and HTTP.

The framework versions each package supports are listed under [peer requirements](/docs/installation#peer-requirements).

## Verify a package

GitHub Actions publishes the npm packages through Trusted Publishing. Each package page on npm shows a provenance statement that links the published files to the release commit. In a project installed with `npm install` or `npm ci` (npm 9.5 or newer), check the installed packages' signatures and provenance:

```sh
npm audit signatures
```

The Compose library on Maven Central is signed.

Each [GitHub release](https://github.com/praveenjuge/vadivam/releases) also carries the matching [Figma plugin](/docs/figma-plugin) build and [Android vector drawables](/docs/compose#android-views).

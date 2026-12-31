---
name: vadivam-icons
description: "Use Vadivam, an open-source set of pixel-perfect 24px outline, solid, and duotone icons, as SVG assets, SVG strings, a sprite, an icon font, or components for web frameworks, React Native, Flutter, Jetpack Compose, and SwiftUI. Use when a task picks an icon by meaning (search by name, tag, or category), installs or imports a vadivam package (vadivam, vadivam-react, vadivam-react-native, vadivam-vue, vadivam-svelte, vadivam-solid, vadivam-angular, vadivam-astro, vadivam-preact, vadivam-qwik, vadivam-lit, the vadivam Flutter package, com.praveenjuge:vadivam-compose, the vadivam-swift Swift package), sets up the vadivam-mcp MCP server, adds an icon through the shadcn registry, sizes, colors, or labels Vadivam icons, renders an icon from a runtime name with DynamicIcon or iconNames, sets shared defaults with VadivamProvider or provideVadivamConfig, or contributes icons to Vadivam."
---

# Vadivam Icons

Vadivam is an open-source set of pixel-perfect 24px icons, each in an outline, a solid, and a duotone style. Every npm icon package is ESM-only and has tree-shakeable named and per-icon exports.

## Setup

Install only the package that matches the project:

```sh
# SVG assets, browser JavaScript, and <vadivam-icon> for plain HTML and htmx
npm install vadivam

# Web frameworks
npm install vadivam-react
npm install vadivam-vue
npm install vadivam-svelte
npm install vadivam-solid
npm install vadivam-angular
npm install vadivam-astro
npm install vadivam-preact
npm install vadivam-qwik
npm install vadivam-lit

# React Native or Expo
npm install vadivam-react-native react-native-svg

# Flutter
flutter pub add vadivam

# Jetpack Compose (build.gradle.kts): implementation("com.praveenjuge:vadivam-compose:<version>")

# SwiftUI, UIKit, or AppKit (Package.swift): .package(url: "https://github.com/praveenjuge/vadivam-swift", from: "<version>")
# and in the target's dependencies: .product(name: "Vadivam", package: "vadivam-swift")
```

Peer ranges: React 18 or newer; React Native 0.71+ with React 18–19 and `react-native-svg` 12–15; Vue 3.5; Svelte 5.56+; Solid 1.9; Angular 22; Astro 7; Preact 10.29; Qwik 2; Lit 3; Flutter 3.29+; Android API 23+ with Compose UI 1.8+; iOS 17+, macOS 14+, tvOS 17+, watchOS 10+, and visionOS 1+. See [Installation](https://vadivam.praveenjuge.com/docs/installation.md).

## Core concepts

- **Names**: icon names are kebab case in data APIs (`activity`, `arrow-right`, `trash`) and PascalCase for component imports (`Activity`, `ArrowRight`).
- **Visual defaults**: a `24 24` view box, no fill, `currentColor`, a stroke width of `2`, and round caps and joins. See [Usage](https://vadivam.praveenjuge.com/docs/usage.md).
- **Shared props** (web and React Native): `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, and `title`, plus native SVG attributes. Lit takes `label` instead of `title`, and no native attributes. Label icons with `semanticLabel` in Flutter, `contentDescription` in Compose, and `label` in SwiftUI.
- **Solid style**: every icon has a filled twin with the same name in the package's `/solid` entry, such as `import { Bell } from "vadivam-react/solid"`. It takes no stroke props. Flutter and Compose use `VadivamSolidIcons`, and SwiftUI uses `VadivamIcon(.solid.bell)`.
- **Duotone style**: every icon also has a twin in the `/duotone` entry that draws the outline over a softer second tone, such as `import { Bell } from "vadivam-react/duotone"`. The second tone follows `color`; change it with `secondaryColor` and `secondaryOpacity` (0 to 1). Flutter and Compose use `VadivamDuotoneIcons`, and SwiftUI uses `VadivamIcon(.duotone.bell)`. There is no duotone icon font.
- **Core icon nodes**: named exports of `vadivam` are icon-node arrays, not DOM elements or SVG strings.

## Common tasks

### Find the right icon

Never guess an icon name. Names follow Lucide (`trash`, `arrow-right`, `circle-check`), and every icon has search `tags` and `categories`.

- With the MCP server connected, call `search_icons` with a few words (`{ "query": "delete" }`, optionally `"category": "arrows"`), then `get_icon` with the chosen name and a `format` such as `react` or `svg`. `list_categories` lists category ids. To pick icons for a whole screen, call `suggest_icons` with a short description such as `"settings sidebar with search, profile, and logout"`.
- Without it, search the manifest:

  ```ts
  import { categories, icons } from "vadivam/manifest";

  const matches = icons.filter(
    (icon) => icon.name.includes("trash") || icon.tags.includes("delete"),
  );
  const arrows = icons.filter((icon) => icon.categories.includes("arrows"));
  ```

- Or browse `https://vadivam.praveenjuge.com/`. Each icon has a page at `/icons/<name>` and an SVG file at `/icons/<name>.svg`.

### Connect the MCP server

Use the hosted endpoint, or run the `vadivam-mcp` package over stdio, which works offline:

```sh
claude mcp add --transport http vadivam https://vadivam.praveenjuge.com/mcp
claude mcp add vadivam -- npx -y vadivam-mcp
```

Cursor uses `{ "mcpServers": { "vadivam": { "url": "https://vadivam.praveenjuge.com/mcp" } } }` in `.cursor/mcp.json`; VS Code uses `{ "servers": { "vadivam": { "type": "http", "url": "https://vadivam.praveenjuge.com/mcp" } } }` in `.vscode/mcp.json`. See [MCP server](https://vadivam.praveenjuge.com/docs/mcp.md).

### Render a known icon

```tsx
import { Activity } from "vadivam-react";

export function Status() {
  return <Activity size={20} aria-label="Activity" />;
}
```

Per-icon imports also work: `import Activity from "vadivam-react/activity";`. Use the native spelling for each framework: `className` in React, `class` in Vue, Svelte, Solid, Astro, Preact, and Qwik. Angular uses `svg[vadivamComponentName]` directives such as `<svg vadivamActivity size="20"></svg>`. Each framework has a guide at `https://vadivam.praveenjuge.com/docs/<framework>.md`: `react`, `react-native`, `vue`, `svelte`, `solid`, `angular`, `astro`, `preact`, `qwik`, `lit`, `html`, `flutter`, or `compose`.

### Set shared defaults

```tsx
import { Activity, Search, VadivamProvider } from "vadivam-react";

<VadivamProvider size={20} color="navy" strokeWidth={1.5}>
  <Activity />
  <Search color="tomato" />
</VadivamProvider>;
```

An icon's own props override provider values. Angular uses `provideVadivamConfig({ size: 20, color: "navy", strokeWidth: 1.5 })` in its providers instead. Astro, Qwik, and Lit have no provider. See [Usage](https://vadivam.praveenjuge.com/docs/usage.md#shared-defaults).

### Render an icon from a runtime name

1. Validate the string against `iconNames`:

   ```ts
   import { iconNames, type IconName } from "vadivam-react/dynamic";

   export function isIconName(value: string): value is IconName {
     return iconNames.includes(value as IconName);
   }
   ```

2. Render it with `DynamicIcon` from the package's `/dynamic` entry point:

   ```tsx
   import { DynamicIcon } from "vadivam-react/dynamic";

   <DynamicIcon name="activity" size={20} fallback={null} />;
   ```

React, React Native, Vue, Solid, Preact, and Lit export a named `DynamicIcon`; Svelte and Astro export it as the default; Angular uses the `vadivamDynamicIcon` directive. Qwik uses the `icons` registry, Flutter `VadivamIcons.all[name]`, Compose `VadivamIcons.byName(name)`, SwiftUI `VadivamIconData(named: name)`, and plain HTML `<vadivam-icon name="…">`. See [Dynamic icons](https://vadivam.praveenjuge.com/docs/dynamic-icons.md).

### Use raw SVGs without a framework

```js
import activitySvgUrl from "vadivam/icons/activity.svg"; // asset URL
import activitySvg from "vadivam/strings/activity"; // SVG markup
import { Activity, createElement } from "vadivam"; // icon node

const svg = createElement(Activity, { width: 20, height: 20, "aria-label": "Activity" });
```

`createIcons({ icons: { Activity, Search } })` replaces `<i data-vadivam="activity">` placeholders. `vadivam/sprite.svg` and `vadivam/font/vadivam.css` provide a sprite and a WOFF2 icon font. `vadivam/manifest` exports `iconNames`, `icons`, `iconsByName`, and `categories`. See [Core SVG and JavaScript](https://vadivam.praveenjuge.com/docs/core.md).

### Add an icon with shadcn

Projects that use the shadcn CLI can add one icon as a local component file:

```sh
npx shadcn@latest add https://vadivam.praveenjuge.com/r/activity.json
```

Replace `activity` with any icon name, and use `/r/solid/activity.json` or `/r/duotone/activity.json` for its twins. Prefer `vadivam-react` for many icons.

### Label or hide an icon

- Decorative icon: `<Activity aria-hidden="true" />`.
- Meaningful icon: `<Activity role="img" aria-label="Service is active" />` or `<Activity title="Service is active" />`.
- Icon-only button: name the button, `<button aria-label="Search"><Search aria-hidden="true" /></button>`.
- React Native: `<Activity accessibilityLabel="Service is active" accessible />`.

See [Accessibility](https://vadivam.praveenjuge.com/docs/accessibility.md).

## Gotchas

- Use a dynamic icon only when the name is data (a CMS field, configuration).
- `absoluteStrokeWidth` exists in every component and directive package, but not in the core `createElement` helper.
- `createIcons` adds `aria-hidden="true"` to unlabeled placeholders; `createElement` does not, so label or hide its result yourself.
- In the root `vadivam` entry point, `icons` is the component-name-to-icon-node registry and `manifest` is the metadata array; `vadivam/manifest` exports its metadata array as `icons`.
- The complete `icons` registry and the sprite load every icon. Prefer per-icon imports when download size matters.
- The core package has no `DynamicIcon`. Use `createIcons` or `<vadivam-icon>`.
- `/dynamicIconImports` module shapes are framework-specific; do not share loaded modules across framework packages.
- Do not concatenate untrusted attributes or content into `vadivam/strings/*` markup.

## Where to look

- [shadcn/ui](https://vadivam.praveenjuge.com/docs/shadcn.md): the registry namespace and the installed files.
- [Categories and naming](https://vadivam.praveenjuge.com/docs/categories.md): name forms per package and every category.
- [Design guide](https://vadivam.praveenjuge.com/docs/design-guide.md): the drawing rules every icon follows.
- [How icons are built](https://vadivam.praveenjuge.com/docs/how-icons-are-built.md): every rule an SVG must pass.
- [Contributing](https://vadivam.praveenjuge.com/docs/contributing.md): add icons or change packages.
- [llms.txt](https://vadivam.praveenjuge.com/llms.txt): every docs page. [llms-full.txt](https://vadivam.praveenjuge.com/llms-full.txt) has them in one file.

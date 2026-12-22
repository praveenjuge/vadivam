---
title: Migrate from Lucide
description: Switch from Lucide to Vadivam with one codemod. Every icon keeps its Lucide name, and each framework package mirrors the Lucide API.
related:
  - /docs/installation
  - /docs/usage
  - /docs/dynamic-icons
search:
  keywords: [lucide, lucide-react, migrate, migration, codemod, replace, drop-in]
---

Vadivam redraws Lucide's icons under the same names, on the same 24px grid with the same 2px stroke. Except for [Angular](#angular), each framework package mirrors the matching Lucide package's API. The newest Lucide icons can be missing for a release, and the codemod lists any import Vadivam doesn't export yet.

## Run the codemod

From your project root, preview the changes, then apply them:

```sh
npx vadivam migrate-lucide
npx vadivam migrate-lucide --write
```

Without `--write` it only lists the changes. Pass paths to limit the run, such as `npx vadivam migrate-lucide src --write`. The codemod skips `node_modules` and build output. It then:

- rewrites Lucide imports, dynamic `import()` calls, `require()` calls, and test mocks, including `/dynamic`, `/dynamicIconImports`, and per-icon paths
- renames `Lucide` names, such as `LucideBell` to `VadivamBell` and `createLucideIcon` to `createVadivamIcon` (a re-export keeps its public name)
- imports deprecated Lucide names under their old local name, such as `House as Home`, so the rest of the file stays as written
- replaces Lucide dependencies in each `package.json` with the matching Vadivam package
- changes `data-lucide` attributes to `data-vadivam`, and `.lucide` CSS classes to `.vadivam` in stylesheets and component `<style>` blocks

Afterwards, reinstall dependencies so your lockfile drops Lucide.

The codemod lists what you need to check by hand:

- imports Vadivam does not export
- test mock factories whose keys name Lucide exports
- renamed names in shorthand properties: `{ LucideBell }` becomes `{ VadivamBell }`, so write `{ LucideBell: VadivamBell }` where code reads `.LucideBell`
- packages that need a hand migration

It does not rename icon names in strings, such as a `DynamicIcon` name from data. Check those against [`iconNames`](/docs/dynamic-icons).

## Package map

| Lucide                                 | Vadivam                |
| -------------------------------------- | ---------------------- |
| `lucide-react`                         | `vadivam-react`        |
| `lucide-react-native`                  | `vadivam-react-native` |
| `lucide-vue-next`, `@lucide/vue`       | `vadivam-vue`          |
| `lucide-svelte`, `@lucide/svelte`      | `vadivam-svelte`       |
| `lucide-solid`                         | `vadivam-solid`        |
| `lucide-preact`                        | `vadivam-preact`       |
| `@lucide/astro`                        | `vadivam-astro`        |
| `lucide`                               | `vadivam`              |
| `lucide-angular`, `@lucide/angular`    | `vadivam-angular` (by hand) |
| `lucide-static`                        | `vadivam` assets (by hand)  |

## What stays the same

- Icon names: `arrow-right`, `ArrowRight`, and `ArrowRightIcon`.
- Props: `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, `className`, and any native SVG attribute.
- [Dynamic icons](/docs/dynamic-icons) in the framework packages: `DynamicIcon`, `iconNames`, and `dynamicIconImports`.
- Browser JavaScript: `createIcons({ icons })`, with `data-vadivam` in place of `data-lucide`.

Rendered icons have `vadivam vadivam-<name>` classes instead of `lucide lucide-<name>`.

## Angular

`vadivam-angular` has one standalone directive per icon. Replace each `lucide-icon` component by hand:

```html
<svg vadivamArrowRight size="20"></svg>
```

Import `ArrowRight` from `vadivam-angular` and add it to the component's `imports`. Use `provideVadivamConfig()` for app-wide defaults. See [Angular](/docs/angular).

## Static assets

Replace `lucide-static` files with `vadivam/icons/<name>.svg` for files, `vadivam/strings/<name>` for SVG strings, `vadivam/sprite.svg` for the sprite, and `vadivam/font/vadivam.css` for the icon font. See [Core SVG](/docs/core).

## Compare the drawings

Each icon page, such as `/icons/arrow-right`, can show the Vadivam drawing, the Lucide one, an overlay, or a split view. The [design guide](/docs/design-guide) explains why the drawings differ.

# vadivam-lit

Tree-shakeable 24px outline, solid, and duotone SVG icons for Lit.

[Browse icons](https://vadivam.praveenjuge.com) · [Lit docs](https://vadivam.praveenjuge.com/docs/lit) · [Source](https://github.com/praveenjuge/vadivam/tree/main/packages/vadivam-lit) · [GitHub](https://github.com/praveenjuge/vadivam)

[![npm version](https://img.shields.io/npm/v/vadivam-lit?style=flat-square&color=111)](https://www.npmjs.com/package/vadivam-lit)
[![downloads](https://img.shields.io/npm/dw/vadivam-lit?style=flat-square&color=666)](https://www.npmjs.com/package/vadivam-lit)
[![license](https://img.shields.io/npm/l/vadivam-lit?style=flat-square&color=111)](https://github.com/praveenjuge/vadivam/blob/main/LICENSE)

![Vadivam icons](https://raw.githubusercontent.com/praveenjuge/vadivam/main/apps/docs/public/og.png?v=0.0.98)

```sh
npm install vadivam-lit
```

```ts
import { html } from "lit";
import { Activity } from "vadivam-lit";

html`<button>${Activity({ size: 20, label: "Activity" })}</button>`;
```

- Static `svg` templates that render on the client, in shadow roots, and with Lit SSR
- Size, color, stroke width, and accessible labels
- Tree-shakeable named and per-icon imports, plus a typed dynamic icon API

Every icon also has a solid twin with the same name in `vadivam-lit/solid`. Solid icons fill their shapes with `color` and take no stroke props:

```js
import { Activity } from "vadivam-lit/solid";
```

Its duotone twin in `vadivam-lit/duotone` draws the outline over a softer second tone. `secondaryColor` and `secondaryOpacity` change that tone:

```js
import { Activity } from "vadivam-lit/duotone";
```

<!-- vadivam-packages:start -->
Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · [React](https://www.npmjs.com/package/vadivam-react) · [React Native](https://www.npmjs.com/package/vadivam-react-native) · [Vue](https://www.npmjs.com/package/vadivam-vue) · [Svelte](https://www.npmjs.com/package/vadivam-svelte) · [Solid](https://www.npmjs.com/package/vadivam-solid) · [Preact](https://www.npmjs.com/package/vadivam-preact) · [Astro](https://www.npmjs.com/package/vadivam-astro) · [Angular](https://www.npmjs.com/package/vadivam-angular) · [Qwik](https://www.npmjs.com/package/vadivam-qwik) · [Flutter](https://pub.dev/packages/vadivam) · [Compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose) · [SwiftUI](https://github.com/praveenjuge/vadivam-swift) · [MCP server](https://www.npmjs.com/package/vadivam-mcp)
<!-- vadivam-packages:end -->

[Issues](https://github.com/praveenjuge/vadivam/issues)

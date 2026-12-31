# vadivam-astro

Tree-shakeable 24px outline, solid, and duotone SVG icons for Astro.

[Browse icons](https://vadivam.praveenjuge.com) · [Astro docs](https://vadivam.praveenjuge.com/docs/astro) · [Source](https://github.com/praveenjuge/vadivam/tree/main/packages/vadivam-astro) · [GitHub](https://github.com/praveenjuge/vadivam)

[![npm version](https://img.shields.io/npm/v/vadivam-astro?style=flat-square&color=111)](https://www.npmjs.com/package/vadivam-astro)
[![downloads](https://img.shields.io/npm/dw/vadivam-astro?style=flat-square&color=666)](https://www.npmjs.com/package/vadivam-astro)
[![license](https://img.shields.io/npm/l/vadivam-astro?style=flat-square&color=111)](https://github.com/praveenjuge/vadivam/blob/main/LICENSE)

![Vadivam icons](https://raw.githubusercontent.com/praveenjuge/vadivam/main/apps/docs/public/og.png?v=0.0.99)

```sh
npm install vadivam-astro
```

```astro
---
import { Activity } from "vadivam-astro";
---
<Activity size={20} color="navy" />
```

- Native SVG attributes plus size, color, stroke width, and accessible titles
- Tree-shakeable named and per-icon imports
- Static components and typed dynamic icon APIs

Every icon also has a solid twin with the same name in `vadivam-astro/solid`. Solid icons fill their shapes with `color` and take no stroke props:

```js
import { Activity } from "vadivam-astro/solid";
```

Its duotone twin in `vadivam-astro/duotone` draws the outline over a softer second tone. `secondaryColor` and `secondaryOpacity` change that tone:

```js
import { Activity } from "vadivam-astro/duotone";
```

<!-- vadivam-packages:start -->
Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · [React](https://www.npmjs.com/package/vadivam-react) · [React Native](https://www.npmjs.com/package/vadivam-react-native) · [Vue](https://www.npmjs.com/package/vadivam-vue) · [Svelte](https://www.npmjs.com/package/vadivam-svelte) · [Solid](https://www.npmjs.com/package/vadivam-solid) · [Preact](https://www.npmjs.com/package/vadivam-preact) · [Angular](https://www.npmjs.com/package/vadivam-angular) · [Qwik](https://www.npmjs.com/package/vadivam-qwik) · [Lit](https://www.npmjs.com/package/vadivam-lit) · [Flutter](https://pub.dev/packages/vadivam) · [Compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose) · [SwiftUI](https://github.com/praveenjuge/vadivam-swift) · [MCP server](https://www.npmjs.com/package/vadivam-mcp)
<!-- vadivam-packages:end -->

[Issues](https://github.com/praveenjuge/vadivam/issues)

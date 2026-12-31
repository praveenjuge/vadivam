# vadivam-solid

Tree-shakeable 24px outline, solid, and duotone SVG icons for Solid.

[Browse icons](https://vadivam.praveenjuge.com) · [Solid docs](https://vadivam.praveenjuge.com/docs/solid) · [Source](https://github.com/praveenjuge/vadivam/tree/main/packages/vadivam-solid) · [GitHub](https://github.com/praveenjuge/vadivam)

[![npm version](https://img.shields.io/npm/v/vadivam-solid?style=flat-square&color=111)](https://www.npmjs.com/package/vadivam-solid)
[![downloads](https://img.shields.io/npm/dw/vadivam-solid?style=flat-square&color=666)](https://www.npmjs.com/package/vadivam-solid)
[![license](https://img.shields.io/npm/l/vadivam-solid?style=flat-square&color=111)](https://github.com/praveenjuge/vadivam/blob/main/LICENSE)

![Vadivam icons](https://raw.githubusercontent.com/praveenjuge/vadivam/main/apps/docs/public/og.png?v=0.0.98)

```sh
npm install vadivam-solid
```

```tsx
import { Activity, VadivamProvider } from "vadivam-solid";

<VadivamProvider size={20} color="navy">
  <Activity />
</VadivamProvider>;
```

- Native SVG attributes plus size, color, stroke width, and accessible titles
- Tree-shakeable named and per-icon imports
- Provider and typed dynamic icon APIs

Every icon also has a solid twin with the same name in `vadivam-solid/solid`. Solid icons fill their shapes with `color` and take no stroke props:

```js
import { Activity } from "vadivam-solid/solid";
```

Its duotone twin in `vadivam-solid/duotone` draws the outline over a softer second tone. `secondaryColor` and `secondaryOpacity` change that tone:

```js
import { Activity } from "vadivam-solid/duotone";
```

<!-- vadivam-packages:start -->
Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · [React](https://www.npmjs.com/package/vadivam-react) · [React Native](https://www.npmjs.com/package/vadivam-react-native) · [Vue](https://www.npmjs.com/package/vadivam-vue) · [Svelte](https://www.npmjs.com/package/vadivam-svelte) · [Preact](https://www.npmjs.com/package/vadivam-preact) · [Astro](https://www.npmjs.com/package/vadivam-astro) · [Angular](https://www.npmjs.com/package/vadivam-angular) · [Qwik](https://www.npmjs.com/package/vadivam-qwik) · [Lit](https://www.npmjs.com/package/vadivam-lit) · [Flutter](https://pub.dev/packages/vadivam) · [Compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose) · [SwiftUI](https://github.com/praveenjuge/vadivam-swift) · [MCP server](https://www.npmjs.com/package/vadivam-mcp)
<!-- vadivam-packages:end -->

[Issues](https://github.com/praveenjuge/vadivam/issues)

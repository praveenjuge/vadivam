# vadivam-vue

Tree-shakeable 24px outline, solid, and duotone SVG icons for Vue.

[Browse icons](https://vadivam.praveenjuge.com) · [Vue docs](https://vadivam.praveenjuge.com/docs/vue) · [Source](https://github.com/praveenjuge/vadivam/tree/main/packages/vadivam-vue) · [GitHub](https://github.com/praveenjuge/vadivam)

[![npm version](https://img.shields.io/npm/v/vadivam-vue?style=flat-square&color=111)](https://www.npmjs.com/package/vadivam-vue)
[![downloads](https://img.shields.io/npm/dw/vadivam-vue?style=flat-square&color=666)](https://www.npmjs.com/package/vadivam-vue)
[![license](https://img.shields.io/npm/l/vadivam-vue?style=flat-square&color=111)](https://github.com/praveenjuge/vadivam/blob/main/LICENSE)

![Vadivam icons](https://raw.githubusercontent.com/praveenjuge/vadivam/main/apps/docs/public/og.png?v=0.0.99)

```sh
npm install vadivam-vue
```

```vue
<script setup>
import { Activity, VadivamProvider } from "vadivam-vue";
</script>

<template>
  <VadivamProvider :size="20" color="navy"><Activity /></VadivamProvider>
</template>
```

- Native SVG attributes plus size, color, stroke width, and accessible titles
- Tree-shakeable named and per-icon imports
- Provider and typed dynamic icon APIs

Every icon also has a solid twin with the same name in `vadivam-vue/solid`. Solid icons fill their shapes with `color` and take no stroke props:

```js
import { Activity } from "vadivam-vue/solid";
```

Its duotone twin in `vadivam-vue/duotone` draws the outline over a softer second tone. `secondaryColor` and `secondaryOpacity` change that tone:

```js
import { Activity } from "vadivam-vue/duotone";
```

<!-- vadivam-packages:start -->
Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · [React](https://www.npmjs.com/package/vadivam-react) · [React Native](https://www.npmjs.com/package/vadivam-react-native) · [Svelte](https://www.npmjs.com/package/vadivam-svelte) · [Solid](https://www.npmjs.com/package/vadivam-solid) · [Preact](https://www.npmjs.com/package/vadivam-preact) · [Astro](https://www.npmjs.com/package/vadivam-astro) · [Angular](https://www.npmjs.com/package/vadivam-angular) · [Qwik](https://www.npmjs.com/package/vadivam-qwik) · [Lit](https://www.npmjs.com/package/vadivam-lit) · [Flutter](https://pub.dev/packages/vadivam) · [Compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose) · [SwiftUI](https://github.com/praveenjuge/vadivam-swift) · [MCP server](https://www.npmjs.com/package/vadivam-mcp)
<!-- vadivam-packages:end -->

[Issues](https://github.com/praveenjuge/vadivam/issues)

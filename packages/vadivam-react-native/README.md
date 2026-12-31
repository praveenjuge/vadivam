# vadivam-react-native

Tree-shakeable 24px outline, solid, and duotone icons for React Native and Expo, powered by react-native-svg.

[Browse icons](https://vadivam.praveenjuge.com) · [React Native docs](https://vadivam.praveenjuge.com/docs/react-native) · [Source](https://github.com/praveenjuge/vadivam/tree/main/packages/vadivam-react-native) · [GitHub](https://github.com/praveenjuge/vadivam)

[![npm version](https://img.shields.io/npm/v/vadivam-react-native?style=flat-square&color=111)](https://www.npmjs.com/package/vadivam-react-native)
[![downloads](https://img.shields.io/npm/dw/vadivam-react-native?style=flat-square&color=666)](https://www.npmjs.com/package/vadivam-react-native)
[![license](https://img.shields.io/npm/l/vadivam-react-native?style=flat-square&color=111)](https://github.com/praveenjuge/vadivam/blob/main/LICENSE)

![Vadivam icons](https://raw.githubusercontent.com/praveenjuge/vadivam/main/apps/docs/public/og.png?v=0.0.98)

```sh
npm install vadivam-react-native react-native-svg
```

```tsx
import { Activity } from "vadivam-react-native";

export function Example() {
  return <Activity size={20} color="navy" strokeWidth={2} />;
}
```

Apply shared defaults with the provider:

```tsx
import { Activity, VadivamProvider } from "vadivam-react-native";

<VadivamProvider size={20} color="navy" strokeWidth={1.5}>
  <Activity />
</VadivamProvider>;
```

For data-driven names, use the dynamic entry point:

```tsx
import { DynamicIcon } from "vadivam-react-native/dynamic";

<DynamicIcon name="activity" />;
```

- Native `react-native-svg` properties, refs, and children
- Tree-shakeable named, aliased, and per-icon imports
- Provider, custom-node, and typed dynamic APIs

Every icon also has a solid twin with the same name in `vadivam-react-native/solid`. Solid icons fill their shapes with `color` and take no stroke props:

```js
import { Activity } from "vadivam-react-native/solid";
```

Its duotone twin in `vadivam-react-native/duotone` draws the outline over a softer second tone. `secondaryColor` and `secondaryOpacity` change that tone:

```js
import { Activity } from "vadivam-react-native/duotone";
```

<!-- vadivam-packages:start -->
Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · [React](https://www.npmjs.com/package/vadivam-react) · [Vue](https://www.npmjs.com/package/vadivam-vue) · [Svelte](https://www.npmjs.com/package/vadivam-svelte) · [Solid](https://www.npmjs.com/package/vadivam-solid) · [Preact](https://www.npmjs.com/package/vadivam-preact) · [Astro](https://www.npmjs.com/package/vadivam-astro) · [Angular](https://www.npmjs.com/package/vadivam-angular) · [Qwik](https://www.npmjs.com/package/vadivam-qwik) · [Lit](https://www.npmjs.com/package/vadivam-lit) · [Flutter](https://pub.dev/packages/vadivam) · [Compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose) · [SwiftUI](https://github.com/praveenjuge/vadivam-swift) · [MCP server](https://www.npmjs.com/package/vadivam-mcp)
<!-- vadivam-packages:end -->

[Issues](https://github.com/praveenjuge/vadivam/issues)

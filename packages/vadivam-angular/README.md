# vadivam-angular

Tree-shakeable 24px outline, solid, and duotone SVG icon directives for Angular.

[Browse icons](https://vadivam.praveenjuge.com) · [Angular docs](https://vadivam.praveenjuge.com/docs/angular) · [Source](https://github.com/praveenjuge/vadivam/tree/main/packages/vadivam-angular) · [GitHub](https://github.com/praveenjuge/vadivam)

[![npm version](https://img.shields.io/npm/v/vadivam-angular?style=flat-square&color=111)](https://www.npmjs.com/package/vadivam-angular)
[![downloads](https://img.shields.io/npm/dw/vadivam-angular?style=flat-square&color=666)](https://www.npmjs.com/package/vadivam-angular)
[![license](https://img.shields.io/npm/l/vadivam-angular?style=flat-square&color=111)](https://github.com/praveenjuge/vadivam/blob/main/LICENSE)

![Vadivam icons](https://raw.githubusercontent.com/praveenjuge/vadivam/main/apps/docs/public/og.png?v=0.0.97)

```sh
npm install vadivam-angular
```

```ts
import { Component } from "@angular/core";
import { Activity } from "vadivam-angular";

@Component({
  imports: [Activity],
  template: '<svg vadivamActivity size="20" color="navy"></svg>',
})
export class Example {}
```

- Native SVG attributes plus size, color, stroke width, and accessible titles
- Tree-shakeable named and per-icon imports
- Static directives and typed dynamic icon APIs

Every icon also has a solid twin in `vadivam-angular/solid`. Solid directives have the same class names, with `Solid` in their selectors:

```ts
import { Activity } from "vadivam-angular/solid";

// <svg vadivamSolidActivity></svg>
```

Its duotone twin in `vadivam-angular/duotone` draws the outline over a softer second tone, with `Duotone` in the selector:

```ts
import { House } from "vadivam-angular/duotone";

// <svg vadivamDuotoneHouse secondaryColor="gold" secondaryOpacity="1"></svg>
```

<!-- vadivam-packages:start -->
Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · [React](https://www.npmjs.com/package/vadivam-react) · [React Native](https://www.npmjs.com/package/vadivam-react-native) · [Vue](https://www.npmjs.com/package/vadivam-vue) · [Svelte](https://www.npmjs.com/package/vadivam-svelte) · [Solid](https://www.npmjs.com/package/vadivam-solid) · [Preact](https://www.npmjs.com/package/vadivam-preact) · [Astro](https://www.npmjs.com/package/vadivam-astro) · [Qwik](https://www.npmjs.com/package/vadivam-qwik) · [Lit](https://www.npmjs.com/package/vadivam-lit) · [Flutter](https://pub.dev/packages/vadivam) · [Compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose) · [SwiftUI](https://github.com/praveenjuge/vadivam-swift) · [MCP server](https://www.npmjs.com/package/vadivam-mcp)
<!-- vadivam-packages:end -->

[Issues](https://github.com/praveenjuge/vadivam/issues)

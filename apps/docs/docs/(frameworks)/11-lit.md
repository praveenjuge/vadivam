---
title: Lit
description: Use free, open-source Vadivam SVG icons in Lit templates, shadow roots, and Lit SSR with tree-shakeable imports.
seo:
  title: Lit Icons – 24px Outline SVG Templates
related:
  - /docs/html
  - /docs/usage
  - /docs/dynamic-icons
search:
  keywords: [lit-html, web components, shadow dom, lit ssr]
---

`vadivam-lit` supports Lit 3. Each icon is a function that returns an SVG template. It works in shadow roots and with Lit SSR.

```sh
npm install vadivam-lit
```

## Basic usage

```ts
import { LitElement, html } from "lit";
import { Activity } from "vadivam-lit";

class StatusBadge extends LitElement {
  render() {
    return html`${Activity({ size: 20, color: "navy", strokeWidth: 1.5, label: "Activity" })} Online`;
  }
}
customElements.define("status-badge", StatusBadge);
```

Icon functions accept `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, `class`, and `label`. Without a `label` the icon is hidden from assistive technology.

Lit templates can't spread arbitrary attributes, so put IDs, event listeners, and other attributes on a wrapping element.

The root entry point also exports the `icons` registry, a generic `Icon`, and `createVadivamIcon` for custom geometry.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-lit/solid`:

```ts
import { House } from "vadivam-lit";
import { House as HouseSolid } from "vadivam-lit/solid";

html`${(active ? HouseSolid : House)({ size: 20, label: "Home" })}`;
```

Solid icons fill their shapes with `color` and have no stroke props. `vadivam-lit/solid/icons/house` and `vadivam-lit/solid/dynamic` work like their outline counterparts.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-lit/duotone`. It draws the outline over a softer second tone:

```ts
import { html } from "lit";
import { House } from "vadivam-lit/duotone";

html`${House({ color: "navy", secondaryColor: "gold", secondaryOpacity: 1 })}`;
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. `vadivam-lit/duotone/icons/house` and `vadivam-lit/duotone/dynamic` work like their outline counterparts.

## Per-icon imports

```ts
import Activity from "vadivam-lit/activity";
import Search from "vadivam-lit/icons/search";
```

## Runtime names

```ts
import { DynamicIcon } from "vadivam-lit/dynamic";

html`${DynamicIcon({ name: "activity", size: 20, fallback: "" })}`;
```

`DynamicIcon` renders `fallback` until the icon loads, or when the name is unknown. The `/dynamic` entry point also exports `iconNames` and `dynamicIconImports`.

For icons in plain markup, use the [`<vadivam-icon>` element](/docs/html).

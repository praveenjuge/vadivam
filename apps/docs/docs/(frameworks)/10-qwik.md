---
title: Qwik
description: Use free, open-source Vadivam SVG icon components in Qwik that render on the server and ship no client JavaScript.
seo:
  title: Qwik Icons – 24px Outline Icon Components
related:
  - /docs/usage
  - /docs/accessibility
  - /docs/html
search:
  keywords: [qwik city, resumable, ssr, jsx]
---

`vadivam-qwik` supports Qwik 2 (`@qwik.dev/core`). Icons are inline components. They render on the server and add no JavaScript to the client.

```sh
npm install vadivam-qwik
```

## Basic usage

```tsx
import { component$ } from "@qwik.dev/core";
import { Activity } from "vadivam-qwik";

export const Status = component$(() => {
  return <Activity size={20} color="navy" strokeWidth={1.5} title="Activity" />;
});
```

Icons accept Qwik SVG attributes plus `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, and `title`. Event handlers such as `onClick$` pass through to the `<svg>`.

There is no provider, because inline components can't read context. Set shared defaults with CSS on the `vadivam` class, or wrap an icon in your own component.

The root entry point also exports the `icons` registry, a generic `Icon`, `createVadivamIcon`, and icon nodes.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-qwik/solid`:

```tsx
import { House } from "vadivam-qwik";
import { House as HouseSolid } from "vadivam-qwik/solid";

export const HomeTab = component$(({ active }: { active: boolean }) => {
  const Icon = active ? HouseSolid : House;
  return <Icon size={20} title="Home" />;
});
```

Solid icons fill their shapes with `color` and have no stroke props. Per-icon solid imports use `vadivam-qwik/solid/icons/house`.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-qwik/duotone`. It draws the outline over a softer second tone:

```tsx
import { House } from "vadivam-qwik/duotone";

<House size={24} />;
<House color="navy" secondaryColor="gold" secondaryOpacity={1} />;
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. Per-icon duotone imports use `vadivam-qwik/duotone/icons/house`.

## Per-icon imports

```ts
import Activity from "vadivam-qwik/activity";
import Search from "vadivam-qwik/icons/search";
```

## Runtime names

`vadivam-qwik` has no `DynamicIcon`. Look the component up in the `icons` registry by its PascalCase name:

```tsx
import { icons } from "vadivam-qwik";

const Icon = icons.ArrowRight;
<Icon size={20} />;
```

Importing `icons` keeps every icon in the bundle, so prefer named imports when the icon is known.

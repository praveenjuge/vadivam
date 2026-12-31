---
title: Solid
description: Use free, open-source Vadivam SVG icon components in Solid applications with shared defaults, per-icon imports, and runtime names.
seo:
  title: Solid Icons – 24px Outline Icon Components
related:
  - /docs/usage
  - /docs/dynamic-icons
  - /docs/installation
search:
  keywords: [solidjs, solidstart]
---

`vadivam-solid` supports Solid 1.9.

```sh
npm install vadivam-solid
```

## Basic usage

```tsx
import { Activity } from "vadivam-solid";

export function Status() {
  return <Activity size={20} color="navy" strokeWidth={1.5} title="Activity" />;
}
```

Icons accept Solid SVG attributes plus `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, and `title`.

## Shared defaults

```tsx
import { Activity, Search, VadivamProvider } from "vadivam-solid";

export function Toolbar() {
  return (
    <VadivamProvider size={20} color="navy" strokeWidth={1.5}>
      <Activity />
      <Search color="tomato" />
    </VadivamProvider>
  );
}
```

The root entry point also exports `useVadivamContext`, a generic `Icon`, `createVadivamIcon`, and the icon-node registry.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-solid/solid`. The second `solid` is the icon style, not the framework:

```tsx
import { Show } from "solid-js";
import { House } from "vadivam-solid";
import { House as HouseSolid } from "vadivam-solid/solid";

export function HomeTab(props: { active: boolean }) {
  return (
    <Show when={props.active} fallback={<House size={20} title="Home" />}>
      <HouseSolid size={20} title="Home" />
    </Show>
  );
}
```

Solid icons fill their shapes with `color` and have no stroke props. `VadivamProvider` sets defaults for both styles, and `vadivam-solid/solid/icons/house` and `vadivam-solid/solid/dynamic` work like their outline counterparts.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-solid/duotone`. It draws the outline over a softer second tone:

```tsx
import { House } from "vadivam-solid/duotone";

<House size={24} />;
<House color="navy" secondaryColor="gold" secondaryOpacity={1} />;
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. `VadivamProvider` takes both props too, and `vadivam-solid/duotone/icons/house` and `vadivam-solid/duotone/dynamic` work like their outline counterparts.

## Per-icon imports

```ts
import Activity from "vadivam-solid/activity";
import Search from "vadivam-solid/icons/search";
```

## Runtime names

```tsx
import { DynamicIcon } from "vadivam-solid/dynamic";

<DynamicIcon name="activity" size={20} fallback={null} />;
```

The `/dynamic` entry point also exports `iconNames` and `dynamicIconImports`. `fallback` takes JSX. See [Dynamic icons](/docs/dynamic-icons).

---
title: Preact
description: Use free, open-source Vadivam SVG icon components in Preact with shared defaults, per-icon imports, and dynamic runtime names.
seo:
  title: Preact Icons – 24px Outline Icon Components
related:
  - /docs/react
  - /docs/usage
  - /docs/dynamic-icons
search:
  keywords: [jsx]
---

`vadivam-preact` supports Preact 10.29 and newer Preact 10 releases.

```sh
npm install vadivam-preact
```

## Basic usage

```tsx
import { Activity } from "vadivam-preact";

export function Status() {
  return <Activity size={20} color="navy" strokeWidth={1.5} title="Activity" />;
}
```

Icons accept Preact SVG attributes plus `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, and `title`.

## Shared defaults

```tsx
import { Activity, Search, VadivamProvider } from "vadivam-preact";

export function Toolbar() {
  return (
    <VadivamProvider size={20} color="navy" strokeWidth={1.5}>
      <Activity />
      <Search color="tomato" />
    </VadivamProvider>
  );
}
```

The root entry point also exports `useVadivamContext`, a generic `Icon`, `createVadivamIcon`, and icon nodes.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-preact/solid`:

```tsx
import { House } from "vadivam-preact";
import { House as HouseSolid } from "vadivam-preact/solid";

export function HomeTab({ active }: { active: boolean }) {
  const Icon = active ? HouseSolid : House;
  return <Icon size={20} title="Home" />;
}
```

Solid icons fill their shapes with `color` and have no stroke props. `VadivamProvider` sets defaults for both styles, and `vadivam-preact/solid/icons/house` and `vadivam-preact/solid/dynamic` work like their outline counterparts.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-preact/duotone`. It draws the outline over a softer second tone:

```tsx
import { House } from "vadivam-preact/duotone";

<House size={24} />;
<House color="navy" secondaryColor="gold" secondaryOpacity={1} />;
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. `VadivamProvider` takes both props too, and `vadivam-preact/duotone/icons/house` and `vadivam-preact/duotone/dynamic` work like their outline counterparts.

## Per-icon imports

```ts
import Activity from "vadivam-preact/activity";
import Search from "vadivam-preact/icons/search";
```

## Runtime names

```tsx
import { DynamicIcon } from "vadivam-preact/dynamic";

<DynamicIcon name="activity" size={20} fallback={null} />;
```

The `/dynamic` entry point also exports `iconNames` and `dynamicIconImports`. See [Dynamic icons](/docs/dynamic-icons).

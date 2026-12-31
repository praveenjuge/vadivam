---
title: Astro
description: Use free, open-source Vadivam static SVG icon components in Astro 7 with per-icon imports, runtime names, and no client JavaScript.
seo:
  title: Astro Icons – 24px Outline Icon Components
related:
  - /docs/core
  - /docs/usage
  - /docs/dynamic-icons
search:
  keywords: [static site, zero javascript]
---

`vadivam-astro` supports Astro 7. Icons render as static SVG and add no client-side JavaScript.

```sh
npm install vadivam-astro
```

## Basic usage

```astro
---
import { Activity } from "vadivam-astro";
---

<Activity size={20} color="navy" strokeWidth={1.5} title="Activity" />
```

Components accept Astro SVG HTML attributes plus `size`, `color`, `strokeWidth`, `stroke-width`, `absoluteStrokeWidth`, and `title`. There is no `VadivamProvider`, so set shared defaults in your own wrapper component.

The root package also exports a generic `Icon`, `createVadivamIcon`, icon definitions, and types.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-astro/solid`:

```astro
---
import { House } from "vadivam-astro";
import { House as HouseSolid } from "vadivam-astro/solid";
const active = Astro.url.pathname === "/";
---

{active ? <HouseSolid size={20} title="Home" /> : <House size={20} title="Home" />}
```

Solid icons fill their shapes with `color` and have no stroke props. `vadivam-astro/solid/icons/house` and `vadivam-astro/solid/dynamic` work like their outline counterparts.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-astro/duotone`. It draws the outline over a softer second tone:

```astro
---
import { House } from "vadivam-astro/duotone";
---

<House color="navy" secondaryColor="gold" secondaryOpacity={1} />
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. `vadivam-astro/duotone/icons/house` and `vadivam-astro/duotone/dynamic` work like their outline counterparts.

## Per-icon imports

```astro
---
import Activity from "vadivam-astro/activity";
import Search from "vadivam-astro/icons/search";
---

<Activity size={20} aria-hidden="true" />
<Search size={20} title="Search" />
```

## Runtime names

The `/dynamic` entry point has a default export:

```astro
---
import DynamicIcon from "vadivam-astro/dynamic";

const name = "activity";
---

<DynamicIcon name={name} size={20} title="Activity" />
```

The name resolves when Astro renders the page, not in the browser. Import `iconNames` and the lazy import map from `vadivam-astro/dynamicIconImports`. See [Dynamic icons](/docs/dynamic-icons).

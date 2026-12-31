---
title: Svelte
description: Use free, open-source Vadivam SVG icon components in Svelte 5 with shared defaults, per-icon imports, and dynamic runtime names.
seo:
  title: Svelte Icons – 24px Outline Icon Components
related:
  - /docs/usage
  - /docs/dynamic-icons
  - /docs/installation
search:
  keywords: [svelte 5, sveltekit]
---

`vadivam-svelte` supports Svelte 5.56 and newer Svelte 5 releases.

```sh
npm install vadivam-svelte
```

## Basic usage

```svelte
<script lang="ts">
  import { Activity } from "vadivam-svelte";
</script>

<Activity size={20} color="navy" strokeWidth={1.5} title="Activity" />
```

Components accept Svelte SVG attributes plus `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, `title`, and optional child content.

## Shared defaults

```svelte
<script lang="ts">
  import { Activity, Search, VadivamProvider } from "vadivam-svelte";
</script>

<VadivamProvider size={20} color="navy" strokeWidth={1.5}>
  <Activity />
  <Search color="tomato" />
</VadivamProvider>
```

To set or read the defaults without the component, use `setVadivamProps` and `getVadivamContext` from the root package.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-svelte/solid`:

```svelte
<script lang="ts">
  import { House } from "vadivam-svelte";
  import { House as HouseSolid } from "vadivam-svelte/solid";
  let { active } = $props();
</script>

{#if active}<HouseSolid size={20} title="Home" />{:else}<House size={20} title="Home" />{/if}
```

Solid icons fill their shapes with `color` and have no stroke props. `VadivamProvider` sets defaults for both styles, and `vadivam-svelte/solid/icons/house` and `vadivam-svelte/solid/dynamic` work like their outline counterparts.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-svelte/duotone`. It draws the outline over a softer second tone:

```svelte
<script lang="ts">
  import { House } from "vadivam-svelte/duotone";
</script>

<House color="navy" secondaryColor="gold" secondaryOpacity={1} />
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. `VadivamProvider` takes both props too, and `vadivam-svelte/duotone/icons/house` and `vadivam-svelte/duotone/dynamic` work like their outline counterparts.

## Per-icon imports

```ts
import Activity from "vadivam-svelte/activity";
import Search from "vadivam-svelte/icons/search";
```

## Runtime names

The `/dynamic` entry point has a default export:

```svelte
<script lang="ts">
  import DynamicIcon from "vadivam-svelte/dynamic";
</script>

<DynamicIcon name="activity" size={20} title="Activity" />
```

The `fallback` prop is a Svelte snippet. Import `iconNames` and the lazy import map from `vadivam-svelte/dynamicIconImports`, not from `/dynamic`. See [Dynamic icons](/docs/dynamic-icons).

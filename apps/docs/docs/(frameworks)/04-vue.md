---
title: Vue
description: Use free, open-source Vadivam SVG icon components in Vue 3 with shared defaults, per-icon imports, and runtime icon names.
seo:
  title: Vue Icons – 24px Outline Icon Components
related:
  - /docs/usage
  - /docs/dynamic-icons
  - /docs/installation
search:
  keywords: [vue 3, nuxt]
---

`vadivam-vue` supports Vue 3.5 and renders native SVG components.

```sh
npm install vadivam-vue
```

## Basic usage

```vue
<script setup lang="ts">
import { Activity } from "vadivam-vue";
</script>

<template>
  <Activity :size="20" color="navy" :stroke-width="1.5" title="Activity" />
</template>
```

Components accept Vue SVG attributes plus `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, and `title`.

## Shared defaults

```vue
<script setup lang="ts">
import { Activity, Search, VadivamProvider } from "vadivam-vue";
</script>

<template>
  <VadivamProvider :size="20" color="navy" :stroke-width="1.5">
    <Activity />
    <Search color="tomato" />
  </VadivamProvider>
</template>
```

In setup code, use `provideVadivam` and `useVadivamContext` from the root package.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-vue/solid`:

```vue
<script setup lang="ts">
import { House } from "vadivam-vue";
import { House as HouseSolid } from "vadivam-vue/solid";
defineProps<{ active: boolean }>();
</script>

<template>
  <component :is="active ? HouseSolid : House" :size="20" title="Home" />
</template>
```

Solid icons fill their shapes with `color` and have no stroke props. `VadivamProvider` sets defaults for both styles, and `vadivam-vue/solid/icons/house` and `vadivam-vue/solid/dynamic` work like their outline counterparts.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-vue/duotone`. It draws the outline over a softer second tone:

```vue
<script setup lang="ts">
import { House } from "vadivam-vue/duotone";
</script>

<template>
  <House color="navy" secondary-color="gold" :secondary-opacity="1" />
</template>
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. `VadivamProvider` takes both props too, and `vadivam-vue/duotone/icons/house` and `vadivam-vue/duotone/dynamic` work like their outline counterparts.

## Per-icon imports

```ts
import Activity from "vadivam-vue/activity";
import Search from "vadivam-vue/icons/search";
```

## Runtime names

```vue
<script setup lang="ts">
import { DynamicIcon } from "vadivam-vue/dynamic";
</script>

<template>
  <DynamicIcon name="activity" :size="20" title="Activity" />
</template>
```

The `/dynamic` entry point also exports `iconNames` and `dynamicIconImports`. Read [Dynamic icons](/docs/dynamic-icons) before accepting arbitrary runtime strings.

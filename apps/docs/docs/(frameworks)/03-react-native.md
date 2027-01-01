---
title: React Native
description: Use free, open-source Vadivam icon components with React Native and Expo through react-native-svg, including dynamic imports and accessibility.
seo:
  title: React Native Icons – Outline, Solid, Duotone
related:
  - /docs/react
  - /docs/usage
  - /docs/dynamic-icons
search:
  keywords: [expo, ios, android, react-native-svg]
---

`vadivam-react-native` renders native SVG elements through `react-native-svg`. It supports React Native 0.71+, React 18–19, and `react-native-svg` 12–15.

```sh
npm install vadivam-react-native react-native-svg
```

In Expo projects, install `react-native-svg` with Expo's installer to get a compatible version:

```sh
npx expo install react-native-svg
npm install vadivam-react-native
```

## Basic usage

```tsx
import { Activity } from "vadivam-react-native";

export function Status() {
  return (
    <Activity
      size={20}
      color="navy"
      strokeWidth={2}
      accessible
      accessibilityLabel="Activity"
    />
  );
}
```

Icons accept `react-native-svg`'s `SvgProps` plus `size`, `absoluteStrokeWidth`, `title`, and `data-testid`. A `title` makes the icon an accessible image and becomes its `accessibilityLabel` unless you pass one. A forwarded ref targets the root `Svg` instance.

## Shared defaults

```tsx
import { Activity, Search, VadivamProvider } from "vadivam-react-native";

<VadivamProvider size={20} color="navy" strokeWidth={1.5}>
  <Activity />
  <Search color="tomato" />
</VadivamProvider>;
```

The provider also accepts `absoluteStrokeWidth`. An icon's own props override provider values.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `vadivam-react-native/solid`:

```tsx
import { House } from "vadivam-react-native";
import { House as HouseSolid } from "vadivam-react-native/solid";

export function HomeTab({ focused }: { focused: boolean }) {
  return focused ? <HouseSolid size={24} color="#0a84ff" /> : <House size={24} />;
}
```

Solid icons fill their shapes with `color` and take no stroke props. `VadivamProvider` sets defaults for every style, and `vadivam-react-native/solid/icons/house` and `vadivam-react-native/solid/dynamic` work like their outline counterparts.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `vadivam-react-native/duotone`. It draws the outline over a softer second tone:

```tsx
import { House } from "vadivam-react-native/duotone";

<House size={24} />;
<House color="navy" secondaryColor="gold" secondaryOpacity={1} />;
```

`secondaryColor` defaults to the icon's color, and `secondaryOpacity` goes from `0` to `1`. The stroke props work as they do for outline icons. `VadivamProvider` takes both props too, and `vadivam-react-native/duotone/icons/house` and `vadivam-react-native/duotone/dynamic` work like their outline counterparts.

## Per-icon and dynamic imports

```tsx
import Activity from "vadivam-react-native/activity";
import { DynamicIcon } from "vadivam-react-native/dynamic";

<Activity size={20} />;
<DynamicIcon name="search" size={20} fallback={null} />;
```

The package also exposes `/icons`, `/icons/*`, and `/dynamicIconImports` entries. See [Dynamic icons](/docs/dynamic-icons).

Add `accessible` and `accessibilityLabel` when the icon conveys meaning on its own. See [Accessibility](/docs/accessibility).

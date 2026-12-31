---
title: Flutter
description: Use free, open-source Vadivam icons in Flutter as vector widgets with adjustable size, color, and stroke width.
seo:
  title: Flutter Icons – 24px Outline Icon Widgets
related:
  - /docs/compose
  - /docs/react-native
  - /docs/accessibility
search:
  keywords: [dart, pub.dev, widget, ios, android, mobile, iconData]
---

The `vadivam` package on [pub.dev](https://pub.dev/packages/vadivam) draws every icon as vector paths. It needs Flutter 3.29 or newer and has no other dependencies.

```sh
flutter pub add vadivam
```

## Basic usage

```dart
import 'package:vadivam/vadivam.dart';

VadivamIcon(VadivamIcons.activity)

VadivamIcon(
  VadivamIcons.search,
  size: 20,
  color: Colors.indigo,
  strokeWidth: 1.5,
  semanticLabel: 'Search',
)
```

Icon names are lowerCamelCase versions of the kebab-case names, such as `arrowRight` for `arrow-right`.

`size` and `color` default to the surrounding `IconTheme`, like Flutter's `Icon`. Without a theme, icons are 24 pixels and black.

## Stroke width

`strokeWidth` is in view-box units and defaults to `2`. Set `absoluteStrokeWidth: true` to keep the stroke `strokeWidth` logical pixels wide at any size.

Set defaults for a subtree with `VadivamIconTheme`:

```dart
VadivamIconTheme(
  strokeWidth: 1.5,
  child: Row(children: [
    VadivamIcon(VadivamIcons.activity),
    VadivamIcon(VadivamIcons.search),
  ]),
)
```

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name in `VadivamSolidIcons`:

```dart
VadivamIcon(active ? VadivamSolidIcons.house : VadivamIcons.house)
```

`color` sets the fill. Solid icons have no stroke, so `strokeWidth` and `absoluteStrokeWidth` don't change them. `VadivamSolidIcons.all` looks up a solid icon by name, and `VadivamIconData.filled` tells the two styles apart.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name in `VadivamDuotoneIcons`. It draws the outline over a softer second tone:

```dart
VadivamIcon(
  VadivamDuotoneIcons.house,
  color: Colors.indigo,
  secondaryColor: Colors.amber,
  secondaryOpacity: 1,
)
```

`secondaryColor` defaults to `color`, and `secondaryOpacity` goes from `0` to `1`. `VadivamIconTheme` takes both, to set them for a subtree. `VadivamDuotoneIcons.all` looks up a duotone icon by name.

## Accessibility

Icons are left out of the semantics tree unless you pass `semanticLabel`. Label only icons that carry meaning on their own. See [Accessibility](/docs/accessibility).

## Runtime names

```dart
final icon = VadivamIcons.all['arrow-right'];
if (icon != null) VadivamIcon(icon);
```

Release builds tree-shake icons you don't reference. Using `VadivamIcons.all` keeps every icon in the app, so prefer the named constants when the icon is known.

The `VadivamIconData.path` getter returns the geometry as a Flutter `Path` in a 24 by 24 box, for custom painting.

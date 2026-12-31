---
title: Figma plugin
description: Search every Vadivam icon inside Figma, place it as an editable local component, and swap Lucide icons in a design to Vadivam in one step.
seo:
  title: Figma Plugin – Vadivam Icons for Figma
related:
  - /docs/migrate-from-lucide
  - /docs/categories
  - /docs/design-guide
search:
  keywords: [figma, figma plugin, figma community, design, components, swap lucide]
---

The [Vadivam Icons plugin](https://www.figma.com/community/plugin/1661323620355050204/vadivam-icons) places icons in Figma as editable local components, with the same drawings that ship in the packages. If you prefer a library, the [Vadivam Icons Community file](https://www.figma.com/community/file/1661416202515574840/vadivam-icons) has every icon as one component set.

## Install

Open the [plugin page](https://www.figma.com/community/plugin/1661323620355050204/vadivam-icons) on Figma Community and choose **Open in…** or **Save**. Then run **Vadivam Icons** from **Plugins** in any design file.

## Search and insert

- Search by icon name, tag, or category title. The category menu narrows the grid.
- Click an icon, or press <kbd>Enter</kbd> for the first result, to place it in the middle of the viewport.
- Each icon arrives as a 24×24 local component with a 2px centerline stroke, so you can resize it, recolor it, and change its stroke weight.
- The switch next to the search field shows the [solid](/docs/design-guide#solid) or [duotone](/docs/design-guide#duotone) icons. A solid icon arrives as a filled shape with a `-solid` suffix, such as `search-solid`.
- A duotone icon arrives with a `-duotone` suffix. Its softer part is a layer named **Second tone**, so you can give it its own color and opacity.

To change an icon you placed earlier, select it and pick another icon, in any style. The size and color stay the same, and so does a second tone you changed. Select the component to redraw it and every instance of it, after you confirm. Select one instance to change only that one.

## Swap Lucide icons

Select Lucide icons, or a frame that holds them, and the plugin offers to swap them for the Vadivam icons of the same name. Icons Vadivam doesn't have yet are left as they are.

- It recognizes square, stroke-only layers named after a Lucide icon, such as `arrow-right`, `ArrowRight`, `lucide/arrow-right`, or a deprecated name such as `home`. It skips layers with filled shapes.
- Each swapped icon keeps its size, stroke color, stroke weight, and position in auto layout.
- Repeats of the same icon become instances of one new component.
- A local Lucide component is redrawn in place, so its existing instances update too.
- The whole swap is one undo step.

To move the code as well, see [Migrate from Lucide](/docs/migrate-from-lucide).

## Privacy

The plugin works offline, makes no network requests, requests no permissions, and collects no personal data. On components it creates, it stores a schema version, the icon's name, and its style when it isn't outline, so you can replace the icon later.

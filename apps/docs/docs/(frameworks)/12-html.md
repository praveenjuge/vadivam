---
title: HTML and htmx
description: Add Vadivam icons to plain HTML, htmx, Alpine, or any framework with the <vadivam-icon> custom element and one script tag.
seo:
  title: Web Component Icons for HTML and htmx
related:
  - /docs/core
  - /docs/lit
  - /docs/dynamic-icons
search:
  keywords: [web components, custom element, vadivam-icon, htmx, alpine, cdn, script tag, vanilla]
---

The core `vadivam` package includes `<vadivam-icon>`, a custom element for static pages, server templates, htmx, Alpine, and frameworks that render custom elements.

## Load it

From a CDN, with no build step:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/vadivam/dist/elements.js"></script>
```

Or from the package in a bundled app:

```sh
npm install vadivam
```

```js
import "vadivam/elements";
```

Each icon is a separate module that loads the first time a page uses it.

## Use it

```html
<vadivam-icon name="activity"></vadivam-icon>
<vadivam-icon name="search" size="20" color="navy" stroke-width="1.5"></vadivam-icon>
<vadivam-icon name="heart" variant="solid"></vadivam-icon>
<vadivam-icon name="house" variant="duotone" secondary-color="gold"></vadivam-icon>
<button>
  <vadivam-icon name="trash" label="Delete"></vadivam-icon>
</button>
```

| Attribute               | Default        | Notes                                                        |
| ----------------------- | -------------- | ------------------------------------------------------------ |
| `name`                  |                | Kebab-case icon name, such as `arrow-right`.                 |
| `variant`               | outline        | `solid` draws the icon's [solid](/docs/design-guide#solid) twin, and `duotone` its [duotone](/docs/design-guide#duotone) twin. |
| `size`                  | `24`           | A number of pixels or a CSS length, such as `1em`.           |
| `color`                 | `currentColor` | Stroke color, or fill color for a solid icon. External `url()` paint is ignored. |
| `stroke-width`          | `2`            | Stroke width in view-box units. Not for solid icons.          |
| `absolute-stroke-width` | off            | Keeps the stroke the same width in pixels at any size. Not for solid icons. |
| `secondary-color`       | the color      | Color of a duotone icon's second tone.                       |
| `secondary-opacity`     | the icon's own | Opacity of a duotone icon's second tone, from `0` to `1`.    |
| `label`                 |                | Accessible name. Without it the icon is hidden from screen readers. |

Changing an attribute, including `name`, re-renders the icon, so htmx swaps and Alpine bindings work without extra setup.

## Style it

The SVG is in a shadow root and inherits `color` from the page. A CSS size on the element overrides the `size` attribute. Style the SVG itself through its `svg` part:

```css
vadivam-icon {
  width: 1.25em;
  height: 1.25em;
  color: var(--accent);
}

vadivam-icon::part(svg) {
  stroke-width: 1.5;
}
```

The element reserves its size before the icon loads, so the layout doesn't shift.

## Other options

For markup with no JavaScript, use [SVG strings, the sprite, or the icon font](/docs/core). For Lit components, use [vadivam-lit](/docs/lit).

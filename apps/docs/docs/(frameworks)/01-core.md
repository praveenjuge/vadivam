---
title: Core SVG and JavaScript
sidebar:
  label: SVG and JavaScript
description: Use the core Vadivam package for optimized SVG assets, icon-node data, catalog metadata, sprites, and browser DOM helpers.
related:
  - /docs/usage
  - /docs/dynamic-icons
  - /docs/ai-agents
search:
  keywords: [svg, sprite, icon font, vanilla javascript, createIcons, html]
---

The `vadivam` package has SVG files, icon nodes, catalog metadata, browser DOM helpers, and the [`<vadivam-icon>` element](/docs/html). It has no framework dependency.

```sh
npm install vadivam
```

## SVG assets

```js
import activitySvgUrl from "vadivam/icons/activity.svg";

const image = document.createElement("img");
image.src = activitySvgUrl;
image.alt = "Activity";
```

What the import returns depends on your bundler. Without SVG asset imports, copy or read the file yourself.

## SVG strings

Import one icon as SVG markup for Node.js, server rendering, or static-site generation:

```js
import activitySvg from "vadivam/strings/activity";

const page = `<main>${activitySvg}</main>`;
```

Do not concatenate untrusted attributes or content into the markup.

## SVG sprite

```js
import spriteUrl from "vadivam/sprite.svg";

document.querySelector("#activity use").setAttribute(
  "href",
  `${spriteUrl}#vadivam-activity`,
);
```

```html
<svg
  id="activity"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <use></use>
</svg>
```

Serve `sprite.svg` from your own origin, because browsers block cross-origin `<use>`. The sprite contains every icon, so prefer per-icon imports when download size matters.

## Icon font

Import the stylesheet through a bundler, or load it from a CDN:

```js
import "vadivam/font/vadivam.css";
```

```html
<link
  rel="stylesheet"
  href="https://unpkg.com/vadivam@latest/dist/font/vadivam.css"
/>
```

Then use the base class and the icon class together:

```html
<i
  class="vadivam-icon vadivam-icon-activity"
  aria-hidden="true"
></i>
```

The font is WOFF2-only and contains every icon. Hide font icons from assistive technology, and put the accessible name on the surrounding control or in visible text.

## Icon nodes

Named exports are icon-node arrays, not DOM elements or SVG strings:

```js
import { Activity, createElement } from "vadivam";

const svg = createElement(Activity, {
  width: 20,
  height: 20,
  "aria-label": "Activity",
});

document.querySelector("#status")?.append(svg);
```

`createElement(iconNode, attributes?)` returns an `SVGElement` and requires a browser `document`.

You can also import one icon node by path:

```js
import Activity from "vadivam/icons/activity";
```

## Replace placeholders

`createIcons` replaces elements that have a `data-vadivam` attribute:

```html
<i data-vadivam="activity" aria-label="Activity"></i>
<i data-vadivam="search" aria-hidden="true"></i>
```

```js
import { Activity, Search, createIcons } from "vadivam";

createIcons({
  icons: { Activity, Search },
});
```

It looks up each kebab-case name as a PascalCase key in `icons`. New SVGs get the `vadivam` and `vadivam-{name}` classes. If neither the placeholder nor `attrs` has an accessible attribute, role, or title, the SVG gets `aria-hidden="true"`.

To support every name, pass the full registry. This puts every icon in your bundle:

```js
import { createIcons, icons } from "vadivam";

createIcons({ icons });
```

### Options

```js
createIcons({
  icons: { Activity },
  nameAttr: "data-icon",
  attrs: { width: 20, height: 20, class: "app-icon" },
  root: document.querySelector("main"),
  inTemplates: true,
});
```

`nameAttr` changes the marker attribute. `root` may be an `Element`, `Document`, or `DocumentFragment`. Set `inTemplates` to include `<template>` contents. Placeholder attributes override `attrs`.

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name. `vadivam/solid` has the same layout as the root:

```js
import houseSvgUrl from "vadivam/solid/icons/house.svg";
import houseSvg from "vadivam/solid/strings/house";
import spriteUrl from "vadivam/solid/sprite.svg";
import { House, createElement, createIcons } from "vadivam/solid";

const svg = createElement(House, { width: 20, height: 20, "aria-label": "Home" });
```

Solid sprite symbols are named `vadivam-solid-{name}`, so one page can inline both sprites. Set the fill and the fill rule on the `<svg>`:

```html
<svg width="24" height="24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
  <use href="/sprite-solid.svg#vadivam-solid-house"></use>
</svg>
```

The solid font uses the same icon classes with a different base class:

```js
import "vadivam/font/vadivam-solid.css";
```

```html
<i class="vadivam-solid-icon vadivam-icon-house" aria-hidden="true"></i>
```

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin, which draws the outline over a softer second tone. `vadivam/duotone` has the same layout as `vadivam/solid`, except that it has no icon font, because a font glyph has one color:

```js
import houseSvg from "vadivam/duotone/strings/house";
import { House, createElement } from "vadivam/duotone";

const svg = createElement(House, {
  stroke: "navy",
  "secondary-color": "gold",
  "secondary-opacity": 1,
});
```

`createElement` and `createIcons` paint the second tone with `secondary-color` and `secondary-opacity`. Without them it follows `stroke` at its own opacity. In an SVG file or string, the second tone is the first element, and the only one with an `opacity`.

Duotone sprite symbols are named `vadivam-duotone-{name}`. Set the same stroke attributes on the `<svg>` as for an outline icon.

## Manifest and metadata

Use `vadivam/manifest` to search the catalog:

```ts
import { categories, iconNames, icons, iconsByName, styles } from "vadivam/manifest";

console.log(iconNames.includes("activity"));
console.log(iconsByName.activity.componentName); // "Activity"
console.log(icons[0].svg);

// Find icons by synonym or category.
const deleteIcons = icons.filter((icon) => icon.tags.includes("delete"));
const weatherIcons = icons.filter((icon) => icon.categories.includes("weather"));
console.log(categories.find((category) => category.id === "weather")?.title);
```

Each record has `name`, `componentName`, `fileName`, `svgPath`, `tags`, `categories`, `svg`, and `iconNode`, plus `solid` and `duotone` with each twin's `svgPath`, `svg`, and `iconNode`. `tags` are search synonyms. `categories` are ids from the exported `categories` list (`id`, `title`, `description`). `styles` is `["outline", "solid", "duotone"]`.

The name `icons` means two things. In the root `vadivam` entry, `icons` maps component names to icon nodes, and `manifest` is the metadata array. In `vadivam/manifest`, `icons` is the metadata array.

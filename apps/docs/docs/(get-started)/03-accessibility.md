---
title: Accessibility
description: Hide decorative Vadivam icons from assistive technology and give meaningful icons an accessible name in every framework, including React Native.
related:
  - /docs/usage
  - /docs/react-native
  - /docs/design-guide
search:
  keywords: [accessibility, a11y, aria-label, aria-hidden, title, screen reader, accessibilityLabel]
---

An icon is decorative when it repeats nearby text, such as an icon next to a button label. It is meaningful when it carries information on its own, such as an icon-only button or a status indicator.

## Decorative icons

Hide a decorative icon from assistive technology:

```tsx
<button type="button">
  <Activity aria-hidden="true" />
  Activity
</button>
```

Web framework components add `aria-hidden="true"` on their own when you pass no title or accessible attribute. The core `createIcons` helper does the same for unlabeled placeholders. `createElement` does not, so label or hide its result yourself.

## Meaningful icons

Give a meaningful icon an accessible name:

```tsx
<Activity role="img" aria-label="Service is active" />
```

Most framework components also support a `title` prop, which inserts an SVG `<title>` and marks the icon as an image:

```tsx
<Activity title="Service is active" />
```

Lit icons and the [`<vadivam-icon>` element](/docs/html) take a `label` instead. In Flutter, pass `semanticLabel`; in Jetpack Compose, pass `contentDescription`; in SwiftUI, pass `label`.

For React Native, use native accessibility props such as `accessibilityLabel`:

```tsx
<Activity accessibilityLabel="Service is active" accessible />
```

An icon-only button needs a name on the button itself:

```tsx
<button type="button" aria-label="Search">
  <Search aria-hidden="true" />
</button>
```

## Don't rely on shape or color alone

Pair a status icon with text, or give it an accessible name that states the status, such as "Build failed" rather than "Red X".

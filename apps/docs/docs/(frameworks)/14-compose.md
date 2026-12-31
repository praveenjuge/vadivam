---
title: Jetpack Compose
description: Use free, open-source Vadivam icons in Jetpack Compose as ImageVectors and in Android Views as vector drawables.
sidebar:
  label: Compose
seo:
  title: Jetpack Compose Icons – Outline ImageVectors
related:
  - /docs/flutter
  - /docs/react-native
  - /docs/accessibility
search:
  keywords: [android, kotlin, imagevector, vector drawable, material, maven]
---

`com.praveenjuge:vadivam-compose` on Maven Central has every icon as a Compose `ImageVector` and as an Android vector drawable. It needs Android API 23 or newer.

```kotlin
dependencies {
    implementation("com.praveenjuge:vadivam-compose:<version>")
}
```

Use the latest version on [Maven Central](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose). It can trail the GitHub release, because Maven Central limits how much a project publishes each month.

## Basic usage

Icons are extension properties on `VadivamIcons`. Import each one you use:

```kotlin
import com.praveenjuge.vadivam.VadivamIcons
import com.praveenjuge.vadivam.icons.Activity

Icon(VadivamIcons.Activity, contentDescription = null)

Icon(
    imageVector = VadivamIcons.Activity,
    contentDescription = "Activity",
    modifier = Modifier.size(20.dp),
    tint = Color(0xFF3F51B5),
)
```

`Icon` from Material tints the stroke with the current content color.

## Stroke width

Icons draw with a stroke width of `2` view-box units. Use `withStrokeWidth` for a different weight, and wrap it in `remember` inside composables:

```kotlin
import com.praveenjuge.vadivam.withStrokeWidth

val thin = remember { VadivamIcons.Activity.withStrokeWidth(1.5f) }
Icon(thin, contentDescription = null)

// Keep the stroke 2 dp wide when the icon is drawn at 48 dp.
val bold = remember { VadivamIcons.Activity.withStrokeWidth(2f, absoluteSize = 48.dp) }
Icon(bold, contentDescription = null, modifier = Modifier.size(48.dp))
```

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name on `VadivamSolidIcons`. Import solid icons from `com.praveenjuge.vadivam.icons.solid`:

```kotlin
import com.praveenjuge.vadivam.VadivamSolidIcons
import com.praveenjuge.vadivam.icons.solid.House

Icon(VadivamSolidIcons.House, contentDescription = null)
```

Solid icons have no stroke, so `withStrokeWidth` leaves them unchanged. `byName` and `names` from `com.praveenjuge.vadivam.icons.solid` work on `VadivamSolidIcons` too. To import an outline and a solid icon with the same name in one file, alias one of them, such as `import com.praveenjuge.vadivam.icons.solid.House as SolidHouse`.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name on `VadivamDuotoneIcons`, imported from `com.praveenjuge.vadivam.icons.duotone`. It draws the outline over a softer second tone, and `Icon` tints both parts:

```kotlin
import com.praveenjuge.vadivam.VadivamDuotoneIcons
import com.praveenjuge.vadivam.icons.duotone.House
import com.praveenjuge.vadivam.withSecondTone

Icon(VadivamDuotoneIcons.House, contentDescription = null)
```

`withSecondTone` changes the second tone. `Icon` paints every part of a vector in one color, so give it `Color.Unspecified` when the two parts have different colors:

```kotlin
val house = remember {
    VadivamDuotoneIcons.House.withSecondTone(
        color = Color(0xFFFFC107),
        opacity = 1f,
        mainColor = Color(0xFF3F51B5),
    )
}
Icon(house, contentDescription = null, tint = Color.Unspecified)
```

`withStrokeWidth`, `byName`, and `names` work as they do for outline icons.

## Android Views

Every icon is also a vector drawable named `vadivam_` plus the icon name with underscores. Its twins are `vadivam_solid_` and `vadivam_duotone_` plus the name. All are tinted with `colorControlNormal`:

```xml
<ImageView
    android:layout_width="24dp"
    android:layout_height="24dp"
    android:src="@drawable/vadivam_arrow_right"
    android:contentDescription="@null" />

<ImageView
    android:layout_width="24dp"
    android:layout_height="24dp"
    android:src="@drawable/vadivam_solid_house"
    android:contentDescription="@null" />
```

Each [GitHub release](https://github.com/praveenjuge/vadivam/releases/latest) also has the drawables as a zip.

## Runtime names

```kotlin
import com.praveenjuge.vadivam.icons.byName

VadivamIcons.byName("arrow-right")?.let { Icon(it, contentDescription = null) }
```

R8 removes icons and drawables your app doesn't use. Calling `byName` keeps every icon in the app, so prefer the named properties when the icon is known. `VadivamIcons.names` lists every name.

## Accessibility

Pass `contentDescription = null` for decorative icons and a short description for meaningful ones. See [Accessibility](/docs/accessibility).

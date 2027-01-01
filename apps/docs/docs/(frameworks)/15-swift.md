---
title: SwiftUI
description: Use free, open-source Vadivam icons in SwiftUI, UIKit, and AppKit as vector views and template images, in outline, solid, and duotone styles.
seo:
  title: SwiftUI Icons – Outline, Solid, Duotone
related:
  - /docs/flutter
  - /docs/react-native
  - /docs/accessibility
search:
  keywords: [swift, ios, macos, ipados, watchos, tvos, visionos, uikit, appkit, xcode, spm, swift package manager, sf symbols]
---

[`vadivam-swift`](https://github.com/praveenjuge/vadivam-swift) is a Swift package that draws every icon as a vector. It needs iOS 17, macOS 14, tvOS 17, watchOS 10, or visionOS 1, or newer, and has no dependencies.

In Xcode, choose **File > Add Package Dependencies** and enter `https://github.com/praveenjuge/vadivam-swift`. In a `Package.swift`, add the package and its `Vadivam` product:

```swift
dependencies: [
    .package(url: "https://github.com/praveenjuge/vadivam-swift", from: "<version>")
],
targets: [
    .target(
        name: "MyApp",
        dependencies: [.product(name: "Vadivam", package: "vadivam-swift")]
    )
]
```

## Basic usage

```swift
import SwiftUI
import Vadivam

VadivamIcon(.activity)

VadivamIcon(.search, size: 20, strokeWidth: 1.5, label: Text("Search"))
    .foregroundStyle(.indigo)
```

Icon names are lowerCamelCase versions of the kebab-case names, such as `.arrowRight` for `arrow-right`. Xcode completes them after the dot.

Icons take the current foreground style, including gradients and hierarchical styles, and are 24 points by default.

## Stroke width

`strokeWidth` is in view-box units and defaults to `2`. Set `absoluteStrokeWidth: true` to keep the stroke `strokeWidth` points wide at any size.

Set defaults for every icon inside a view:

```swift
HStack {
    VadivamIcon(.activity)
    VadivamIcon(.search)
}
.vadivamIconSize(20)
.vadivamIconStrokeWidth(1.5)
```

## Dynamic Type

Icons keep their size when someone changes the text size. To scale an icon with the text next to it, use `@ScaledMetric`:

```swift
struct InboxRow: View {
    @ScaledMetric(relativeTo: .body) private var iconSize = 24

    var body: some View {
        Label {
            Text("Inbox")
        } icon: {
            VadivamIcon(.inbox, size: iconSize)
        }
    }
}
```

## Solid icons

Every icon has a [solid](/docs/design-guide#solid) twin with the same name on `.solid`:

```swift
VadivamIcon(isActive ? .solid.house : .house)
```

Solid icons have no stroke, so the stroke settings don't change them.

## Duotone icons

Every icon also has a [duotone](/docs/design-guide#duotone) twin with the same name on `.duotone`. It draws the outline over a softer second tone:

```swift
VadivamIcon(.duotone.house)

VadivamIcon(.duotone.house, secondaryColor: .yellow, secondaryOpacity: 1)
    .foregroundStyle(.indigo)
```

`secondaryColor` defaults to the foreground style. To set the second tone for every icon inside a view, use `.vadivamIconSecondTone(color:opacity:)`. The stroke settings work as they do for outline icons.

Template images have one color, so `Image(vadivam:)`, `UIImage`, and `NSImage` take `secondaryOpacity` only.

## Tab items and menus

Tab items and menus take an `Image`. `Image(vadivam:)` makes a template image that they tint:

```swift
TabView {
    HomeView()
        .tabItem {
            Image(vadivam: .house)
            Text("Home")
        }
}
```

`Image(vadivam:)` isn't available on watchOS. Use `VadivamIcon` there and everywhere else, because it stays sharp at any size.

## UIKit and AppKit

```swift
let imageView = UIImageView(image: .vadivam(.house))
imageView.tintColor = .systemIndigo

let button = NSButton(image: .vadivam(.house, size: 16), target: nil, action: nil)
```

Both return template images and take the same `size`, `strokeWidth`, and `absoluteStrokeWidth` as `VadivamIcon`.

## Accessibility

VoiceOver skips icons unless you pass `label`. Label only icons that carry meaning on their own. For an icon-only button, label the button:

```swift
Button {
    isSearching = true
} label: {
    VadivamIcon(.search)
}
.accessibilityLabel("Search")
```

See [Accessibility](/docs/accessibility).

## Runtime names

```swift
if let icon = VadivamIconData(named: "arrow-right") {
    VadivamIcon(icon)
}
```

Pass `style: .solid` or `style: .duotone` for a twin. `VadivamIconData.all`, `VadivamIconData.solid.all`, and `VadivamIconData.duotone.all` list every icon.

Apps only contain the icons they reference. Looking icons up by name or using `all` keeps every icon in the app, so prefer the static names when the icon is known.

`VadivamIconData.cgPath` returns the geometry in a 24 by 24 box, for custom drawing.

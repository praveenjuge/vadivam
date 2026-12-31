# Vadivam for SwiftUI

Pixel-perfect 24px outline, solid, and duotone icons for SwiftUI, UIKit, and AppKit, drawn as vectors.

[Browse icons](https://vadivam.praveenjuge.com) · [SwiftUI docs](https://vadivam.praveenjuge.com/docs/swift) · [Source](https://github.com/praveenjuge/vadivam/tree/main/packages/vadivam-swift) · [GitHub](https://github.com/praveenjuge/vadivam)

In Xcode, choose **File > Add Package Dependencies** and enter `https://github.com/praveenjuge/vadivam-swift`. In a `Package.swift`, add the package, and its `Vadivam` product to your target:

```swift
.package(url: "https://github.com/praveenjuge/vadivam-swift", from: "0.0.98")

.product(name: "Vadivam", package: "vadivam-swift")
```

```swift
import SwiftUI
import Vadivam

VadivamIcon(.arrowRight)

VadivamIcon(.solid.house, size: 20)
    .foregroundStyle(.indigo)

VadivamIcon(.duotone.house, secondaryColor: .yellow, secondaryOpacity: 1)
```

- Every icon in an outline, a solid, and a duotone style, with Xcode autocomplete
- Adjustable size, stroke width, and foreground style, including gradients
- `Image(vadivam: .house)` for tab items and menus, plus `UIImage` and `NSImage` (not on watchOS, where `VadivamIcon` still works)
- No dependencies and no asset catalogs, and apps only contain the icons they reference, unless they look icons up by name
- iOS 17, macOS 14, tvOS 17, watchOS 10, and visionOS 1 or newer

<!-- vadivam-packages:start -->
Package family: [SVG and JavaScript](https://www.npmjs.com/package/vadivam) · [React](https://www.npmjs.com/package/vadivam-react) · [React Native](https://www.npmjs.com/package/vadivam-react-native) · [Vue](https://www.npmjs.com/package/vadivam-vue) · [Svelte](https://www.npmjs.com/package/vadivam-svelte) · [Solid](https://www.npmjs.com/package/vadivam-solid) · [Preact](https://www.npmjs.com/package/vadivam-preact) · [Astro](https://www.npmjs.com/package/vadivam-astro) · [Angular](https://www.npmjs.com/package/vadivam-angular) · [Qwik](https://www.npmjs.com/package/vadivam-qwik) · [Lit](https://www.npmjs.com/package/vadivam-lit) · [Flutter](https://pub.dev/packages/vadivam) · [Compose](https://central.sonatype.com/artifact/com.praveenjuge/vadivam-compose) · [MCP server](https://www.npmjs.com/package/vadivam-mcp)
<!-- vadivam-packages:end -->

Releases are published here from the [Vadivam repository](https://github.com/praveenjuge/vadivam). Send [issues](https://github.com/praveenjuge/vadivam/issues) and pull requests there.

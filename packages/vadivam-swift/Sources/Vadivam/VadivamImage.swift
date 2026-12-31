// watchOS has neither tab bar items nor menus, and no UIGraphicsImageRenderer.
#if !os(watchOS)
import SwiftUI

extension VadivamIconData {
    /// Draws the icon in black into a context whose y-axis points down.
    fileprivate func draw(
        in context: CGContext, size: CGFloat, strokeWidth: CGFloat, absoluteStrokeWidth: Bool
    ) {
        let scale = size / Self.viewBox
        var transform = CGAffineTransform(scaleX: scale, y: scale)
        guard let path = cgPath.copy(using: &transform) else { return }
        context.addPath(path)
        switch style {
        case .solid:
            context.setFillColor(gray: 0, alpha: 1)
            context.fillPath(using: .evenOdd)
        case .outline:
            context.setStrokeColor(gray: 0, alpha: 1)
            context.setLineWidth(
                Self.lineWidth(strokeWidth, absolute: absoluteStrokeWidth, size: size))
            context.setLineCap(.round)
            context.setLineJoin(.round)
            context.strokePath()
        }
    }
}

#if canImport(UIKit)
import UIKit

extension UIImage {
    /// A Vadivam icon as a template image, which UIKit draws in the tint color.
    public static func vadivam(
        _ icon: VadivamIconData,
        size: CGFloat = 24,
        strokeWidth: CGFloat = 2,
        absoluteStrokeWidth: Bool = false
    ) -> UIImage {
        UIGraphicsImageRenderer(size: CGSize(width: size, height: size)).image {
            icon.draw(
                in: $0.cgContext, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth)
        }
        .withRenderingMode(.alwaysTemplate)
    }
}
#elseif canImport(AppKit)
import AppKit

extension NSImage {
    /// A Vadivam icon as a template image, which AppKit draws in the control's
    /// color.
    public static func vadivam(
        _ icon: VadivamIconData,
        size: CGFloat = 24,
        strokeWidth: CGFloat = 2,
        absoluteStrokeWidth: Bool = false
    ) -> NSImage {
        let image = NSImage(size: NSSize(width: size, height: size), flipped: true) { _ in
            guard let context = NSGraphicsContext.current?.cgContext else { return false }
            icon.draw(
                in: context, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth)
            return true
        }
        image.isTemplate = true
        return image
    }
}
#endif

extension Image {
    /// A Vadivam icon as a template image, for places that only take an
    /// `Image`, such as tab items and menus. Use ``VadivamIcon`` elsewhere.
    public init(
        vadivam icon: VadivamIconData,
        size: CGFloat = 24,
        strokeWidth: CGFloat = 2,
        absoluteStrokeWidth: Bool = false
    ) {
        #if canImport(UIKit)
        self.init(
            uiImage: .vadivam(
                icon, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth))
        #else
        self.init(
            nsImage: .vadivam(
                icon, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth))
        #endif
    }
}
#endif

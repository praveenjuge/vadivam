// watchOS has no UIGraphicsImageRenderer.
#if !os(watchOS)
import SwiftUI

extension VadivamIconData {
    /// Draws the icon in black into a context whose y-axis points down.
    fileprivate func draw(
        in context: CGContext, size: CGFloat, strokeWidth: CGFloat, absoluteStrokeWidth: Bool,
        secondaryOpacity: CGFloat?
    ) {
        let lineWidth = Self.lineWidth(strokeWidth, absolute: absoluteStrokeWidth, size: size)
        if let tone = secondTone {
            draw(
                tone.cgPath, filled: tone.isFilled, alpha: secondaryOpacity ?? tone.opacity,
                in: context, size: size, lineWidth: lineWidth)
        }
        draw(
            cgPath, filled: style == .solid, alpha: 1, in: context, size: size,
            lineWidth: lineWidth)
    }

    private func draw(
        _ path: CGPath, filled: Bool, alpha: CGFloat, in context: CGContext, size: CGFloat,
        lineWidth: CGFloat
    ) {
        let scale = size / Self.viewBox
        var transform = CGAffineTransform(scaleX: scale, y: scale)
        guard let path = path.copy(using: &transform) else { return }
        context.addPath(path)
        if filled {
            context.setFillColor(gray: 0, alpha: alpha)
            context.fillPath(using: .evenOdd)
        } else {
            context.setStrokeColor(gray: 0, alpha: alpha)
            context.setLineWidth(lineWidth)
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
        absoluteStrokeWidth: Bool = false,
        secondaryOpacity: CGFloat? = nil
    ) -> UIImage {
        UIGraphicsImageRenderer(size: CGSize(width: size, height: size)).image {
            icon.draw(
                in: $0.cgContext, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth, secondaryOpacity: secondaryOpacity)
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
        absoluteStrokeWidth: Bool = false,
        secondaryOpacity: CGFloat? = nil
    ) -> NSImage {
        let image = NSImage(size: NSSize(width: size, height: size), flipped: true) { _ in
            guard let context = NSGraphicsContext.current?.cgContext else { return false }
            icon.draw(
                in: context, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth, secondaryOpacity: secondaryOpacity)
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
        absoluteStrokeWidth: Bool = false,
        secondaryOpacity: CGFloat? = nil
    ) {
        #if canImport(UIKit)
        self.init(
            uiImage: .vadivam(
                icon, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth, secondaryOpacity: secondaryOpacity))
        #else
        self.init(
            nsImage: .vadivam(
                icon, size: size, strokeWidth: strokeWidth,
                absoluteStrokeWidth: absoluteStrokeWidth, secondaryOpacity: secondaryOpacity))
        #endif
    }
}
#endif

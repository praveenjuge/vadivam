import SwiftUI

/// Draws a Vadivam icon in the current foreground style.
///
/// ```swift
/// VadivamIcon(.search)
/// VadivamIcon(.solid.house, size: 20)
///     .foregroundStyle(.indigo)
/// VadivamIcon(.duotone.house, secondaryColor: .yellow, secondaryOpacity: 1)
/// ```
///
/// VoiceOver skips the icon unless it has a `label`.
public struct VadivamIcon: View {
    @Environment(\.vadivamIconSize) private var defaultSize
    @Environment(\.vadivamIconStroke) private var defaultStroke
    @Environment(\.vadivamIconSecondTone) private var defaultTone

    private let icon: VadivamIconData
    private let size: CGFloat?
    private let strokeWidth: CGFloat?
    private let absoluteStrokeWidth: Bool?
    private let secondaryColor: Color?
    private let secondaryOpacity: Double?
    private let label: Text?

    /// Creates an icon view.
    ///
    /// - Parameters:
    ///   - icon: The icon, such as `.search`, `.solid.search`, or
    ///     `.duotone.search`.
    ///   - size: Width and height in points. Defaults to 24.
    ///   - strokeWidth: Stroke width in view-box units. Defaults to 2. Solid
    ///     icons have no stroke.
    ///   - absoluteStrokeWidth: Keeps the stroke `strokeWidth` points wide at
    ///     every size.
    ///   - secondaryColor: Color of a duotone icon's second tone. Defaults to
    ///     the foreground style.
    ///   - secondaryOpacity: Opacity of a duotone icon's second tone. Defaults
    ///     to 0.15 for a filled tone and 0.3 for softened lines.
    ///   - label: What VoiceOver reads. Leave it out for decorative icons.
    public init(
        _ icon: VadivamIconData,
        size: CGFloat? = nil,
        strokeWidth: CGFloat? = nil,
        absoluteStrokeWidth: Bool? = nil,
        secondaryColor: Color? = nil,
        secondaryOpacity: Double? = nil,
        label: Text? = nil
    ) {
        self.icon = icon
        self.size = size
        self.strokeWidth = strokeWidth
        self.absoluteStrokeWidth = absoluteStrokeWidth
        self.secondaryColor = secondaryColor
        self.secondaryOpacity = secondaryOpacity
        self.label = label
    }

    public var body: some View {
        if let label {
            drawing
                .accessibilityElement()
                .accessibilityLabel(label)
                .accessibilityAddTraits(.isImage)
        } else {
            drawing.accessibilityHidden(true)
        }
    }

    private var drawing: some View {
        let side = max(0, size ?? defaultSize)
        return glyph(side: side).frame(width: side, height: side)
    }

    private func glyph(side: CGFloat) -> some View {
        let stroke = StrokeStyle(
            lineWidth: VadivamIconData.lineWidth(
                strokeWidth ?? defaultStroke.width,
                absolute: absoluteStrokeWidth ?? defaultStroke.isAbsolute,
                size: side
            ),
            lineCap: .round,
            lineJoin: .round
        )
        return ZStack {
            if let tone = icon.secondTone {
                let opacity = secondaryOpacity ?? defaultTone.opacity ?? tone.opacity
                if let color = secondaryColor ?? defaultTone.color {
                    layer(tone.cgPath, filled: tone.isFilled, stroke: stroke)
                        .foregroundStyle(color)
                        .opacity(opacity)
                } else {
                    layer(tone.cgPath, filled: tone.isFilled, stroke: stroke).opacity(opacity)
                }
            }
            layer(icon.cgPath, filled: icon.style == .solid, stroke: stroke)
        }
    }

    @ViewBuilder
    private func layer(_ path: CGPath, filled: Bool, stroke: StrokeStyle) -> some View {
        let shape = VadivamIconShape(cgPath: path)
        if filled {
            shape.fill(style: FillStyle(eoFill: true))
        } else {
            shape.stroke(style: stroke)
        }
    }
}

private struct VadivamIconShape: Shape {
    let cgPath: CGPath

    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / VadivamIconData.viewBox
        return Path(cgPath).applying(
            CGAffineTransform(translationX: rect.minX, y: rect.minY).scaledBy(x: scale, y: scale)
        )
    }
}

struct VadivamIconSecondTone: Equatable {
    var color: Color?
    var opacity: Double?
}

struct VadivamIconStroke: Equatable {
    var width = VadivamIconData.defaultStrokeWidth
    var isAbsolute = false
}

private struct VadivamIconSizeKey: EnvironmentKey {
    static let defaultValue = VadivamIconData.viewBox
}

private struct VadivamIconStrokeKey: EnvironmentKey {
    static let defaultValue = VadivamIconStroke()
}

private struct VadivamIconSecondToneKey: EnvironmentKey {
    static let defaultValue = VadivamIconSecondTone()
}

extension EnvironmentValues {
    var vadivamIconSize: CGFloat {
        get { self[VadivamIconSizeKey.self] }
        set { self[VadivamIconSizeKey.self] = newValue }
    }

    var vadivamIconStroke: VadivamIconStroke {
        get { self[VadivamIconStrokeKey.self] }
        set { self[VadivamIconStrokeKey.self] = newValue }
    }

    var vadivamIconSecondTone: VadivamIconSecondTone {
        get { self[VadivamIconSecondToneKey.self] }
        set { self[VadivamIconSecondToneKey.self] = newValue }
    }
}

extension View {
    /// Sets the default size of the Vadivam icons inside this view, in points.
    public func vadivamIconSize(_ size: CGFloat) -> some View {
        environment(\.vadivamIconSize, size)
    }

    /// Sets the default stroke width of the outline and duotone Vadivam icons
    /// inside this view, in view-box units, or in points when `absolute` is true.
    public func vadivamIconStrokeWidth(_ width: CGFloat, absolute: Bool = false) -> some View {
        environment(\.vadivamIconStroke, VadivamIconStroke(width: width, isAbsolute: absolute))
    }

    /// Sets the default second tone of the duotone Vadivam icons inside this
    /// view. Leave out a value to keep the icon's own.
    public func vadivamIconSecondTone(color: Color? = nil, opacity: Double? = nil) -> some View {
        environment(\.vadivamIconSecondTone, VadivamIconSecondTone(color: color, opacity: opacity))
    }
}

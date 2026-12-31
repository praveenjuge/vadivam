import SwiftUI

/// Draws a Vadivam icon in the current foreground style.
///
/// ```swift
/// VadivamIcon(.search)
/// VadivamIcon(.solid.house, size: 20)
///     .foregroundStyle(.indigo)
/// ```
///
/// VoiceOver skips the icon unless it has a `label`.
public struct VadivamIcon: View {
    @Environment(\.vadivamIconSize) private var defaultSize
    @Environment(\.vadivamIconStroke) private var defaultStroke

    private let icon: VadivamIconData
    private let size: CGFloat?
    private let strokeWidth: CGFloat?
    private let absoluteStrokeWidth: Bool?
    private let label: Text?

    /// Creates an icon view.
    ///
    /// - Parameters:
    ///   - icon: The icon, such as `.search` or `.solid.search`.
    ///   - size: Width and height in points. Defaults to 24.
    ///   - strokeWidth: Stroke width in view-box units. Defaults to 2. Solid
    ///     icons have no stroke.
    ///   - absoluteStrokeWidth: Keeps the stroke `strokeWidth` points wide at
    ///     every size.
    ///   - label: What VoiceOver reads. Leave it out for decorative icons.
    public init(
        _ icon: VadivamIconData,
        size: CGFloat? = nil,
        strokeWidth: CGFloat? = nil,
        absoluteStrokeWidth: Bool? = nil,
        label: Text? = nil
    ) {
        self.icon = icon
        self.size = size
        self.strokeWidth = strokeWidth
        self.absoluteStrokeWidth = absoluteStrokeWidth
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

    @ViewBuilder
    private func glyph(side: CGFloat) -> some View {
        let shape = VadivamIconShape(icon: icon)
        switch icon.style {
        case .solid:
            shape.fill(style: FillStyle(eoFill: true))
        case .outline:
            shape.stroke(
                style: StrokeStyle(
                    lineWidth: VadivamIconData.lineWidth(
                        strokeWidth ?? defaultStroke.width,
                        absolute: absoluteStrokeWidth ?? defaultStroke.isAbsolute,
                        size: side
                    ),
                    lineCap: .round,
                    lineJoin: .round
                )
            )
        }
    }
}

private struct VadivamIconShape: Shape {
    let icon: VadivamIconData

    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / VadivamIconData.viewBox
        return Path(icon.cgPath).applying(
            CGAffineTransform(translationX: rect.minX, y: rect.minY).scaledBy(x: scale, y: scale)
        )
    }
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

extension EnvironmentValues {
    var vadivamIconSize: CGFloat {
        get { self[VadivamIconSizeKey.self] }
        set { self[VadivamIconSizeKey.self] = newValue }
    }

    var vadivamIconStroke: VadivamIconStroke {
        get { self[VadivamIconStrokeKey.self] }
        set { self[VadivamIconStrokeKey.self] = newValue }
    }
}

extension View {
    /// Sets the default size of the Vadivam icons inside this view, in points.
    public func vadivamIconSize(_ size: CGFloat) -> some View {
        environment(\.vadivamIconSize, size)
    }

    /// Sets the default stroke width of the outline Vadivam icons inside this
    /// view, in view-box units, or in points when `absolute` is true.
    public func vadivamIconStrokeWidth(_ width: CGFloat, absolute: Bool = false) -> some View {
        environment(\.vadivamIconStroke, VadivamIconStroke(width: width, isAbsolute: absolute))
    }
}

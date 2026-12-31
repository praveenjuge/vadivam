import CoreGraphics

/// The geometry of one Vadivam icon in a 24 by 24 view box: stroked
/// centerlines for an outline or duotone icon, or even-odd filled shapes for a
/// solid one.
///
/// Every icon is a static property, such as `.arrowRight`. Its twins are on
/// `.solid` and `.duotone`, such as `.solid.arrowRight`.
public struct VadivamIconData: Hashable, Sendable {
    /// The three styles every icon is drawn in.
    public enum Style: Hashable, Sendable {
        /// Stroked lines with round caps and joins.
        case outline
        /// Shapes filled by the even-odd rule.
        case solid
        /// Stroked lines over a softer second tone.
        case duotone
    }

    /// The second tone of a duotone icon, drawn under its lines.
    public struct SecondTone: Hashable, Sendable {
        let commands: String

        /// Whether to fill the tone. When false, stroke it like the icon's lines.
        public let isFilled: Bool

        /// The opacity the tone is drawn for.
        public var opacity: Double { isFilled ? 0.25 : 0.4 }

        /// The tone's geometry in the 24 by 24 view box.
        public var cgPath: CGPath { makePath(commands) }
    }

    /// The solid twin of every icon, as `VadivamIconData.solid`.
    public struct Solid: Sendable {}

    /// The solid twin of every icon, such as `.solid.house`.
    public static var solid: Solid { Solid() }

    /// The duotone twin of every icon, as `VadivamIconData.duotone`.
    public struct Duotone: Sendable {}

    /// The duotone twin of every icon, such as `.duotone.house`.
    public static var duotone: Duotone { Duotone() }

    /// Width and height of the box icons are drawn in.
    public static let viewBox: CGFloat = 24

    /// The stroke width outline and duotone icons are drawn for, in view-box units.
    public static let defaultStrokeWidth: CGFloat = 2

    /// The kebab-case icon name, such as `arrow-right`.
    public let name: String

    /// How the icon is drawn.
    public let style: Style

    let commands: String

    /// The second tone of a duotone icon, to draw under `cgPath`. It's nil in
    /// the other styles, and for the few duotone icons that are a single stroke.
    public let secondTone: SecondTone?

    // Icons are compiled into the code that uses them, which calls this.
    @usableFromInline
    init(_ name: String, _ style: Style, _ commands: String) {
        self.name = name
        self.style = style
        self.commands = commands
        secondTone = nil
    }

    @usableFromInline
    init(_ name: String, _ style: Style, _ commands: String, toneFill: String) {
        self.name = name
        self.style = style
        self.commands = commands
        secondTone = SecondTone(commands: toneFill, isFilled: true)
    }

    @usableFromInline
    init(_ name: String, _ style: Style, _ commands: String, toneLines: String) {
        self.name = name
        self.style = style
        self.commands = commands
        secondTone = SecondTone(commands: toneLines, isFilled: false)
    }

    /// Looks up an icon by its kebab-case name, such as `arrow-right`, or
    /// returns nil when there is none.
    ///
    /// Calling this keeps every icon in the app, so prefer the static
    /// properties when you know the icon.
    @_alwaysEmitIntoClient
    public init?(named name: String, style: Style = .outline) {
        let icons: [VadivamIconData]
        switch style {
        case .outline: icons = Self.all
        case .solid: icons = Self.solid.all
        case .duotone: icons = Self.duotone.all
        }
        guard let icon = icons.first(where: { $0.name == name }) else { return nil }
        self = icon
    }

    /// The icon's geometry in the 24 by 24 view box, for custom drawing. Fill it
    /// by the even-odd rule for a solid icon, or stroke it for the others.
    public var cgPath: CGPath { makePath(commands) }

    /// The width to stroke an icon with when it's drawn at `size`.
    static func lineWidth(_ strokeWidth: CGFloat, absolute: Bool, size: CGFloat) -> CGFloat {
        absolute ? strokeWidth : strokeWidth * size / viewBox
    }
}

private func makePath(_ commands: String) -> CGPath {
    let path = CGMutablePath()
    var scanner = CommandScanner(commands)
    while let command = scanner.next() {
        switch command {
        case .move(let point): path.move(to: point)
        case .line(let point): path.addLine(to: point)
        case .quad(let control, let point): path.addQuadCurve(to: point, control: control)
        case .cubic(let first, let second, let point):
            path.addCurve(to: point, control1: first, control2: second)
        case .close: path.closeSubpath()
        }
    }
    return path
}

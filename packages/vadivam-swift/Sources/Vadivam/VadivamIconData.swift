import CoreGraphics

/// The geometry of one Vadivam icon in a 24 by 24 view box: stroked
/// centerlines for an outline icon, or even-odd filled shapes for a solid one.
///
/// Every icon is a static property, such as `.arrowRight`, and its solid twin
/// is on `.solid`, such as `.solid.arrowRight`.
public struct VadivamIconData: Hashable, Sendable {
    /// The two styles every icon is drawn in.
    public enum Style: Hashable, Sendable {
        /// Stroked lines with round caps and joins.
        case outline
        /// Shapes filled by the even-odd rule.
        case solid
    }

    /// The solid twin of every icon, as `VadivamIconData.solid`.
    public struct Solid: Sendable {}

    /// The solid twin of every icon, such as `.solid.house`.
    public static var solid: Solid { Solid() }

    /// Width and height of the box icons are drawn in.
    public static let viewBox: CGFloat = 24

    /// The stroke width outline icons are drawn for, in view-box units.
    public static let defaultStrokeWidth: CGFloat = 2

    /// The kebab-case icon name, such as `arrow-right`.
    public let name: String

    /// Whether the icon is stroked or filled.
    public let style: Style

    let commands: String

    init(_ name: String, _ style: Style, _ commands: String) {
        self.name = name
        self.style = style
        self.commands = commands
    }

    /// Looks up an icon by its kebab-case name, such as `arrow-right`, or
    /// returns nil when there is none.
    ///
    /// Calling this keeps every icon in the app, so prefer the static
    /// properties when you know the icon.
    public init?(named name: String, style: Style = .outline) {
        let icons = style == .solid ? Self.solidByName : Self.outlineByName
        guard let icon = icons[name] else { return nil }
        self = icon
    }

    private static let outlineByName = byName(all)
    private static let solidByName = byName(solid.all)

    private static func byName(_ icons: [Self]) -> [String: Self] {
        Dictionary(uniqueKeysWithValues: icons.map { ($0.name, $0) })
    }

    /// The icon's geometry in the 24 by 24 view box, for custom drawing. Stroke
    /// it for an outline icon, or fill it by the even-odd rule for a solid one.
    public var cgPath: CGPath {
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

    /// The width to stroke an outline icon with when it's drawn at `size`.
    static func lineWidth(_ strokeWidth: CGFloat, absolute: Bool, size: CGFloat) -> CGFloat {
        absolute ? strokeWidth : strokeWidth * size / viewBox
    }
}

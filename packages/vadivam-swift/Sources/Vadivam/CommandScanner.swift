import CoreGraphics

enum PathCommand: Equatable {
    case move(CGPoint)
    case line(CGPoint)
    case quad(CGPoint, CGPoint)
    case cubic(CGPoint, CGPoint, CGPoint)
    case close
}

/// Reads the path data that scripts/generators/swift.mjs writes: absolute `M`,
/// `L`, `Q`, `C`, and `Z` commands, with one space between numbers.
struct CommandScanner {
    private var bytes: Substring.UTF8View

    init(_ commands: String) {
        bytes = commands[...].utf8
    }

    mutating func next() -> PathCommand? {
        guard let command = bytes.popFirst() else { return nil }
        switch command {
        case UInt8(ascii: "M"): return .move(point())
        case UInt8(ascii: "L"): return .line(point())
        case UInt8(ascii: "Q"): return .quad(point(), point())
        case UInt8(ascii: "C"): return .cubic(point(), point(), point())
        case UInt8(ascii: "Z"): return .close
        default: preconditionFailure("Unknown path command in Vadivam icon data")
        }
    }

    private mutating func point() -> CGPoint {
        let x = number()
        let y = number()
        return CGPoint(x: x, y: y)
    }

    private mutating func number() -> Double {
        if bytes.first == UInt8(ascii: " ") { bytes.removeFirst() }
        let negative = bytes.first == UInt8(ascii: "-")
        if negative { bytes.removeFirst() }
        var digits = 0.0
        var divisor = 1.0
        var isFraction = false
        while let byte = bytes.first {
            if byte == UInt8(ascii: ".") {
                isFraction = true
            } else if byte >= UInt8(ascii: "0"), byte <= UInt8(ascii: "9") {
                digits = digits * 10 + Double(byte - UInt8(ascii: "0"))
                if isFraction { divisor *= 10 }
            } else {
                break
            }
            bytes.removeFirst()
        }
        return (negative ? -digits : digits) / divisor
    }
}

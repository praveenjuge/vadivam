import SwiftUI
import XCTest

@testable import Vadivam

final class VadivamTests: XCTestCase {
    func testEveryIconDrawsInsideTheViewBox() {
        XCTAssertGreaterThan(VadivamIconData.all.count, 1000)
        let canvas = CGRect(x: 0.5, y: 0.5, width: 23, height: 23)
        for icon in VadivamIconData.all + VadivamIconData.solid.all + VadivamIconData.duotone.all {
            let bounds = icon.cgPath.boundingBoxOfPath
            XCTAssertGreaterThan(max(bounds.width, bounds.height), 0, icon.name)
            XCTAssertTrue(canvas.contains(bounds), "\(icon.name) \(icon.style): \(bounds)")
        }
    }

    func testEveryIconHasASolidTwin() {
        XCTAssertEqual(
            VadivamIconData.all.map(\.name), VadivamIconData.solid.all.map(\.name))
        XCTAssertTrue(VadivamIconData.all.allSatisfy { $0.style == .outline })
        XCTAssertTrue(VadivamIconData.solid.all.allSatisfy { $0.style == .solid })
    }

    func testEveryIconHasADuotoneTwin() {
        XCTAssertEqual(
            VadivamIconData.all.map(\.name), VadivamIconData.duotone.all.map(\.name))
        let canvas = CGRect(x: 0.5, y: 0.5, width: 23, height: 23)
        for icon in VadivamIconData.duotone.all {
            XCTAssertEqual(icon.style, .duotone)
            if let tone = icon.secondTone?.cgPath {
                XCTAssertTrue(canvas.contains(tone.boundingBoxOfPath), icon.name)
            }
        }
        XCTAssertEqual(VadivamIconData.duotone.house.secondTone?.opacity, 0.15)
        XCTAssertNil(VadivamIconData.duotone.minus.secondTone)
        XCTAssertNil(VadivamIconData.house.secondTone)
    }

    func testLooksUpIconsByName() {
        XCTAssertEqual(VadivamIconData(named: "arrow-right"), .arrowRight)
        XCTAssertEqual(VadivamIconData(named: "arrow-right", style: .solid), .solid.arrowRight)
        XCTAssertEqual(
            VadivamIconData(named: "arrow-right", style: .duotone), .duotone.arrowRight)
        XCTAssertNil(VadivamIconData(named: "not-an-icon"))
    }

    func testIconsNamedAfterSwiftKeywords() {
        XCTAssertEqual(VadivamIconData.import.name, "import")
        XCTAssertEqual(VadivamIconData.repeat.name, "repeat")
        XCTAssertEqual(VadivamIconData.solid.subscript.name, "subscript")
        XCTAssertEqual(VadivamIconData.type.name, "type")
    }

    func testScansEveryCommand() {
        var scanner = CommandScanner("M1 -2.5L3 4Q5 6 7 8C9 10 11 12 0.0625 14Z")
        XCTAssertEqual(scanner.next(), .move(CGPoint(x: 1, y: -2.5)))
        XCTAssertEqual(scanner.next(), .line(CGPoint(x: 3, y: 4)))
        XCTAssertEqual(scanner.next(), .quad(CGPoint(x: 5, y: 6), CGPoint(x: 7, y: 8)))
        XCTAssertEqual(
            scanner.next(),
            .cubic(CGPoint(x: 9, y: 10), CGPoint(x: 11, y: 12), CGPoint(x: 0.0625, y: 14)))
        XCTAssertEqual(scanner.next(), .close)
        XCTAssertNil(scanner.next())
    }

    func testAbsoluteStrokeWidthIgnoresSize() {
        XCTAssertEqual(VadivamIconData.lineWidth(2, absolute: false, size: 48), 4)
        XCTAssertEqual(VadivamIconData.lineWidth(2, absolute: true, size: 48), 2)
    }

    #if canImport(AppKit) && !targetEnvironment(macCatalyst)
    private func alpha(_ image: NSImage) throws -> [[CGFloat]] {
        let side = Int(image.size.width)
        let bitmap = try XCTUnwrap(
            NSBitmapImageRep(
                bitmapDataPlanes: nil, pixelsWide: side, pixelsHigh: side, bitsPerSample: 8,
                samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0))
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
        image.draw(in: NSRect(x: 0, y: 0, width: side, height: side))
        NSGraphicsContext.restoreGraphicsState()
        return (0..<side).map { y in
            (0..<side).map { x in bitmap.colorAt(x: x, y: y)?.alphaComponent ?? 0 }
        }
    }

    func testImagesAreUprightTemplates() throws {
        let icon = VadivamIconData("corner", .solid, "M2 2L12 2L12 6L2 6Z")
        let image = NSImage.vadivam(icon)
        XCTAssertTrue(image.isTemplate)
        XCTAssertEqual(image.size, NSSize(width: 24, height: 24))
        let pixels = try alpha(image)
        XCTAssertEqual(pixels[4][6], 1, accuracy: 0.01)
        XCTAssertEqual(pixels[20][6], 0, accuracy: 0.01)
    }

    func testSolidImagesKeepTheirHoles() throws {
        let icon = VadivamIconData(
            "ring", .solid, "M2 2L22 2L22 22L2 22ZM8 8L16 8L16 16L8 16Z")
        let pixels = try alpha(.vadivam(icon))
        XCTAssertEqual(pixels[4][4], 1, accuracy: 0.01)
        XCTAssertEqual(pixels[12][12], 0, accuracy: 0.01)
    }

    func testDuotoneImagesDrawASofterSecondTone() throws {
        let icon = VadivamIconData(
            "box", .duotone, "M4 4L20 4", toneFill: "M4 4L20 4L20 20L4 20Z")
        let pixels = try alpha(.vadivam(icon))
        XCTAssertEqual(pixels[12][12], 0.15, accuracy: 0.02)
        XCTAssertEqual(pixels[4][12], 1, accuracy: 0.02)
        let strong = try alpha(.vadivam(icon, secondaryOpacity: 0.5))
        XCTAssertEqual(strong[12][12], 0.5, accuracy: 0.02)
    }

    @MainActor
    func testViewsTakeTheSizeFromTheirParentOrTheirOwn() {
        func size(_ view: some View) -> CGSize { NSHostingView(rootView: view).fittingSize }
        XCTAssertEqual(size(VadivamIcon(.house)), CGSize(width: 24, height: 24))
        XCTAssertEqual(
            size(VStack { VadivamIcon(.solid.house) }.vadivamIconSize(20)),
            CGSize(width: 20, height: 20))
        XCTAssertEqual(
            size(VadivamIcon(.house, size: 32, label: Text("Home")).vadivamIconSize(20)),
            CGSize(width: 32, height: 32))
    }
    #endif
}

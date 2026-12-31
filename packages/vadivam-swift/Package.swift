// swift-tools-version: 5.9

import PackageDescription

let package = Package(
    name: "vadivam-swift",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
        .tvOS(.v17),
        .watchOS(.v10),
        .visionOS(.v1),
    ],
    products: [
        .library(name: "Vadivam", targets: ["Vadivam"]),
    ],
    targets: [
        .target(name: "Vadivam"),
        .testTarget(name: "VadivamTests", dependencies: ["Vadivam"]),
    ]
)

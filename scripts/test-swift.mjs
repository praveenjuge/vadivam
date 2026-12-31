import { existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import { root } from "./lib/paths.mjs";
import { targetsById } from "./packages.mjs";
import { componentSnippet } from "./snippets.mjs";

const cwd = path.join(root, targetsById.swift.directory);

if (!existsSync(path.join(cwd, "Sources/Vadivam/Generated")))
  throw new Error("The Swift icons are missing; run bun run icons:build");

await $`swift test`.cwd(cwd);

// CGFloat is a Float on arm64_32 watches and a Double everywhere else.
for (const [sdk, triple] of [
  ["iphoneos", "arm64-apple-ios17.0"],
  ["appletvos", "arm64-apple-tvos17.0"],
  ["watchos", "arm64_32-apple-watchos10.0"],
  ["xros", "arm64-apple-xros1.0"],
]) {
  const sdkPath = (await $`xcrun --sdk ${sdk} --show-sdk-path`.text()).trim();
  console.log(`Building for ${triple}`);
  await $`swift build --target Vadivam --triple ${triple} --sdk ${sdkPath} --scratch-path ${`.build/${sdk}`}`.cwd(
    cwd,
  );
}

// The docs promise that release builds leave out unused icons. The app uses the
// snippet people copy, so it also fails when that snippet stops compiling.
const snippet = componentSnippet("swift", "House", {
  size: 32,
  color: "#e11d48",
  strokeWidth: 1.5,
}).replace("\n\nVadivamIcon(", "\n\nlet icon = VadivamIcon(");
const app = (
  await $`mktemp -d ${path.join(tmpdir(), "vadivam-app-XXXXXX")}`.text()
).trim();
try {
  await Bun.write(
    path.join(app, "Package.swift"),
    `// swift-tools-version: 5.9
import PackageDescription
let package = Package(
    name: "app",
    platforms: [.macOS(.v14)],
    dependencies: [.package(name: "vadivam-swift", path: ${JSON.stringify(cwd)})],
    targets: [
        .executableTarget(name: "app", dependencies: [.product(name: "Vadivam", package: "vadivam-swift")])
    ]
)
`,
  );
  await Bun.write(
    path.join(app, "Sources/app/main.swift"),
    `${snippet}\nprint(icon, Image(vadivam: .house), VadivamIconData.house.cgPath)\n`,
  );
  await $`swift build -c release`.cwd(app);
  const products = (
    await $`swift build -c release --show-bin-path`.cwd(app).text()
  ).trim();
  // Unlike Bun.file, this throws when the app isn't there.
  const { size } = statSync(path.join(products, "app"));
  const limit = 1024 * 1024;
  if (size > limit)
    throw new Error(
      `An app with one icon is ${size} bytes, over ${limit}; unused icons are no longer stripped`,
    );
  console.log(`An app with one icon is ${size} bytes.`);
} finally {
  await $`rm -rf ${app}`;
}

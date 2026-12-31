set -x
swift --version; sw_vers
bun -e 'import {readIcons} from "./scripts/icon-source.mjs"; import {styles} from "./scripts/icon-styles.mjs"; import {build} from "./scripts/generators/swift.mjs"; const iconsByStyle={}; for (const s of Object.values(styles)) iconsByStyle[s.id]=await readIcons(s); await build({iconsByStyle,directory:"packages/vadivam-swift"})'
P=$PWD/packages/vadivam-swift
rm -rf /tmp/split; cp -R $P /tmp/split
base64 -d > /tmp/split/Sources/Vadivam/VadivamIconData.swift <<'B'
aW1wb3J0IENvcmVHcmFwaGljcwoKLy8vIFRoZSBnZW9tZXRyeSBvZiBvbmUgVmFkaXZhbSBpY29u
IGluIGEgMjQgYnkgMjQgdmlldyBib3g6IHN0cm9rZWQKLy8vIGNlbnRlcmxpbmVzIGZvciBhbiBv
dXRsaW5lIGljb24sIG9yIGV2ZW4tb2RkIGZpbGxlZCBzaGFwZXMgZm9yIGEgc29saWQgb25lLgov
Ly8KLy8vIEV2ZXJ5IGljb24gaXMgYSBzdGF0aWMgcHJvcGVydHksIHN1Y2ggYXMgYC5hcnJvd1Jp
Z2h0YCwgYW5kIGl0cyBzb2xpZCB0d2luCi8vLyBpcyBvbiBgLnNvbGlkYCwgc3VjaCBhcyBgLnNv
bGlkLmFycm93UmlnaHRgLgpwdWJsaWMgc3RydWN0IFZhZGl2YW1JY29uRGF0YTogSGFzaGFibGUs
IFNlbmRhYmxlIHsKICAgIC8vLyBUaGUgdHdvIHN0eWxlcyBldmVyeSBpY29uIGlzIGRyYXduIGlu
LgogICAgcHVibGljIGVudW0gU3R5bGU6IEhhc2hhYmxlLCBTZW5kYWJsZSB7CiAgICAgICAgLy8v
IFN0cm9rZWQgbGluZXMgd2l0aCByb3VuZCBjYXBzIGFuZCBqb2lucy4KICAgICAgICBjYXNlIG91
dGxpbmUKICAgICAgICAvLy8gU2hhcGVzIGZpbGxlZCBieSB0aGUgZXZlbi1vZGQgcnVsZS4KICAg
ICAgICBjYXNlIHNvbGlkCiAgICB9CgogICAgLy8vIFRoZSBzb2xpZCB0d2luIG9mIGV2ZXJ5IGlj
b24sIGFzIGBWYWRpdmFtSWNvbkRhdGEuc29saWRgLgogICAgcHVibGljIHN0cnVjdCBTb2xpZDog
U2VuZGFibGUge30KCiAgICAvLy8gVGhlIHNvbGlkIHR3aW4gb2YgZXZlcnkgaWNvbiwgc3VjaCBh
cyBgLnNvbGlkLmhvdXNlYC4KICAgIHB1YmxpYyBzdGF0aWMgdmFyIHNvbGlkOiBTb2xpZCB7IFNv
bGlkKCkgfQoKICAgIC8vLyBXaWR0aCBhbmQgaGVpZ2h0IG9mIHRoZSBib3ggaWNvbnMgYXJlIGRy
YXduIGluLgogICAgcHVibGljIHN0YXRpYyBsZXQgdmlld0JveDogQ0dGbG9hdCA9IDI0CgogICAg
Ly8vIFRoZSBzdHJva2Ugd2lkdGggb3V0bGluZSBpY29ucyBhcmUgZHJhd24gZm9yLCBpbiB2aWV3
LWJveCB1bml0cy4KICAgIHB1YmxpYyBzdGF0aWMgbGV0IGRlZmF1bHRTdHJva2VXaWR0aDogQ0dG
bG9hdCA9IDIKCiAgICAvLy8gVGhlIGtlYmFiLWNhc2UgaWNvbiBuYW1lLCBzdWNoIGFzIGBhcnJv
dy1yaWdodGAuCiAgICBwdWJsaWMgbGV0IG5hbWU6IFN0cmluZwoKICAgIC8vLyBXaGV0aGVyIHRo
ZSBpY29uIGlzIHN0cm9rZWQgb3IgZmlsbGVkLgogICAgcHVibGljIGxldCBzdHlsZTogU3R5bGUK
CiAgICBsZXQgY29tbWFuZHM6IFN0cmluZwoKICAgIGluaXQoXyBuYW1lOiBTdHJpbmcsIF8gc3R5
bGU6IFN0eWxlLCBfIGNvbW1hbmRzOiBTdHJpbmcpIHsKICAgICAgICBzZWxmLm5hbWUgPSBuYW1l
CiAgICAgICAgc2VsZi5zdHlsZSA9IHN0eWxlCiAgICAgICAgc2VsZi5jb21tYW5kcyA9IGNvbW1h
bmRzCiAgICB9CgogICAgLy8vIFRoZSBpY29uJ3MgZ2VvbWV0cnkgaW4gdGhlIDI0IGJ5IDI0IHZp
ZXcgYm94LCBmb3IgY3VzdG9tIGRyYXdpbmcuIFN0cm9rZQogICAgLy8vIGl0IGZvciBhbiBvdXRs
aW5lIGljb24sIG9yIGZpbGwgaXQgYnkgdGhlIGV2ZW4tb2RkIHJ1bGUgZm9yIGEgc29saWQgb25l
LgogICAgcHVibGljIHZhciBjZ1BhdGg6IENHUGF0aCB7CiAgICAgICAgbGV0IHBhdGggPSBDR011
dGFibGVQYXRoKCkKICAgICAgICB2YXIgc2Nhbm5lciA9IENvbW1hbmRTY2FubmVyKGNvbW1hbmRz
KQogICAgICAgIHdoaWxlIGxldCBjb21tYW5kID0gc2Nhbm5lci5uZXh0KCkgewogICAgICAgICAg
ICBzd2l0Y2ggY29tbWFuZCB7CiAgICAgICAgICAgIGNhc2UgLm1vdmUobGV0IHBvaW50KTogcGF0
aC5tb3ZlKHRvOiBwb2ludCkKICAgICAgICAgICAgY2FzZSAubGluZShsZXQgcG9pbnQpOiBwYXRo
LmFkZExpbmUodG86IHBvaW50KQogICAgICAgICAgICBjYXNlIC5xdWFkKGxldCBjb250cm9sLCBs
ZXQgcG9pbnQpOiBwYXRoLmFkZFF1YWRDdXJ2ZSh0bzogcG9pbnQsIGNvbnRyb2w6IGNvbnRyb2wp
CiAgICAgICAgICAgIGNhc2UgLmN1YmljKGxldCBmaXJzdCwgbGV0IHNlY29uZCwgbGV0IHBvaW50
KToKICAgICAgICAgICAgICAgIHBhdGguYWRkQ3VydmUodG86IHBvaW50LCBjb250cm9sMTogZmly
c3QsIGNvbnRyb2wyOiBzZWNvbmQpCiAgICAgICAgICAgIGNhc2UgLmNsb3NlOiBwYXRoLmNsb3Nl
U3VicGF0aCgpCiAgICAgICAgICAgIH0KICAgICAgICB9CiAgICAgICAgcmV0dXJuIHBhdGgKICAg
IH0KCiAgICAvLy8gVGhlIHdpZHRoIHRvIHN0cm9rZSBhbiBvdXRsaW5lIGljb24gd2l0aCB3aGVu
IGl0J3MgZHJhd24gYXQgYHNpemVgLgogICAgc3RhdGljIGZ1bmMgbGluZVdpZHRoKF8gc3Ryb2tl
V2lkdGg6IENHRmxvYXQsIGFic29sdXRlOiBCb29sLCBzaXplOiBDR0Zsb2F0KSAtPiBDR0Zsb2F0
IHsKICAgICAgICBhYnNvbHV0ZSA/IHN0cm9rZVdpZHRoIDogc3Ryb2tlV2lkdGggKiBzaXplIC8g
dmlld0JveAogICAgfQp9Cg==
B
base64 -d > /tmp/split/Sources/Vadivam/VadivamIconLookup.swift <<'B'
Ly8gVGhlc2UgcmVmZXIgdG8gZXZlcnkgaWNvbi4gRWxzZXdoZXJlIGluIHRoZSBtb2R1bGUsIHRo
ZSBsaW5rZXIgY2FuIGtlZXAgdGhlbSwKLy8gYW5kIHNvIGV2ZXJ5IGljb24sIGluIGFwcHMgdGhh
dCBuZXZlciBsb29rIG9uZSB1cC4KZXh0ZW5zaW9uIFZhZGl2YW1JY29uRGF0YSB7CiAgICAvLy8g
TG9va3MgdXAgYW4gaWNvbiBieSBpdHMga2ViYWItY2FzZSBuYW1lLCBzdWNoIGFzIGBhcnJvdy1y
aWdodGAsIG9yCiAgICAvLy8gcmV0dXJucyBuaWwgd2hlbiB0aGVyZSBpcyBub25lLgogICAgLy8v
CiAgICAvLy8gQ2FsbGluZyB0aGlzIGtlZXBzIGV2ZXJ5IGljb24gaW4gdGhlIGFwcCwgc28gcHJl
ZmVyIHRoZSBzdGF0aWMKICAgIC8vLyBwcm9wZXJ0aWVzIHdoZW4geW91IGtub3cgdGhlIGljb24u
CiAgICBwdWJsaWMgaW5pdD8obmFtZWQgbmFtZTogU3RyaW5nLCBzdHlsZTogU3R5bGUgPSAub3V0
bGluZSkgewogICAgICAgIGxldCBpY29ucyA9IHN0eWxlID09IC5zb2xpZCA/IFNlbGYuc29saWRC
eU5hbWUgOiBTZWxmLm91dGxpbmVCeU5hbWUKICAgICAgICBndWFyZCBsZXQgaWNvbiA9IGljb25z
W25hbWVdIGVsc2UgeyByZXR1cm4gbmlsIH0KICAgICAgICBzZWxmID0gaWNvbgogICAgfQoKICAg
IHByaXZhdGUgc3RhdGljIGxldCBvdXRsaW5lQnlOYW1lID0gYnlOYW1lKGFsbCkKICAgIHByaXZh
dGUgc3RhdGljIGxldCBzb2xpZEJ5TmFtZSA9IGJ5TmFtZShzb2xpZC5hbGwpCgogICAgcHJpdmF0
ZSBzdGF0aWMgZnVuYyBieU5hbWUoXyBpY29uczogW1NlbGZdKSAtPiBbU3RyaW5nOiBTZWxmXSB7
CiAgICAgICAgRGljdGlvbmFyeSh1bmlxdWVLZXlzV2l0aFZhbHVlczogaWNvbnMubWFwIHsgKCQw
Lm5hbWUsICQwKSB9KQogICAgfQp9Cg==
B
S='_$s7Vadivam0A8IconDataV15alarmClockCheckACvgZ'
run() { # name package main
  d=/tmp/app-$1; mkdir -p $d/Sources/app; printf "$3" > $d/Sources/app/main.swift
  cat > $d/Package.swift <<P
// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "app", platforms: [.macOS(.v14)], dependencies: [.package(name: "vadivam-swift", path: "$2")], targets: [.executableTarget(name: "app", dependencies: [.product(name: "Vadivam", package: "vadivam-swift")])])
P
  cd $d
  { swift build -c release -v > build.log 2>&1; A=.build/release/app
  echo "== $1"; ls -l $A; size -m $A; nm $A | wc -l; nm $A | grep -c 'V.*vgZ$'; nm $A | swift demangle | grep -i 'alarmClockCheck' | head
  grep -- '-emit-executable' build.log | tail -1 | cut -c1-900
  L=$(grep -- '-emit-executable' build.log | tail -1)
  O=$(nm $A | grep -o '_\$s7Vadivam.*alarmClockCheck.*vgZ$' | head -1)
  [ -n "$O" ] && { echo "$L -Xlinker -why_live -Xlinker '$O'" > why.sh; bash why.sh 2>&1 | tail -25 | cut -c1-250; }
  } > out.txt 2>&1
  cd - >/dev/null
}
CG='import Vadivam\nprint(VadivamIconData.house.cgPath)\n'
UI='import SwiftUI\nimport Vadivam\nlet icon = VadivamIcon(.house, size: 32)\nprint(icon, Image(vadivam: .house), VadivamIconData.house.cgPath)\n'
run cg $P "$CG"
run ui $P "$UI"
run split /tmp/split "$UI"
cat /tmp/app-*/out.txt

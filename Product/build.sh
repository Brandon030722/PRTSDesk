#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
qa=false
bundle='Build/博士值班室.app'
opts=(-O)
if [[ "${1:-}" == "--qa" ]]; then
  qa=true
  bundle='Build/值班室验收.app'
  opts=(-Onone -D QA)
fi
python3 prepare.py
if [[ ! -s Art/DeskIcon.png || "${REBUILD_ICON:-0}" == 1 ]]; then
  node QA/icon.cjs
fi
base="$bundle/Contents"
rm -rf "$base/Resources/Pages"
mkdir -p "$base/MacOS" "$base/Resources/Pages" Build/PRTSDesk.iconset
if [[ ! -s Build/PRTSDesk.icns || Art/DeskIcon.png -nt Build/PRTSDesk.icns ]]; then
  for w in 16 32 128 256 512; do
    sips -z "$w" "$w" Art/DeskIcon.png --out "Build/PRTSDesk.iconset/icon_${w}x${w}.png" >/dev/null
    sips -z "$((w*2))" "$((w*2))" Art/DeskIcon.png --out "Build/PRTSDesk.iconset/icon_${w}x${w}@2x.png" >/dev/null
  done
  iconutil -c icns Build/PRTSDesk.iconset
fi
cp Info.plist "$base/Info.plist"
if $qa; then
  plutil -replace CFBundleIdentifier -string studio.prtsdesk.verify "$base/Info.plist"
  plutil -replace CFBundleDisplayName -string 值班室验收 "$base/Info.plist"
fi
cp Build/PRTSDesk.icns "$base/Resources/"
cp Build/Pages/* "$base/Resources/Pages/"
plutil -lint "$base/Info.plist"
swiftc -warnings-as-errors -target arm64-apple-macos14 "${opts[@]}" Native/*.swift -o "$base/MacOS/PRTSDesk"
codesign --force -s - --options runtime --timestamp=none "$bundle"
codesign --verify --strict --deep "$bundle"
echo "$bundle"

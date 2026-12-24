#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
target="${1:-$PWD/build/Trio.app}"
grok="${2:-$PWD/../grok}"
scratch="${3:-$PWD/build/temp}"
if [ ! -x "$grok" ]; then
 echo "Grok Build CLI yolunu ikinci parametre olarak ver." >&2
 exit 1
fi
mkdir -p "$scratch/Trio.iconset" "$target/Contents/"{MacOS,Resources/ui,Helpers}
swiftc -swift-version 5 -module-cache-path "$scratch/modules" -O Trio.swift RunAlerts.swift -o "$target/Contents/MacOS/Trio" -framework AppKit -framework WebKit
swiftc -module-cache-path "$scratch/modules" Icon.swift -o "$scratch/draw-icon"
"$scratch/draw-icon" "$scratch/Trio.iconset"
iconutil -c icns "$scratch/Trio.iconset" -o "$target/Contents/Resources/Trio.icns"
cp Info.plist "$target/Contents/"
if [ ! -d node_modules/playwright-core ] || [ ! -d node_modules/ipaddr.js ]; then
 npm ci --ignore-scripts --no-fund --no-audit
fi
cp ./*.mjs package.json package-lock.json "$target/Contents/Resources/"
mkdir -p "$target/Contents/Resources/node_modules"
for dep in playwright-core ipaddr.js; do
 ditto "node_modules/$dep" "$target/Contents/Resources/node_modules/$dep"
done
cp ui/* "$target/Contents/Resources/ui/"
if [ ! -f "$target/Contents/Helpers/grok" ] || ! cmp -s "$grok" "$target/Contents/Helpers/grok"; then
 cp "$grok" "$target/Contents/Helpers/grok"
fi
codesign -s - --force --timestamp=none "$target"

#!/bin/zsh
# draws the app icon and packs it: icon/JETLINE.icns, icon/JETLINE.png (1024)
set -e; cd "$(dirname "$0")"; T=$(mktemp -d)
swiftc -O -o $T/draw draw.swift; $T/draw $T/JETLINE.iconset; iconutil -c icns -o JETLINE.icns $T/JETLINE.iconset; cp $T/JETLINE.iconset/icon_512x512@2x.png JETLINE.png; rm -rf $T

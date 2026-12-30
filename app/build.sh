#!/bin/zsh
# builds the game script and the Mac app: build/JETLINE.app (and build/Jetline for tests)
set -e; cd "$(dirname "$0")"
[[ "$1" == swift ]] || node js/build.mjs
swiftc -O -wmo -enforce-exclusivity=unchecked -o build/Jetline Sources/main.swift Sources/*/*.swift -framework AppKit -framework Metal -framework JavaScriptCore -framework QuartzCore -framework AVFoundation -framework WebKit 2>&1 | grep -E "error|warning: var" || true
codesign -s - -f --entitlements jit.entitlements build/Jetline 2>/dev/null
# a new copy, swapped in at the end: writing into an app that is open would stop it
rm -rf build/new.app; A=build/new.app/Contents; mkdir -p $A/MacOS $A/Resources; cp build/Jetline $A/MacOS/; cp build/game.js $A/Resources/; cp icon/JETLINE.icns $A/Resources/ # drawn by icon/make.sh
mkdir -p build/music; cp ../web/assets/music_*.m4a build/music/ 2>/dev/null || true # made by the web project's tools/music
cp -R build/music build/assets $A/Resources/
cat > $A/Info.plist <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>CFBundleExecutable</key><string>Jetline</string><key>CFBundleIdentifier</key><string>local.jetline.native</string><key>CFBundleIconFile</key><string>JETLINE</string><key>CFBundleName</key><string>JETLINE</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>0.1</string><key>LSMinimumSystemVersion</key><string>14.0</string><key>NSHighResolutionCapable</key><true/><key>LSApplicationCategoryType</key><string>public.app-category.games</string></dict></plist>
P
codesign -s - -f --entitlements jit.entitlements build/new.app 2>/dev/null; 
[[ -d build/JETLINE.app ]] && mv build/JETLINE.app build/old-$$.app; mv build/new.app build/JETLINE.app
pgrep -x Jetline >/dev/null || rm -rf build/old*.app(N) # an open app keeps its files
ls -la build | tail -4

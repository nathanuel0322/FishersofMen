#!/usr/bin/env bash
# Builds the app and runs it in an iOS Simulator.
#
# `npx expo run:ios` can't finish on Xcode 27: it looks for Simulator.app, which Xcode 27 replaced with DeviceHub.app.
# This does the same steps directly. Start the bundler in another terminal first: `npx expo start` (from client/).
#
# Usage: scripts/run-ios-simulator.sh ["iPhone 18 Pro"]
set -euo pipefail
cd "$(dirname "$0")/.."

# CocoaPods fails with an encoding error without a UTF-8 locale.
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8

DEVICE_NAME="${1:-iPhone 18 Pro}"
DEVICE_ID=$(xcrun simctl list devices available | grep -F "$DEVICE_NAME (" | head -1 | grep -oE '[0-9A-F-]{36}')
if [ -z "$DEVICE_ID" ]; then
    echo "No simulator named \"$DEVICE_NAME\". Available iPhones:"
    xcrun simctl list devices available | grep -i iphone
    exit 1
fi

[ -d ios ] || npx expo prebuild -p ios

xcrun simctl boot "$DEVICE_ID" 2>/dev/null || true
open -a DeviceHub 2>/dev/null || open -a Simulator 2>/dev/null || true

xcodebuild -workspace ios/FishersofMen.xcworkspace -scheme FishersofMen -configuration Debug \
    -destination "id=$DEVICE_ID" -derivedDataPath ios/build -quiet

xcrun simctl install "$DEVICE_ID" ios/build/Build/Products/Debug-iphonesimulator/FishersofMen.app
xcrun simctl launch "$DEVICE_ID" com.nathanueldixon.fishersofmen
echo "Launched on $DEVICE_NAME."

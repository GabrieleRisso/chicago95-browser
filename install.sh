#!/usr/bin/env bash
# Rusty Chrome — Installation Wizard
# Works on Linux and macOS. Only prerequisite: Google Chrome.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
EXT_DIR="$ROOT/extension"
VERSION="5.0"

# ── Colors ──
if [ -t 1 ]; then
    B='\033[1m'; D='\033[2m'; R='\033[0m'; C='\033[36m'; G='\033[32m'; Y='\033[33m'; RED='\033[31m'; RU='\033[38;5;208m'
else
    B=''; D=''; R=''; C=''; G=''; Y=''; RED=''; RU=''
fi

# ── Uninstall ──
if [ "${1:-}" = "--remove" ]; then
    echo ""
    echo -e "  ${B}Rusty Chrome — Uninstall${R}"
    echo ""
    case "$(uname -s)" in
        Linux)
            rm -f "$HOME/.local/share/applications/rusty-chrome.desktop"
            rm -f "$HOME/.local/share/icons/rusty-chrome.png"
            update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
            ;;
        Darwin)
            rm -rf "$HOME/Applications/Rusty Chrome.app"
            ;;
    esac
    echo -e "  ${G}✓${R} Launcher removed."
    echo "  To fully remove, also delete the extension from chrome://extensions"
    echo ""
    exit 0
fi

# ════════════════════════════════════════════════════════════════
# WELCOME SCREEN
# ════════════════════════════════════════════════════════════════
clear 2>/dev/null || true
echo ""
echo -e "  ${B}╔══════════════════════════════════════════════════════════╗${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}║${R}              ${RU}${B}R U S T Y   C H R O M E${R}                  ${B}║${R}"
echo -e "  ${B}║${R}              ${D}v${VERSION} — CDE/Motif Browser Shell${R}          ${B}║${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}╠══════════════════════════════════════════════════════════╣${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}║${R}  ${D}A complete retro browser built on Google Chrome${R}       ${B}║${R}"
echo -e "  ${B}║${R}  ${D}with CDE 3D bevels, Motif widgets, 132 themes,${R}       ${B}║${R}"
echo -e "  ${B}║${R}  ${D}and Chicago95 icons. No native Chrome UI visible.${R}    ${B}║${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}║${R}  ${D}Menu bar · Toolbar · Tab bar · Status bar${R}           ${B}║${R}"
echo -e "  ${B}║${R}  ${D}All Chrome features · All your extensions${R}           ${B}║${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}╠══════════════════════════════════════════════════════════╣${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}║${R}  ${Y}Created by${R}   ${B}Gabriele Risso${R}                         ${B}║${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}║${R}  ${Y}Inspired by${R}  ${D}CDE — Common Desktop Environment${R}       ${B}║${R}"
echo -e "  ${B}║${R}               ${D}OSF/Motif Widget Toolkit${R}                ${B}║${R}"
echo -e "  ${B}║${R}               ${D}Netscape Navigator${R}                      ${B}║${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}║${R}  ${Y}Icons${R}        ${D}Chicago95 by grassmunk${R}                  ${B}║${R}"
echo -e "  ${B}║${R}  ${Y}License${R}      ${D}GPL-3.0${R}                                ${B}║${R}"
echo -e "  ${B}║                                                        ║${R}"
echo -e "  ${B}╚══════════════════════════════════════════════════════════╝${R}"
echo ""

read -p "  Press ENTER to begin installation, or Ctrl+C to cancel... " -r
echo ""

# ════════════════════════════════════════════════════════════════
# STEP 1: Check prerequisites
# ════════════════════════════════════════════════════════════════
echo -e "  ${B}STEP 1/4${R} — Checking prerequisites"
echo ""

find_chrome() {
    case "$(uname -s)" in
        Darwin)
            for c in \
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
                "$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
                "/Applications/Chromium.app/Contents/MacOS/Chromium"; do
                [ -x "$c" ] && echo "$c" && return 0
            done
            ;;
        Linux)
            for c in google-chrome-stable google-chrome chromium-browser chromium brave-browser; do
                command -v "$c" &>/dev/null && echo "$c" && return 0
            done
            ;;
    esac
    return 1
}

CHROME=$(find_chrome) || {
    echo -e "  ${RED}✗${R} Google Chrome not found!"
    echo ""
    echo "    Please install Chrome first: https://www.google.com/chrome/"
    echo ""
    exit 1
}
echo -e "  ${G}✓${R} Google Chrome: ${D}$CHROME${R}"

if [ ! -f "$EXT_DIR/manifest.json" ]; then
    echo -e "  ${RED}✗${R} Extension files missing!"
    exit 1
fi
echo -e "  ${G}✓${R} Extension: ${D}v${VERSION}, 132 themes, 44 icons bundled${R}"

OS="$(uname -s)"
echo -e "  ${G}✓${R} Operating system: ${D}${OS}${R}"
echo ""

# ════════════════════════════════════════════════════════════════
# STEP 2: Create application launcher
# ════════════════════════════════════════════════════════════════
echo -e "  ${B}STEP 2/4${R} — Creating ${RU}Rusty Chrome${R} application launcher"
echo ""

chmod +x "$ROOT/launch.sh"
ICON_SRC="$EXT_DIR/icons/ext-128.png"

case "$OS" in
    Linux)
        mkdir -p "$HOME/.local/share/icons"
        cp "$ICON_SRC" "$HOME/.local/share/icons/rusty-chrome.png"

        mkdir -p "$HOME/.local/share/applications"
        cat > "$HOME/.local/share/applications/rusty-chrome.desktop" << DESKTOP
[Desktop Entry]
Name=Rusty Chrome
GenericName=Web Browser
Comment=Retro CDE/Motif browser — by Gabriele Risso. Powered by Chicago95, CDE, and Motif.
Exec=bash $ROOT/launch.sh %U
Icon=$HOME/.local/share/icons/rusty-chrome.png
Terminal=false
Type=Application
Categories=Network;WebBrowser;
Keywords=browser;web;cde;retro;motif;netscape;chicago95;rusty;chrome;
StartupWMClass=google-chrome
MimeType=text/html;text/xml;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;
DESKTOP
        update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
        echo -e "  ${G}✓${R} Desktop entry: ${B}Rusty Chrome${R}"
        echo -e "    ${D}→ Find 'Rusty Chrome' in your application menu${R}"
        ;;

    Darwin)
        APP_DIR="$HOME/Applications/Rusty Chrome.app"
        mkdir -p "$APP_DIR/Contents/MacOS"
        mkdir -p "$APP_DIR/Contents/Resources"

        cat > "$APP_DIR/Contents/MacOS/launch" << LAUNCH
#!/bin/bash
exec bash "$ROOT/launch.sh" "\$@"
LAUNCH
        chmod +x "$APP_DIR/Contents/MacOS/launch"
        cp "$ICON_SRC" "$APP_DIR/Contents/Resources/icon.png"

        ICON_FILE="icon.png"
        if command -v sips &>/dev/null && command -v iconutil &>/dev/null; then
            ICONSET="$APP_DIR/Contents/Resources/icon.iconset"
            mkdir -p "$ICONSET"
            for size in 16 32 64 128 256; do
                sips -z $size $size "$ICON_SRC" --out "$ICONSET/icon_${size}x${size}.png" &>/dev/null || true
            done
            for size in 16 32 64 128; do
                double=$((size * 2))
                sips -z $double $double "$ICON_SRC" --out "$ICONSET/icon_${size}x${size}@2x.png" &>/dev/null || true
            done
            if iconutil -c icns "$ICONSET" -o "$APP_DIR/Contents/Resources/icon.icns" 2>/dev/null; then
                ICON_FILE="icon"
            fi
            rm -rf "$ICONSET"
        fi

        cat > "$APP_DIR/Contents/Info.plist" << PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key><string>Rusty Chrome</string>
    <key>CFBundleDisplayName</key><string>Rusty Chrome</string>
    <key>CFBundleIdentifier</key><string>com.gabrielerisso.rusty-chrome</string>
    <key>CFBundleVersion</key><string>${VERSION}</string>
    <key>CFBundleShortVersionString</key><string>${VERSION}</string>
    <key>CFBundleExecutable</key><string>launch</string>
    <key>CFBundleIconFile</key><string>${ICON_FILE}</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>LSMinimumSystemVersion</key><string>10.13</string>
    <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST
        echo -e "  ${G}✓${R} macOS app: ${B}Rusty Chrome${R}"
        echo -e "    ${D}→ ~/Applications/Rusty Chrome.app${R}"
        ;;
esac
echo ""

# ════════════════════════════════════════════════════════════════
# STEP 3: Load extension in Chrome (one-time)
# ════════════════════════════════════════════════════════════════
echo -e "  ${B}STEP 3/4${R} — Load extension in Chrome (one-time setup)"
echo ""
echo -e "  ${Y}This step takes about 30 seconds and is only needed once.${R}"
echo ""
echo "    1. Chrome will open to the Extensions page"
echo "    2. Enable ${B}Developer mode${R} (toggle, top-right corner)"
echo "    3. Click ${B}Load unpacked${R}"
echo "    4. Navigate to and select:"
echo ""
echo -e "       ${C}${EXT_DIR}${R}"
echo ""
echo "    5. The CDE toolbar appears on every page!"
echo ""

read -p "  Open Chrome to load the extension now? [Y/n] " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[Nn]$ ]]; then
    echo ""
    echo "  Opening Chrome..."
    "$CHROME" "chrome://extensions" &>/dev/null &
    disown 2>/dev/null || true
    echo ""
    echo "  Waiting for you to load the extension..."
    read -p "  Press ENTER when done... " -r
fi
echo ""

# ════════════════════════════════════════════════════════════════
# STEP 4: Done
# ════════════════════════════════════════════════════════════════
echo -e "  ${B}STEP 4/4${R} — Installation complete!"
echo ""
echo -e "  ${G}╔══════════════════════════════════════════════════════════╗${R}"
echo -e "  ${G}║                                                        ║${R}"
echo -e "  ${G}║${R}  ${RU}${B}Rusty Chrome installed successfully!${R}                ${G}║${R}"
echo -e "  ${G}║                                                        ║${R}"
echo -e "  ${G}║${R}  ${D}Launch from:${R}                                          ${G}║${R}"
if [ "$OS" = "Linux" ]; then
echo -e "  ${G}║${R}    • Application menu → ${B}Rusty Chrome${R}                  ${G}║${R}"
else
echo -e "  ${G}║${R}    • ~/Applications → ${B}Rusty Chrome${R}                    ${G}║${R}"
fi
echo -e "  ${G}║${R}    • Terminal: ${D}./launch.sh${R}                             ${G}║${R}"
echo -e "  ${G}║${R}    • Normal mode: ${D}./launch.sh --normal${R}                ${G}║${R}"
echo -e "  ${G}║                                                        ║${R}"
echo -e "  ${G}║${R}  ${D}Right-click toolbar to customize buttons & bars${R}       ${G}║${R}"
echo -e "  ${G}║${R}  ${D}Theme menu for 132 CDE color palettes${R}                ${G}║${R}"
echo -e "  ${G}║                                                        ║${R}"
echo -e "  ${G}║${R}  ${D}Uninstall: ./install.sh --remove${R}                     ${G}║${R}"
echo -e "  ${G}║                                                        ║${R}"
echo -e "  ${G}║${R}  ${Y}Created by Gabriele Risso${R}                            ${G}║${R}"
echo -e "  ${G}║${R}  ${D}CDE/Motif · Chicago95 · Netscape Navigator${R}           ${G}║${R}"
echo -e "  ${G}║                                                        ║${R}"
echo -e "  ${G}╚══════════════════════════════════════════════════════════╝${R}"
echo ""

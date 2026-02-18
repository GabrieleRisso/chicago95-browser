#!/usr/bin/env bash
# build-release.sh — Build release packages for all platforms
#
# Outputs in dist/:
#   cde-web-navigator-4.0-linux-x86_64.tar.gz   — Universal Linux
#   cde-web-navigator-4.0-linux-x86_64.deb       — Debian/Ubuntu
#   cde-web-navigator-4.0-linux-x86_64.rpm       — Fedora/RHEL/openSUSE
#   cde-web-navigator-4.0-linux-x86_64.pkg.tar.zst — Arch Linux
#   cde-web-navigator-4.0-macos.tar.gz           — macOS (includes .app)
#   cde-web-navigator-4.0-macos.dmg              — macOS DMG (if on macOS)
#   cde-web-navigator-4.0-extension.zip          — Chrome extension only

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME="cde-web-navigator"
VERSION="4.0"
AUTHOR="Gabriele Risso"
DESC="Retro CDE/Motif browser shell for Google Chrome"
URL="https://github.com/gabrielerisso/cde-web-navigator"
LICENSE="GPL-3.0"
DIST="$ROOT/dist"

echo ""
echo "  ╔══════════════════════════════════════════╗"
echo "  ║   CDE Web Navigator — Release Builder    ║"
echo "  ║   v${VERSION} by ${AUTHOR}             ║"
echo "  ╚══════════════════════════════════════════╝"
echo ""

rm -rf "$DIST"
mkdir -p "$DIST"

# ── Staging area with all needed files ──
stage() {
    local DIR="$1"
    mkdir -p "$DIR"
    cp -r "$ROOT/extension" "$DIR/"
    cp "$ROOT/install.sh" "$DIR/"
    cp "$ROOT/launch.sh" "$DIR/"
    cp "$ROOT/README.md" "$DIR/"
    cp "$ROOT/LICENSE" "$DIR/"
    chmod +x "$DIR/install.sh" "$DIR/launch.sh"
}

# ════════════════════════════════════════════════════════════════
# 1. Chrome Extension Zip (all platforms)
# ════════════════════════════════════════════════════════════════
echo "  [1/6] Chrome extension zip..."
EXT_ZIP="$DIST/${NAME}-${VERSION}-extension.zip"
cd "$ROOT/extension"
zip -r "$EXT_ZIP" . -x "*.DS_Store" > /dev/null
echo "         → $(du -sh "$EXT_ZIP" | cut -f1)  $EXT_ZIP"

# ════════════════════════════════════════════════════════════════
# 2. Universal Linux tar.gz
# ════════════════════════════════════════════════════════════════
echo "  [2/6] Linux tar.gz..."
LINUX_DIR="$DIST/staging-linux/${NAME}-${VERSION}"
stage "$LINUX_DIR"

# Add Linux-specific post-install script
cat > "$LINUX_DIR/setup.sh" << 'SETUP'
#!/usr/bin/env bash
cd "$(dirname "$0")" && exec ./install.sh "$@"
SETUP
chmod +x "$LINUX_DIR/setup.sh"

LINUX_TAR="$DIST/${NAME}-${VERSION}-linux-x86_64.tar.gz"
cd "$DIST/staging-linux"
tar czf "$LINUX_TAR" "${NAME}-${VERSION}"
echo "         → $(du -sh "$LINUX_TAR" | cut -f1)  $LINUX_TAR"

# ════════════════════════════════════════════════════════════════
# 3. Debian .deb Package
# ════════════════════════════════════════════════════════════════
echo "  [3/6] Debian/Ubuntu .deb..."
DEB_ROOT="$DIST/staging-deb"
DEB_PKG="${NAME}-${VERSION}-linux-x86_64.deb"
INSTALL_PREFIX="/opt/${NAME}"

mkdir -p "$DEB_ROOT/DEBIAN"
mkdir -p "$DEB_ROOT${INSTALL_PREFIX}"
mkdir -p "$DEB_ROOT/usr/share/applications"
mkdir -p "$DEB_ROOT/usr/share/icons/hicolor/128x128/apps"
mkdir -p "$DEB_ROOT/usr/bin"

# Copy app files
cp -r "$ROOT/extension" "$DEB_ROOT${INSTALL_PREFIX}/"
cp "$ROOT/launch.sh" "$DEB_ROOT${INSTALL_PREFIX}/"
cp "$ROOT/README.md" "$DEB_ROOT${INSTALL_PREFIX}/"
cp "$ROOT/LICENSE" "$DEB_ROOT${INSTALL_PREFIX}/"
chmod +x "$DEB_ROOT${INSTALL_PREFIX}/launch.sh"

# Icon
cp "$ROOT/extension/icons/ext-128.png" "$DEB_ROOT/usr/share/icons/hicolor/128x128/apps/${NAME}.png"

# Launcher symlink
cat > "$DEB_ROOT/usr/bin/${NAME}" << BIN
#!/bin/bash
exec bash "${INSTALL_PREFIX}/launch.sh" "\$@"
BIN
chmod +x "$DEB_ROOT/usr/bin/${NAME}"

# Desktop entry
cat > "$DEB_ROOT/usr/share/applications/${NAME}.desktop" << DESKTOP
[Desktop Entry]
Name=CDE Web Navigator
GenericName=Web Browser
Comment=${DESC} — by ${AUTHOR}
Exec=${NAME} %U
Icon=${NAME}
Terminal=false
Type=Application
Categories=Network;WebBrowser;
Keywords=browser;web;cde;retro;motif;netscape;chicago95;
StartupWMClass=google-chrome
MimeType=text/html;text/xml;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;
DESKTOP

# Control file
INSTALLED_SIZE=$(du -sk "$DEB_ROOT${INSTALL_PREFIX}" | cut -f1)
cat > "$DEB_ROOT/DEBIAN/control" << CONTROL
Package: ${NAME}
Version: ${VERSION}
Section: web
Priority: optional
Architecture: all
Installed-Size: ${INSTALLED_SIZE}
Depends: google-chrome-stable | google-chrome-beta | google-chrome-unstable | chromium-browser | chromium
Maintainer: ${AUTHOR}
Homepage: ${URL}
Description: ${DESC}
 CDE Web Navigator transforms Google Chrome into a retro CDE/Motif-style
 browser with menu bar, toolbar, tab bar, status bar, and 132 color themes.
 All Chrome features, extensions, and settings continue to work.
 .
 Created by ${AUTHOR}.
 Inspired by CDE, OSF/Motif, and Netscape Navigator.
 Icons from Chicago95 by grassmunk.
CONTROL

# Post-install script
cat > "$DEB_ROOT/DEBIAN/postinst" << 'POSTINST'
#!/bin/bash
update-desktop-database /usr/share/applications 2>/dev/null || true
gtk-update-icon-cache /usr/share/icons/hicolor 2>/dev/null || true
echo ""
echo "  CDE Web Navigator installed!"
echo ""
echo "  FIRST-TIME SETUP (30 seconds):"
echo "    1. Open Chrome → chrome://extensions"
echo "    2. Enable Developer mode (top right)"
echo "    3. Click Load unpacked"
echo "    4. Select: /opt/cde-web-navigator/extension"
echo ""
echo "  Then find 'CDE Web Navigator' in your app menu."
echo ""
POSTINST
chmod +x "$DEB_ROOT/DEBIAN/postinst"

# Build .deb
if command -v dpkg-deb &>/dev/null; then
    dpkg-deb --build "$DEB_ROOT" "$DIST/$DEB_PKG" 2>/dev/null
    echo "         → $(du -sh "$DIST/$DEB_PKG" | cut -f1)  $DIST/$DEB_PKG"
else
    # Fallback: create .deb manually with ar
    cd "$DEB_ROOT"
    tar czf "$DIST/_control.tar.gz" -C DEBIAN .
    tar czf "$DIST/_data.tar.gz" --exclude='DEBIAN' -C "$DEB_ROOT" .
    echo "2.0" > "$DIST/_debian-binary"
    cd "$DIST"
    ar r "$DEB_PKG" _debian-binary _control.tar.gz _data.tar.gz 2>/dev/null || {
        echo "         ⚠ dpkg-deb not found, .deb built as tar fallback"
        cp "$LINUX_TAR" "$DIST/$DEB_PKG.tar.gz"
    }
    rm -f _debian-binary _control.tar.gz _data.tar.gz
    echo "         → $(du -sh "$DIST/$DEB_PKG" 2>/dev/null | cut -f1)  $DIST/$DEB_PKG"
fi

# ════════════════════════════════════════════════════════════════
# 4. RPM Package (Fedora/RHEL/openSUSE)
# ════════════════════════════════════════════════════════════════
echo "  [4/6] Fedora/RHEL .rpm..."
RPM_PKG="${NAME}-${VERSION}-linux-x86_64.rpm"
RPM_BUILD="$DIST/staging-rpm"
mkdir -p "$RPM_BUILD/BUILD" "$RPM_BUILD/RPMS" "$RPM_BUILD/SPECS" "$RPM_BUILD/SOURCES"

# Create tarball source
cd "$DIST/staging-linux"
tar czf "$RPM_BUILD/SOURCES/${NAME}-${VERSION}.tar.gz" "${NAME}-${VERSION}"

cat > "$RPM_BUILD/SPECS/${NAME}.spec" << SPEC
Name:           ${NAME}
Version:        ${VERSION}
Release:        1
Summary:        ${DESC}
License:        ${LICENSE}
URL:            ${URL}
Source0:        %{name}-%{version}.tar.gz
BuildArch:      noarch
Requires:       google-chrome-stable

%description
CDE Web Navigator transforms Google Chrome into a retro CDE/Motif-style
browser with menu bar, toolbar, tab bar, status bar, and 132 color themes.
Created by ${AUTHOR}. Icons from Chicago95 by grassmunk.

%prep
%autosetup

%install
mkdir -p %{buildroot}/opt/%{name}
cp -r extension launch.sh README.md LICENSE %{buildroot}/opt/%{name}/
chmod +x %{buildroot}/opt/%{name}/launch.sh
mkdir -p %{buildroot}/usr/bin
cat > %{buildroot}/usr/bin/%{name} << 'EOF'
#!/bin/bash
exec bash /opt/%{name}/launch.sh "\$@"
EOF
chmod +x %{buildroot}/usr/bin/%{name}
mkdir -p %{buildroot}/usr/share/applications
cat > %{buildroot}/usr/share/applications/%{name}.desktop << 'EOF'
[Desktop Entry]
Name=CDE Web Navigator
GenericName=Web Browser
Comment=${DESC}
Exec=${NAME} %U
Icon=${NAME}
Terminal=false
Type=Application
Categories=Network;WebBrowser;
EOF
mkdir -p %{buildroot}/usr/share/icons/hicolor/128x128/apps
cp extension/icons/ext-128.png %{buildroot}/usr/share/icons/hicolor/128x128/apps/%{name}.png

%files
/opt/%{name}
/usr/bin/%{name}
/usr/share/applications/%{name}.desktop
/usr/share/icons/hicolor/128x128/apps/%{name}.png

%post
echo "  Load extension: Chrome → chrome://extensions → Load unpacked → /opt/${NAME}/extension"
SPEC

if command -v rpmbuild &>/dev/null; then
    rpmbuild --define "_topdir $RPM_BUILD" -bb "$RPM_BUILD/SPECS/${NAME}.spec" 2>/dev/null && \
    cp "$RPM_BUILD"/RPMS/noarch/*.rpm "$DIST/$RPM_PKG" 2>/dev/null
    echo "         → $(du -sh "$DIST/$RPM_PKG" 2>/dev/null | cut -f1)  $DIST/$RPM_PKG"
else
    echo "         → (rpmbuild not found — .spec file saved for CI build)"
    cp "$RPM_BUILD/SPECS/${NAME}.spec" "$DIST/${NAME}.spec"
fi

# ════════════════════════════════════════════════════════════════
# 5. Arch Linux package
# ════════════════════════════════════════════════════════════════
echo "  [5/6] Arch Linux .pkg.tar.zst..."
ARCH_DIR="$DIST/staging-arch"
ARCH_PKG="${NAME}-${VERSION}-linux-x86_64.pkg.tar.zst"
mkdir -p "$ARCH_DIR"

cat > "$ARCH_DIR/PKGBUILD" << PKGBUILD
# Maintainer: ${AUTHOR}
pkgname=${NAME}
pkgver=${VERSION}
pkgrel=1
pkgdesc="${DESC}"
arch=('any')
url="${URL}"
license=('GPL3')
depends=('google-chrome')
source=("\${pkgname}-\${pkgver}.tar.gz")
sha256sums=('SKIP')

package() {
    cd "\${srcdir}/\${pkgname}-\${pkgver}"
    install -dm755 "\${pkgdir}/opt/\${pkgname}"
    cp -r extension launch.sh README.md LICENSE "\${pkgdir}/opt/\${pkgname}/"
    chmod +x "\${pkgdir}/opt/\${pkgname}/launch.sh"

    install -dm755 "\${pkgdir}/usr/bin"
    cat > "\${pkgdir}/usr/bin/\${pkgname}" << 'EOF'
#!/bin/bash
exec bash /opt/cde-web-navigator/launch.sh "\$@"
EOF
    chmod +x "\${pkgdir}/usr/bin/\${pkgname}"

    install -Dm644 extension/icons/ext-128.png "\${pkgdir}/usr/share/icons/hicolor/128x128/apps/\${pkgname}.png"
    install -dm755 "\${pkgdir}/usr/share/applications"
    cat > "\${pkgdir}/usr/share/applications/\${pkgname}.desktop" << 'EOF'
[Desktop Entry]
Name=CDE Web Navigator
GenericName=Web Browser
Comment=${DESC}
Exec=cde-web-navigator %U
Icon=cde-web-navigator
Terminal=false
Type=Application
Categories=Network;WebBrowser;
EOF
}
PKGBUILD

if command -v makepkg &>/dev/null; then
    # Copy source tarball
    cp "$RPM_BUILD/SOURCES/${NAME}-${VERSION}.tar.gz" "$ARCH_DIR/"
    cd "$ARCH_DIR"
    makepkg -f --noconfirm 2>/dev/null && \
    cp "${NAME}-${VERSION}-1-any.pkg.tar.zst" "$DIST/$ARCH_PKG" 2>/dev/null
    echo "         → $(du -sh "$DIST/$ARCH_PKG" 2>/dev/null | cut -f1)  $DIST/$ARCH_PKG"
else
    echo "         → (makepkg not found — PKGBUILD saved for AUR)"
    cp "$ARCH_DIR/PKGBUILD" "$DIST/PKGBUILD"
fi

# ════════════════════════════════════════════════════════════════
# 6. macOS package
# ════════════════════════════════════════════════════════════════
echo "  [6/6] macOS package..."
MAC_DIR="$DIST/staging-macos/${NAME}-${VERSION}"
stage "$MAC_DIR"

# Create a pre-built .app structure inside the tarball
APP_DIR="$MAC_DIR/CDE Web Navigator.app"
mkdir -p "$APP_DIR/Contents/MacOS"
mkdir -p "$APP_DIR/Contents/Resources"

cat > "$APP_DIR/Contents/MacOS/launch" << 'LAUNCH'
#!/bin/bash
DIR="$(cd "$(dirname "$0")/../../.." && pwd)"
exec bash "$DIR/launch.sh" "$@"
LAUNCH
chmod +x "$APP_DIR/Contents/MacOS/launch"

cp "$ROOT/extension/icons/ext-128.png" "$APP_DIR/Contents/Resources/icon.png"

cat > "$APP_DIR/Contents/Info.plist" << PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key><string>CDE Web Navigator</string>
    <key>CFBundleDisplayName</key><string>CDE Web Navigator</string>
    <key>CFBundleIdentifier</key><string>com.gabrielerisso.cde-web-navigator</string>
    <key>CFBundleVersion</key><string>${VERSION}</string>
    <key>CFBundleShortVersionString</key><string>${VERSION}</string>
    <key>CFBundleExecutable</key><string>launch</string>
    <key>CFBundleIconFile</key><string>icon.png</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>LSMinimumSystemVersion</key><string>10.13</string>
    <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST

MAC_TAR="$DIST/${NAME}-${VERSION}-macos.tar.gz"
cd "$DIST/staging-macos"
tar czf "$MAC_TAR" "${NAME}-${VERSION}"
echo "         → $(du -sh "$MAC_TAR" | cut -f1)  $MAC_TAR"

# DMG can only be built on macOS
if [ "$(uname -s)" = "Darwin" ] && command -v hdiutil &>/dev/null; then
    DMG="$DIST/${NAME}-${VERSION}-macos.dmg"
    DMG_STAGE="$DIST/staging-dmg"
    mkdir -p "$DMG_STAGE"
    cp -r "$MAC_DIR" "$DMG_STAGE/${NAME}-${VERSION}"
    ln -s /Applications "$DMG_STAGE/Applications"
    hdiutil create -volname "CDE Web Navigator" -srcfolder "$DMG_STAGE" -ov -format UDZO "$DMG" 2>/dev/null
    echo "         → $(du -sh "$DMG" | cut -f1)  $DMG"
fi

# ════════════════════════════════════════════════════════════════
# Summary
# ════════════════════════════════════════════════════════════════
echo ""
rm -rf "$DIST/staging-"*

echo "  ╔══════════════════════════════════════════════════════╗"
echo "  ║              Release Build Complete!                 ║"
echo "  ╠══════════════════════════════════════════════════════╣"
echo "  ║                                                      ║"
echo "  ║  Packages in dist/:                                  ║"
for f in "$DIST"/${NAME}-${VERSION}*; do
    [ -f "$f" ] || continue
    SIZE=$(du -sh "$f" | cut -f1)
    FNAME=$(basename "$f")
    printf "  ║    %-42s %5s ║\n" "$FNAME" "$SIZE"
done
for f in "$DIST"/*.spec "$DIST"/PKGBUILD; do
    [ -f "$f" ] || continue
    FNAME=$(basename "$f")
    printf "  ║    %-42s %5s ║\n" "$FNAME" "(spec)"
done
echo "  ║                                                      ║"
echo "  ║  Created by ${AUTHOR}                      ║"
echo "  ║  CDE/Motif · Chicago95 · Netscape Navigator         ║"
echo "  ╚══════════════════════════════════════════════════════╝"
echo ""

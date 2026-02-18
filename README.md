# CDE Web Navigator

**by Gabriele Risso**

A Chrome extension that transforms Google Chrome into a retro CDE/Motif-style web browser. Complete with menu bar, navigation toolbar, tab bar, address bar, status bar, and 132 color themes — all with authentic 3D CDE bevels and Motif widgets.

Works on top of your existing Chrome. All your extensions, bookmarks, passwords, and settings keep working.

**Only prerequisite: Google Chrome.**

## Install

### From Release Packages (recommended)

Download from [Releases](https://github.com/gabrielerisso/cde-web-navigator/releases):

| Platform | Package | Install |
|----------|---------|---------|
| **macOS** | `.dmg` | Open DMG → drag to Applications |
| **Debian / Ubuntu** | `.deb` | `sudo dpkg -i cde-web-navigator-*.deb` |
| **Fedora / RHEL / openSUSE** | `.rpm` | `sudo rpm -i cde-web-navigator-*.rpm` |
| **Arch Linux** | `.pkg.tar.zst` | `sudo pacman -U cde-web-navigator-*.pkg.tar.zst` |
| **Any Linux** | `.tar.gz` | Extract → run `./install.sh` |
| **Chrome extension only** | `.zip` | chrome://extensions → Load unpacked |

After installing, load the extension once (all platforms):
1. Open `chrome://extensions`
2. Enable **Developer mode** (toggle, top-right)
3. Click **Load unpacked** → select the `extension/` folder
4. The CDE toolbar appears on every page

### From Source

```bash
git clone https://github.com/gabrielerisso/cde-web-navigator.git
cd cde-web-navigator
./install.sh
```

The interactive installer:
1. Shows credits and license
2. Checks that Chrome is installed
3. Creates a desktop icon ("CDE Web Navigator")
4. Opens Chrome for a one-time 30-second extension setup

Works on **Linux** and **macOS**.

## What You Get

- **Menu Bar** — File, Edit, View, Go, Bookmarks, Extensions, Tools, Settings, Theme
- **Navigation Toolbar** — Back, Forward, Reload, Stop, Home, plus integrated address bar
- **Tab Bar** — CDE Motif-style folder tabs, synced with Chrome
- **Status Bar** — Link preview on hover, loading progress
- **132 CDE Color Themes** — Switch live from the Theme menu
- **Fully Customizable** — Right-click toolbar to add/remove any element
- **Every Chrome Feature** — All settings, extensions (Proton Pass, uBlock, etc.), passwords, sync

## Manual Install (any OS)

If you prefer not to use the installer or release packages:

1. Download / clone this repo
2. Open Chrome → `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** → select the `extension/` folder
5. Done

## Usage

### Desktop Icon

After install, find **CDE Web Navigator** in your application menu (Linux) or Applications folder (macOS). It launches Chrome with CDE window decorations.

### Command Line

```bash
./launch.sh                       # Normal (Chrome tabs + CDE overlay)
./launch.sh --app                 # App mode (hides all Chrome UI)
./launch.sh https://example.com   # Open specific URL
```

### Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+T` | New Tab |
| `Ctrl+W` | Close Tab |
| `Ctrl+L` | Focus Address Bar |
| `Ctrl+F` | Find in Page |
| `Ctrl+H` | History |
| `Ctrl+J` | Downloads |
| `Ctrl+D` | Bookmark Page |
| `Ctrl+P` | Print |
| `F5` | Reload |

### Themes

Click the **Theme** menu. 132 CDE color palettes organized by category. Your choice saves automatically.

### Customize Toolbar

Right-click the toolbar → toggle any bar or button on/off.

## Uninstall

```bash
./install.sh --remove
```

Then remove the extension from `chrome://extensions` if desired.

## Project Structure

```
cde-web-navigator/
├── extension/           # Chrome extension (self-contained, all icons + themes bundled)
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   ├── newtab.html/js
│   ├── theme-colors.js  # 132 CDE palettes (no system themes needed)
│   └── icons/           # Bundled toolbar icons (no icon theme needed)
├── install.sh           # One-command setup (Linux + macOS)
├── launch.sh            # Cross-platform launcher
├── tools/               # Developer scripts (optional)
├── README.md
└── LICENSE
```

## Requirements

- **Google Chrome** 88+ (any OS)
- That's it. Everything else is bundled.

## Building Release Packages

To build all platform packages locally:

```bash
./tools/build-release.sh
```

This creates in `dist/`:
- `.deb` — Debian/Ubuntu
- `.rpm` — Fedora/RHEL (needs rpmbuild)
- `.pkg.tar.zst` — Arch Linux (needs makepkg)
- `.tar.gz` — Universal Linux
- `.tar.gz` / `.dmg` — macOS (DMG only on macOS)
- `.zip` — Chrome extension only

Pushing a git tag (`v4.0`) triggers CI to build and publish all packages to GitHub Releases.

## Credits

**Created by [Gabriele Risso](https://github.com/gabrielerisso)**

- **[CDE — Common Desktop Environment](https://en.wikipedia.org/wiki/Common_Desktop_Environment)** — Design language and color themes
- **[OSF/Motif](https://en.wikipedia.org/wiki/Motif_(software))** — Widget style (3D bevels, buttons, tabs)
- **[Chicago95](https://github.com/grassmunk/Chicago95) by grassmunk** — Icon theme
- **[Netscape Navigator](https://en.wikipedia.org/wiki/Netscape_Navigator)** — UI layout inspiration

## License

GPL-3.0 — See [LICENSE](LICENSE)

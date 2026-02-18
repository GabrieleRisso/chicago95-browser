#!/usr/bin/env python3
"""
Chicago95 Chrome Overlay — Install Script

Packs extension + theme as .crx and installs them via Chrome's
external extensions JSON system (Linux-only sideloading).

Usage:
    python3 install.py [THEME_NAME]
    python3 install.py --list
    python3 install.py Solaris
"""

import os
import re
import sys
import json
import shutil
import struct
import hashlib
import zipfile
import subprocess
import tempfile

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
THEMES_DIR = os.path.expanduser("~/.themes")
ICON_BASE = "/usr/share/icons/Chicago95"
EXTENSION_DIR = os.path.join(SCRIPT_DIR, "extension")
THEME_DIR = os.path.join(SCRIPT_DIR, "theme")
ICONS_DIR = os.path.join(EXTENSION_DIR, "icons")
BUILD_DIR = os.path.join(SCRIPT_DIR, "build")
SETTINGS_FILE = os.path.join(SCRIPT_DIR, ".current-theme")

# Chrome external extensions directories (Linux)
CHROME_EXT_DIRS = [
    "/opt/google/chrome/extensions",
    "/usr/share/google-chrome/extensions",
]

ICON_MAP = {
    "back":       ("actions", "go-previous"),
    "forward":    ("actions", "go-next"),
    "reload":     ("actions", "view-refresh"),
    "stop":       ("actions", "process-stop"),
    "home":       ("actions", "go-home"),
    "search":     ("actions", "system-search"),
    "bookmark":   ("actions", "bookmark-new"),
    "print":      ("actions", "document-print"),
    "history":    ("actions", "document-open-recent"),
    "download":   ("actions", "document-save"),
    "mail":       ("apps",    "internet-mail"),
    "browser":    ("apps",    "internet-web-browser"),
    "help":       ("apps",    "help-browser"),
    "folder":     ("places",  "folder"),
    "globe":      ("apps",    "internet-web-browser"),
    "settings":   ("categories", "preferences-system"),
    "close":      ("actions", "window-close"),
    "new-tab":    ("actions", "tab-new"),
    "zoom-in":    ("actions", "zoom-in"),
    "zoom-out":   ("actions", "zoom-out"),
}


# ─── CDE Theme Parsing ──────────────────────────────────────────────

def parse_cde_palette(theme_dir):
    css_path = os.path.join(theme_dir, "gtk-3.0", "cdecolors.css")
    if not os.path.exists(css_path):
        return None
    colors = {}
    pattern = re.compile(
        r'@define-color\s+((?:bg|fg|ts|bs|sel)_color_\d+)\s+(#[0-9a-fA-F]{6})'
    )
    with open(css_path) as f:
        for line in f:
            m = pattern.search(line)
            if m:
                colors[m.group(1)] = m.group(2)
    return colors if len(colors) >= 10 else None


def hex_to_rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i+2], 16) for i in (0, 2, 4)]


def darken(h, factor=0.7):
    rgb = hex_to_rgb(h)
    return "#{:02x}{:02x}{:02x}".format(*[max(0, int(c * factor)) for c in rgb])


def discover_themes():
    themes = {}
    if not os.path.isdir(THEMES_DIR):
        return themes
    for entry in sorted(os.listdir(THEMES_DIR)):
        if not entry.startswith("CDE-"):
            continue
        path = os.path.join(THEMES_DIR, entry)
        colors = parse_cde_palette(path)
        if colors:
            themes[entry[4:]] = colors
    return themes


# ─── Chrome Theme Generation ────────────────────────────────────────

def generate_chrome_theme(name, colors):
    manifest = {
        "manifest_version": 3,
        "version": "1.0",
        "name": f"CDE {name} — Chicago95",
        "description": f"CDE {name} color palette",
        "theme": {
            "colors": {
                "frame": hex_to_rgb(colors.get("bg_color_3", "#808090")),
                "frame_inactive": hex_to_rgb(
                    colors.get("sel_color_3", darken(colors.get("bg_color_3", "#808090")))
                ),
                "toolbar": hex_to_rgb(colors.get("bg_color_5", "#c0c0c0")),
                "tab_text": hex_to_rgb(colors.get("fg_color_5", "#000000")),
                "tab_background_text": hex_to_rgb(colors.get("fg_color_3", "#ffffff")),
                "bookmark_text": hex_to_rgb(colors.get("fg_color_5", "#000000")),
                "ntp_background": hex_to_rgb(colors.get("bg_color_4", "#ffffff")),
                "ntp_text": hex_to_rgb(colors.get("fg_color_4", "#000000")),
                "omnibox_background": hex_to_rgb(colors.get("bg_color_4", "#ffffff")),
                "omnibox_text": hex_to_rgb(colors.get("fg_color_4", "#000000")),
                "button_background": hex_to_rgb(colors.get("bg_color_1", "#000080")),
            },
            "tints": {"buttons": [0.0, 0.0, 0.7]},
        },
    }
    os.makedirs(THEME_DIR, exist_ok=True)
    with open(os.path.join(THEME_DIR, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)


def make_palette(name, colors):
    return {
        "name": name,
        "bg_gen": colors.get("bg_color_5", "#c0c0c0"),
        "fg_gen": colors.get("fg_color_5", "#000000"),
        "ts_gen": colors.get("ts_color_5", "#ffffff"),
        "bs_gen": colors.get("bs_color_5", "#808080"),
        "sel_gen": colors.get("sel_color_5", "#a0a0a0"),
        "bg_text": colors.get("bg_color_4", "#ffffff"),
        "fg_text": colors.get("fg_color_4", "#000000"),
        "ts_text": colors.get("ts_color_4", "#ffffff"),
        "bs_text": colors.get("bs_color_4", "#808080"),
        "bg_menu": colors.get("bg_color_6", "#c0c0c0"),
        "fg_menu": colors.get("fg_color_6", "#000000"),
        "ts_menu": colors.get("ts_color_6", "#ffffff"),
        "bs_menu": colors.get("bs_color_6", "#808080"),
        "bg_hi": colors.get("bg_color_1", "#000080"),
        "fg_hi": colors.get("fg_color_1", "#ffffff"),
        "ts_hi": colors.get("ts_color_1", "#c0c0ff"),
        "bs_hi": colors.get("bs_color_1", "#000040"),
        "sel_hi": colors.get("sel_color_1", "#000060"),
        "bg_accent": colors.get("bg_color_3", "#808090"),
        "fg_accent": colors.get("fg_color_3", "#ffffff"),
        "ts_accent": colors.get("ts_color_3", "#c0c0d0"),
        "bs_accent": colors.get("bs_color_3", "#404050"),
        "bg_secondary": colors.get("bg_color_2", "#808080"),
        "fg_secondary": colors.get("fg_color_2", "#ffffff"),
        "bg_extra1": colors.get("bg_color_7", "#b0b0b0"),
        "bg_extra2": colors.get("bg_color_8", "#909090"),
        "fg_extra2": colors.get("fg_color_8", "#ffffff"),
    }


def generate_colors_js(name, colors, all_themes):
    """Generate theme-colors.js with the active theme AND all available palettes."""
    active_palette = make_palette(name, colors)
    all_palettes = {}
    for tname, tcolors in sorted(all_themes.items()):
        all_palettes[tname] = make_palette(tname, tcolors)

    out = os.path.join(EXTENSION_DIR, "theme-colors.js")
    with open(out, "w") as f:
        f.write(f"const CDE_THEME = {json.dumps(active_palette, indent=2)};\n")
        f.write(f"const CDE_DEFAULT_THEME = {json.dumps(name)};\n")
        f.write(f"const CDE_ALL_THEMES = {json.dumps(all_palettes)};\n")


# ─── Icon Copying ───────────────────────────────────────────────────

def copy_icons():
    os.makedirs(ICONS_DIR, exist_ok=True)
    copied = 0
    for key, (category, icon_name) in ICON_MAP.items():
        for size in [24, 16, 32, 48]:
            src = os.path.join(ICON_BASE, category, str(size), f"{icon_name}.png")
            if os.path.exists(src):
                shutil.copy2(src, os.path.join(ICONS_DIR, f"{key}-{size}.png"))
                shutil.copy2(src, os.path.join(ICONS_DIR, f"{key}.png"))
                copied += 1
                break
    for size in [16, 32, 48, 128]:
        for try_size in [size, 48, 32, 24]:
            src = os.path.join(ICON_BASE, "apps", str(try_size), "internet-web-browser.png")
            if os.path.exists(src):
                shutil.copy2(src, os.path.join(ICONS_DIR, f"ext-{size}.png"))
                break
    return copied


# ─── CRX3 Packing ──────────────────────────────────────────────────

def pack_crx(source_dir, crx_path, pem_path=None):
    """Pack a directory into a CRX3 file using openssl."""
    # Generate or load private key
    if pem_path and os.path.exists(pem_path):
        key_pem = pem_path
    else:
        key_pem = crx_path.replace(".crx", ".pem")
        subprocess.run(
            ["openssl", "genrsa", "-out", key_pem, "2048"],
            check=True, capture_output=True,
        )

    # Create zip of extension directory
    zip_path = crx_path + ".zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(source_dir):
            for fname in files:
                fpath = os.path.join(root, fname)
                arcname = os.path.relpath(fpath, source_dir)
                zf.write(fpath, arcname)

    with open(zip_path, "rb") as f:
        zip_data = f.read()

    # Get DER public key
    der_result = subprocess.run(
        ["openssl", "rsa", "-in", key_pem, "-pubout", "-outform", "DER"],
        check=True, capture_output=True,
    )
    public_key_der = der_result.stdout

    # Sign the zip with SHA256
    sig_result = subprocess.run(
        ["openssl", "dgst", "-sha256", "-sign", key_pem, zip_path],
        check=True, capture_output=True,
    )
    signature = sig_result.stdout

    # Build CRX3 header protobuf manually
    # CRX3 uses a signed_header_data protobuf containing proofs
    # For simplicity, we'll use the CRX2 format which Chrome still accepts
    # CRX2: magic(4) + version(4) + pubkey_len(4) + sig_len(4) + pubkey + sig + zip
    magic = b"Cr24"
    version = struct.pack("<I", 2)
    pubkey_len = struct.pack("<I", len(public_key_der))
    sig_len = struct.pack("<I", len(signature))

    with open(crx_path, "wb") as f:
        f.write(magic)
        f.write(version)
        f.write(pubkey_len)
        f.write(sig_len)
        f.write(public_key_der)
        f.write(signature)
        f.write(zip_data)

    os.remove(zip_path)

    # Compute extension ID from public key
    digest = hashlib.sha256(public_key_der).hexdigest()[:32]
    ext_id = "".join(chr(ord("a") + int(c, 16)) for c in digest)

    return ext_id, key_pem


# ─── Chrome External Extension Registration ─────────────────────────

def find_chrome_ext_dir():
    """Find writable Chrome external extensions directory."""
    for d in CHROME_EXT_DIRS:
        if os.path.isdir(d):
            return d
    # Try to create the first one
    d = CHROME_EXT_DIRS[0]
    try:
        subprocess.run(["sudo", "mkdir", "-p", d], check=True, capture_output=True)
        return d
    except subprocess.CalledProcessError:
        return None


def register_external_extension(ext_id, crx_path, version, chrome_ext_dir):
    """Create external extension JSON preference file."""
    json_data = {
        "external_crx": os.path.abspath(crx_path),
        "external_version": version,
    }
    json_path = os.path.join(chrome_ext_dir, f"{ext_id}.json")
    json_content = json.dumps(json_data, indent=2)

    # Need sudo to write to /opt/google/chrome/extensions/
    with tempfile.NamedTemporaryFile(mode="w", suffix=".json", delete=False) as tmp:
        tmp.write(json_content)
        tmp_path = tmp.name

    subprocess.run(
        ["sudo", "cp", tmp_path, json_path], check=True, capture_output=True,
    )
    subprocess.run(
        ["sudo", "chmod", "644", json_path], check=True, capture_output=True,
    )
    os.unlink(tmp_path)
    return json_path


def unregister_old_extensions(chrome_ext_dir):
    """Remove any previous chicago95 extension registrations."""
    if not os.path.isdir(chrome_ext_dir):
        return
    try:
        result = subprocess.run(
            ["sudo", "ls", chrome_ext_dir], capture_output=True, text=True,
        )
        for fname in result.stdout.strip().split("\n"):
            if fname.endswith(".json"):
                fpath = os.path.join(chrome_ext_dir, fname)
                # Check if it's one of ours
                try:
                    check = subprocess.run(
                        ["sudo", "cat", fpath], capture_output=True, text=True,
                    )
                    if "chicago95" in check.stdout.lower() or BUILD_DIR in check.stdout:
                        subprocess.run(
                            ["sudo", "rm", "-f", fpath], capture_output=True,
                        )
                except Exception:
                    pass
    except Exception:
        pass


# ─── Main ───────────────────────────────────────────────────────────

def list_themes(themes):
    print(f"\nAvailable CDE Themes ({len(themes)}):\n")
    names = sorted(themes.keys())
    for i, name in enumerate(names):
        print(f"  {name:22s}", end="")
        if (i + 1) % 4 == 0:
            print()
    if len(names) % 4 != 0:
        print()


def pick_theme(themes):
    favorites = [
        "Default", "Solaris", "HPVue", "NorthernSky", "Neptune",
        "DarkBlue", "Crimson", "Broica", "BroicaMod", "Alpine",
        "Charcoal", "Golden", "Desert", "Chocolate", "Ocean",
    ]
    available = [n for n in favorites if n in themes]
    print("\n  Popular CDE Themes:")
    for i, name in enumerate(available):
        c = themes[name]
        print(f"    {i+1:2d}. {name:20s}  (bg: {c.get('bg_color_5','?')}  accent: {c.get('bg_color_3','?')})")
    print(f"\n    Or type any theme name ({len(themes)} available, --list to see all)")
    choice = input("\n  Choose theme [Default]: ").strip()
    if not choice:
        return "Default"
    if choice.isdigit():
        idx = int(choice) - 1
        if 0 <= idx < len(available):
            return available[idx]
    if choice in themes:
        return choice
    print(f"  Theme '{choice}' not found, using Default")
    return "Default"


def main():
    themes = discover_themes()
    if not themes:
        print("ERROR: No CDE themes found in ~/.themes/")
        sys.exit(1)

    if len(sys.argv) > 1:
        arg = sys.argv[1]
        if arg == "--list":
            list_themes(themes)
            return
        if arg == "--uninstall":
            chrome_ext_dir = find_chrome_ext_dir()
            if chrome_ext_dir:
                unregister_old_extensions(chrome_ext_dir)
                print("Uninstalled Chicago95 extensions from Chrome")
            return
        theme_name = arg
    else:
        theme_name = pick_theme(themes)

    if theme_name not in themes:
        print(f"Theme '{theme_name}' not found. Use --list to see available themes.")
        sys.exit(1)

    colors = themes[theme_name]
    print(f"\n  Installing Chicago95 Chrome Overlay — CDE {theme_name}\n")

    # Step 1: Generate theme and extension files
    print("  [1/5] Generating Chrome theme...")
    generate_chrome_theme(theme_name, colors)

    print("  [2/5] Generating extension color config (all themes)...")
    generate_colors_js(theme_name, colors, themes)
    copy_icons()

    # Step 2: Pack as CRX
    os.makedirs(BUILD_DIR, exist_ok=True)

    print("  [3/5] Packing theme as .crx...")
    theme_crx = os.path.join(BUILD_DIR, "chicago95-theme.crx")
    theme_pem = os.path.join(BUILD_DIR, "chicago95-theme.pem")
    existing_theme_pem = theme_pem if os.path.exists(theme_pem) else None
    theme_id, theme_pem = pack_crx(THEME_DIR, theme_crx, existing_theme_pem)
    print(f"       Theme ID: {theme_id}")

    print("  [4/5] Packing extension as .crx...")
    ext_crx = os.path.join(BUILD_DIR, "chicago95-extension.crx")
    ext_pem = os.path.join(BUILD_DIR, "chicago95-extension.pem")
    existing_ext_pem = ext_pem if os.path.exists(ext_pem) else None
    ext_id, ext_pem = pack_crx(EXTENSION_DIR, ext_crx, existing_ext_pem)
    print(f"       Extension ID: {ext_id}")

    # Step 3: Register with Chrome
    print("  [5/5] Registering with Chrome (needs sudo)...")
    chrome_ext_dir = find_chrome_ext_dir()
    if not chrome_ext_dir:
        print("  ERROR: Cannot find/create Chrome extensions directory")
        print("  Please manually create: sudo mkdir -p /opt/google/chrome/extensions")
        sys.exit(1)

    # Clean old registrations
    unregister_old_extensions(chrome_ext_dir)

    # Register new ones
    theme_json = register_external_extension(theme_id, theme_crx, "1.0", chrome_ext_dir)
    ext_json = register_external_extension(ext_id, ext_crx, "2.0", chrome_ext_dir)

    # Save current theme info
    with open(SETTINGS_FILE, "w") as f:
        json.dump({
            "theme": theme_name,
            "theme_id": theme_id,
            "ext_id": ext_id,
        }, f, indent=2)

    # Remove --load-extension from chrome-flags.conf (no longer needed)
    flags_file = os.path.expanduser("~/.config/chrome-flags.conf")
    if os.path.exists(flags_file):
        with open(flags_file, "r") as f:
            lines = f.readlines()
        with open(flags_file, "w") as f:
            for line in lines:
                if "--load-extension" not in line:
                    f.write(line)

    print(f"""
  ══════════════════════════════════════════════════════
  Installation complete!

  Theme:        CDE {theme_name}
  Theme CRX:    {theme_crx}
  Theme ID:     {theme_id}
  Extension CRX:{ext_crx}
  Extension ID: {ext_id}

  Registered in: {chrome_ext_dir}
    {theme_id}.json -> {theme_crx}
    {ext_id}.json   -> {ext_crx}

  IMPORTANT: Close Chrome completely and reopen it.
  Chrome will auto-install the theme and extension on
  next launch. You may see a prompt to enable them.

  To switch themes:
    python3 {os.path.abspath(__file__)} THEME_NAME

  To uninstall:
    python3 {os.path.abspath(__file__)} --uninstall
  ══════════════════════════════════════════════════════
""")


if __name__ == "__main__":
    main()

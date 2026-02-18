#!/usr/bin/env python3
"""Generate theme-colors.js from CDE themes in ~/.themes or from built-in defaults."""

import argparse
import json
import os
import re
import sys

THEMES_DIR = os.path.expanduser("~/.themes")

# Built-in default palettes for systems without CDE themes installed
BUILTIN_THEMES = {
    "Default": {
        "bg_gen":"#aeb2c3","fg_gen":"#000000","ts_gen":"#dddee5","bs_gen":"#5c5d66",
        "sel_gen":"#949bb0","bg_text":"#ffffff","fg_text":"#000000","ts_text":"#ffffff",
        "bs_text":"#7f7f7f","bg_menu":"#aeb2c3","fg_menu":"#000000","ts_menu":"#dddee5",
        "bs_menu":"#5c5d66","bg_hi":"#b24d7a","fg_hi":"#ffffff","ts_hi":"#dcabc1",
        "bs_hi":"#5e2940","sel_hi":"#973f67","bg_accent":"#9e9fb1","fg_accent":"#000000",
        "ts_accent":"#d3d4dc","bs_accent":"#52525c","bg_secondary":"#b6a59d",
        "fg_secondary":"#000000","bg_extra1":"#aeb2c3","bg_extra2":"#aeb2c3",
        "fg_extra2":"#000000","name":"Default"
    },
    "Solaris": {
        "bg_gen":"#adb5c8","fg_gen":"#000000","ts_gen":"#dddfe8","bs_gen":"#5a5e69",
        "sel_gen":"#939aad","bg_text":"#ffffff","fg_text":"#000000","ts_text":"#ffffff",
        "bs_text":"#808080","bg_menu":"#adb5c8","fg_menu":"#000000","ts_menu":"#dddfe8",
        "bs_menu":"#5a5e69","bg_hi":"#cf5078","fg_hi":"#ffffff","ts_hi":"#ebacbf",
        "bs_hi":"#6e2b40","sel_hi":"#b04466","bg_accent":"#8b91a8","fg_accent":"#ffffff",
        "ts_accent":"#cacdd8","bs_accent":"#484c58","bg_secondary":"#9e9ea0",
        "fg_secondary":"#000000","bg_extra1":"#adb5c8","bg_extra2":"#adb5c8",
        "fg_extra2":"#000000","name":"Solaris"
    },
    "DarkBlue": {
        "bg_gen":"#606880","fg_gen":"#ffffff","ts_gen":"#b0b4c0","bs_gen":"#303440",
        "sel_gen":"#505868","bg_text":"#2a2e3a","fg_text":"#e0e0e0","ts_text":"#505868",
        "bs_text":"#151820","bg_menu":"#505868","fg_menu":"#ffffff","ts_menu":"#808898",
        "bs_menu":"#282c36","bg_hi":"#c06030","fg_hi":"#ffffff","ts_hi":"#e0b098",
        "bs_hi":"#603018","sel_hi":"#a05028","bg_accent":"#485060","fg_accent":"#ffffff",
        "ts_accent":"#a0a8b0","bs_accent":"#242830","bg_secondary":"#586070",
        "fg_secondary":"#ffffff","bg_extra1":"#606880","bg_extra2":"#606880",
        "fg_extra2":"#ffffff","name":"DarkBlue"
    },
    "Charcoal": {
        "bg_gen":"#686868","fg_gen":"#ffffff","ts_gen":"#b4b4b4","bs_gen":"#343434",
        "sel_gen":"#585858","bg_text":"#303030","fg_text":"#e0e0e0","ts_text":"#585858",
        "bs_text":"#181818","bg_menu":"#585858","fg_menu":"#ffffff","ts_menu":"#909090",
        "bs_menu":"#2c2c2c","bg_hi":"#c86040","fg_hi":"#ffffff","ts_hi":"#e4b0a0",
        "bs_hi":"#643020","sel_hi":"#a85030","bg_accent":"#505050","fg_accent":"#ffffff",
        "ts_accent":"#a8a8a8","bs_accent":"#282828","bg_secondary":"#606060",
        "fg_secondary":"#ffffff","bg_extra1":"#686868","bg_extra2":"#686868",
        "fg_extra2":"#ffffff","name":"Charcoal"
    },
    "Crimson": {
        "bg_gen":"#c0a0a0","fg_gen":"#000000","ts_gen":"#e0d0d0","bs_gen":"#604848",
        "sel_gen":"#a08888","bg_text":"#ffffff","fg_text":"#000000","ts_text":"#ffffff",
        "bs_text":"#808080","bg_menu":"#b09090","fg_menu":"#000000","ts_menu":"#d8c8c8",
        "bs_menu":"#584444","bg_hi":"#a03030","fg_hi":"#ffffff","ts_hi":"#d09898",
        "bs_hi":"#501818","sel_hi":"#882828","bg_accent":"#987878","fg_accent":"#ffffff",
        "ts_accent":"#d0bcbc","bs_accent":"#4c3c3c","bg_secondary":"#a89090",
        "fg_secondary":"#000000","bg_extra1":"#c0a0a0","bg_extra2":"#c0a0a0",
        "fg_extra2":"#000000","name":"Crimson"
    },
    "Ocean": {
        "bg_gen":"#90a8b8","fg_gen":"#000000","ts_gen":"#c8d4dc","bs_gen":"#48545c",
        "sel_gen":"#7890a0","bg_text":"#ffffff","fg_text":"#000000","ts_text":"#ffffff",
        "bs_text":"#808080","bg_menu":"#90a8b8","fg_menu":"#000000","ts_menu":"#c8d4dc",
        "bs_menu":"#48545c","bg_hi":"#306898","fg_hi":"#ffffff","ts_hi":"#98b4cc",
        "bs_hi":"#18344c","sel_hi":"#285880","bg_accent":"#708898","fg_accent":"#ffffff",
        "ts_accent":"#b8c8d0","bs_accent":"#384450","bg_secondary":"#809cb0",
        "fg_secondary":"#000000","bg_extra1":"#90a8b8","bg_extra2":"#90a8b8",
        "fg_extra2":"#000000","name":"Ocean"
    },
}


def parse_cde_palette(theme_dir):
    css_path = os.path.join(theme_dir, "gtk-3.0", "cdecolors.css")
    if not os.path.exists(css_path):
        return None
    colors = {}
    pattern = re.compile(r'@define-color\s+((?:bg|fg|ts|bs|sel)_color_\d+)\s+(#[0-9a-fA-F]{6})')
    with open(css_path) as f:
        for line in f:
            m = pattern.search(line)
            if m:
                colors[m.group(1)] = m.group(2)
    return colors if len(colors) >= 10 else None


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


def discover_local_themes():
    themes = {}
    if not os.path.isdir(THEMES_DIR):
        return themes
    for entry in sorted(os.listdir(THEMES_DIR)):
        if not entry.startswith("CDE-"):
            continue
        path = os.path.join(THEMES_DIR, entry)
        colors = parse_cde_palette(path)
        if colors:
            themes[entry[4:]] = make_palette(entry[4:], colors)
    return themes


def generate(output_path, all_palettes, default_name="Default"):
    if default_name not in all_palettes:
        default_name = next(iter(all_palettes))
    active = all_palettes[default_name]

    with open(output_path, "w") as f:
        f.write(f"const CDE_THEME = {json.dumps(active, indent=2)};\n")
        f.write(f"const CDE_DEFAULT_THEME = {json.dumps(default_name)};\n")
        f.write(f"const CDE_ALL_THEMES = {json.dumps(all_palettes)};\n")

    print(f"  Generated {output_path} ({len(all_palettes)} themes, default: {default_name})")


def main():
    parser = argparse.ArgumentParser(description="Generate theme-colors.js")
    parser.add_argument("--all", action="store_true", help="Scan ~/.themes for CDE palettes")
    parser.add_argument("--defaults-only", action="store_true", help="Only use built-in defaults")
    parser.add_argument("--default-theme", default="Default", help="Default theme name")
    parser.add_argument("--output", required=True, help="Output path for theme-colors.js")
    args = parser.parse_args()

    palettes = dict(BUILTIN_THEMES)

    if args.all and not args.defaults_only:
        local = discover_local_themes()
        palettes.update(local)
        print(f"  Found {len(local)} local CDE themes + {len(BUILTIN_THEMES)} built-in")
    else:
        print(f"  Using {len(BUILTIN_THEMES)} built-in themes")

    generate(args.output, palettes, args.default_theme)


if __name__ == "__main__":
    main()

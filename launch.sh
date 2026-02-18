#!/usr/bin/env bash
# ══════════════════════════════════════════════════════════════════════
# Rusty Chrome v6 — Launcher
# ──────────────────────────────────────────────────────────────────────
# Launches Chrome in --app mode (frameless single window).
# The Rusty Chrome extension provides the window decorator UI.
#
# Usage:
#   ./launch.sh                       # App mode (default)
#   ./launch.sh --normal              # Normal Chrome + overlay
#   ./launch.sh https://example.com   # Open specific URL in app mode
# ══════════════════════════════════════════════════════════════════════

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"

# ── Find Chrome binary ──
find_chrome() {
    local candidates
    case "$(uname -s)" in
        Darwin)
            candidates=(
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
                "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary"
                "/Applications/Chromium.app/Contents/MacOS/Chromium"
                "$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
            )
            ;;
        Linux)
            candidates=(
                google-chrome-stable google-chrome
                chromium-browser chromium
                /usr/bin/google-chrome-stable /usr/bin/google-chrome
                /usr/bin/chromium-browser /usr/bin/chromium
                /snap/bin/chromium /usr/bin/brave-browser
            )
            ;;
        *)
            echo "ERROR: Unsupported OS: $(uname -s)" >&2
            exit 1
            ;;
    esac
    for c in "${candidates[@]}"; do
        if command -v "$c" &>/dev/null || [ -x "$c" ]; then
            echo "$c"; return 0
        fi
    done
    return 1
}

CHROME=$(find_chrome) || {
    echo "ERROR: Google Chrome not found."
    echo "Please install Chrome: https://www.google.com/chrome/"
    exit 1
}

# ── Chrome profile directory ──
case "$(uname -s)" in
    Darwin) CHROME_DIR="$HOME/Library/Application Support/Google/Chrome" ;;
    Linux)  CHROME_DIR="$HOME/.config/google-chrome" ;;
esac

# ── Read user's homepage from Chrome prefs ──
get_homepage() {
    python3 -c "
import json
try:
    d = json.load(open('$CHROME_DIR/Default/Preferences'))
    hp = d.get('homepage', '')
    if hp and d.get('homepage_is_newtabpage') != True:
        print(hp)
    else:
        urls = d.get('session', {}).get('startup_urls', [])
        print(urls[0] if urls else 'https://www.google.com')
except:
    print('https://www.google.com')
" 2>/dev/null || echo "https://www.google.com"
}

# ── Kill any running Chrome & clean locks ──
if [ -d "$CHROME_DIR" ]; then
    if pgrep -f "chrome" > /dev/null 2>&1; then
        echo "  Stopping existing Chrome…"
        pkill -15 -f "chrome" 2>/dev/null || true
        sleep 1
        pkill -9 -f "chrome" 2>/dev/null || true
        sleep 0.5
    fi

    rm -f "$CHROME_DIR/SingletonLock" \
          "$CHROME_DIR/SingletonSocket" \
          "$CHROME_DIR/SingletonCookie" 2>/dev/null || true
    find "$CHROME_DIR" -name "LOCK" -delete 2>/dev/null || true

    # Patch preferences: clean exit + disable session restore
    PREFS="$CHROME_DIR/Default/Preferences"
    if [ -f "$PREFS" ]; then
        python3 -c "
import json
try:
    d = json.load(open('$PREFS'))
    d.setdefault('profile', {})['exit_type'] = 'Normal'
    d.setdefault('session', {})['restore_on_startup'] = 5
    json.dump(d, open('$PREFS', 'w'))
except: pass
" 2>/dev/null || true
    fi
fi

# ── Parse arguments ──
NORMAL_MODE=false
EXTRA_ARGS=()
for arg in "$@"; do
    if [ "$arg" = "--normal" ]; then NORMAL_MODE=true
    elif [ "$arg" = "--app" ]; then true
    else EXTRA_ARGS+=("$arg"); fi
done

# ── Build Chrome flags ──
FLAGS=(--no-first-run --disable-background-networking)

if [ "$(uname -s)" = "Linux" ]; then
    FLAGS+=(--use-system-title-bar-and-borders)
fi

if ! $NORMAL_MODE; then
    if [ ${#EXTRA_ARGS[@]} -gt 0 ]; then
        URL="${EXTRA_ARGS[0]}"
        if [ ${#EXTRA_ARGS[@]} -gt 1 ]; then
            EXTRA_ARGS=("${EXTRA_ARGS[@]:1}")
        else
            EXTRA_ARGS=()
        fi
    else
        URL=$(get_homepage)
    fi
    FLAGS+=(--app="$URL")
fi

echo "  Launching Rusty Chrome…"
exec "$CHROME" "${FLAGS[@]}" "${EXTRA_ARGS[@]}" 2>/dev/null

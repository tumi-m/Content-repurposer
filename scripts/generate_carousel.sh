#!/usr/bin/env bash
# generate_carousel.sh — Generate Instagram carousel slide images from HTML template
#
# Usage: ./generate_carousel.sh <slides_json> <output_dir> [template_path]
# Example: ./generate_carousel.sh /tmp/repurposer/job123/slides.json /tmp/repurposer/job123/carousel
#
# slides_json format:
#   [
#     {"title": "Slide Title", "body": "Key point or takeaway text", "slide_number": 1},
#     {"title": "Next Point", "body": "Another key takeaway", "slide_number": 2}
#   ]
#
# Outputs:
#   <output_dir>/slide_01.png  (1080x1350 — Instagram portrait)
#   <output_dir>/slide_02.png
#   ...
#
# Environment variables:
#   BRAND_COLOR       — Primary brand color (default: #1a73e8)
#   BRAND_BG_COLOR    — Background color (default: #ffffff)
#   BRAND_TEXT_COLOR   — Text color (default: #202124)
#   BRAND_NAME        — Brand name for footer (default: empty)
#   BRAND_LOGO_PATH   — Path to logo PNG (optional)

set -euo pipefail

SLIDES_JSON="${1:?Usage: generate_carousel.sh <slides_json> <output_dir> [template_path]}"
OUTPUT_DIR="${2:?Usage: generate_carousel.sh <slides_json> <output_dir> [template_path]}"
TEMPLATE_PATH="${3:-$(dirname "$0")/../templates/carousel_slide.html}"

BRAND_COLOR="${BRAND_COLOR:-#1a73e8}"
BRAND_BG_COLOR="${BRAND_BG_COLOR:-#ffffff}"
BRAND_TEXT_COLOR="${BRAND_TEXT_COLOR:-#202124}"
BRAND_NAME="${BRAND_NAME:-}"
BRAND_LOGO_PATH="${BRAND_LOGO_PATH:-}"

mkdir -p "$OUTPUT_DIR"

if [ ! -f "$SLIDES_JSON" ]; then
    echo "ERROR: Slides JSON not found: $SLIDES_JSON" >&2
    exit 1
fi

if [ ! -f "$TEMPLATE_PATH" ]; then
    echo "ERROR: Template not found: $TEMPLATE_PATH" >&2
    exit 1
fi

if ! command -v wkhtmltoimage &>/dev/null; then
    echo "ERROR: wkhtmltoimage not found. Install via: brew install wkhtmltopdf" >&2
    exit 1
fi

SLIDE_COUNT=$(python3 -c "
import json
with open('$SLIDES_JSON') as f:
    print(len(json.load(f)))
")

if [ "$SLIDE_COUNT" -eq 0 ]; then
    echo "WARN: No slides found in JSON" >&2
    exit 0
fi

echo "Generating $SLIDE_COUNT carousel slides..."

TEMPLATE_CONTENT=$(cat "$TEMPLATE_PATH")

LOGO_BASE64=""
if [ -n "$BRAND_LOGO_PATH" ] && [ -f "$BRAND_LOGO_PATH" ]; then
    LOGO_BASE64=$(base64 < "$BRAND_LOGO_PATH" | tr -d '\n')
fi

SUCCESS_COUNT=0

for i in $(seq 0 $((SLIDE_COUNT - 1))); do
    SLIDE_NUM=$(printf '%02d' $((i + 1)))
    OUTPUT_FILE="${OUTPUT_DIR}/slide_${SLIDE_NUM}.png"
    TEMP_HTML="${OUTPUT_DIR}/_temp_slide_${SLIDE_NUM}.html"

    # Extract slide data
    SLIDE_DATA=$(python3 -c "
import json, html
with open('$SLIDES_JSON') as f:
    slides = json.load(f)
s = slides[$i]
print(html.escape(s.get('title', '')))
print(html.escape(s.get('body', '')))
print(s.get('slide_number', $((i + 1))))
")

    TITLE=$(echo "$SLIDE_DATA" | sed -n '1p')
    BODY=$(echo "$SLIDE_DATA" | sed -n '2p')
    SLIDE_NUMBER=$(echo "$SLIDE_DATA" | sed -n '3p')

    LOGO_HTML=""
    if [ -n "$LOGO_BASE64" ]; then
        LOGO_HTML="<img src=\"data:image/png;base64,${LOGO_BASE64}\" class=\"logo\" />"
    fi

    # Build progress dots for carousel navigation indicator
    DOTS_HTML=""
    for j in $(seq 1 "$SLIDE_COUNT"); do
        if [ "$j" -eq "$((i + 1))" ]; then
            DOTS_HTML="${DOTS_HTML}<span class=\"dot active\"></span>"
        else
            DOTS_HTML="${DOTS_HTML}<span class=\"dot\"></span>"
        fi
    done

    echo "$TEMPLATE_CONTENT" | \
        sed "s|{{TITLE}}|$TITLE|g" | \
        sed "s|{{BODY}}|$BODY|g" | \
        sed "s|{{SLIDE_NUMBER}}|$SLIDE_NUMBER|g" | \
        sed "s|{{TOTAL_SLIDES}}|$SLIDE_COUNT|g" | \
        sed "s|{{BRAND_COLOR}}|$BRAND_COLOR|g" | \
        sed "s|{{BRAND_BG_COLOR}}|$BRAND_BG_COLOR|g" | \
        sed "s|{{BRAND_TEXT_COLOR}}|$BRAND_TEXT_COLOR|g" | \
        sed "s|{{BRAND_NAME}}|$BRAND_NAME|g" | \
        sed "s|{{LOGO_HTML}}|$LOGO_HTML|g" | \
        sed "s|{{DOTS_HTML}}|$DOTS_HTML|g" \
        > "$TEMP_HTML"

    # Instagram portrait ratio: 1080x1350
    if wkhtmltoimage \
        --width 1080 \
        --height 1350 \
        --quality 95 \
        --enable-local-file-access \
        "$TEMP_HTML" \
        "$OUTPUT_FILE" 2>/dev/null; then
        echo "  OK: $OUTPUT_FILE"
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
    else
        echo "  FAIL: Could not generate slide $SLIDE_NUM" >&2
    fi

    rm -f "$TEMP_HTML"
done

echo ""
echo "Carousel complete: $SUCCESS_COUNT of $SLIDE_COUNT slides generated"

if [ "$SUCCESS_COUNT" -eq 0 ]; then
    echo "ERROR: No carousel slides were generated" >&2
    exit 1
fi

exit 0

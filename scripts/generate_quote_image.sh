#!/usr/bin/env bash
# generate_quote_image.sh — Generate branded quote graphics from HTML template
#
# Usage: ./generate_quote_image.sh <quotes_json> <output_dir> [template_path]
# Example: ./generate_quote_image.sh /tmp/repurposer/job123/quotes.json /tmp/repurposer/job123/quotes
#
# quotes_json format:
#   [{"quote": "The best time to start is now.", "attribution": "Jane Doe"}]
#
# Outputs:
#   <output_dir>/quote_001.png  (1080x1080)
#   <output_dir>/quote_002.png
#   ...
#
# Environment variables:
#   BRAND_COLOR       — Primary brand color (default: #1a73e8)
#   BRAND_BG_COLOR    — Background color (default: #f8f9fa)
#   BRAND_TEXT_COLOR   — Text color (default: #202124)
#   BRAND_NAME        — Attribution prefix (default: empty)
#   BRAND_LOGO_PATH   — Path to logo PNG (optional)

set -euo pipefail

QUOTES_JSON="${1:?Usage: generate_quote_image.sh <quotes_json> <output_dir> [template_path]}"
OUTPUT_DIR="${2:?Usage: generate_quote_image.sh <quotes_json> <output_dir> [template_path]}"
TEMPLATE_PATH="${3:-$(dirname "$0")/../templates/quote_template.html}"

BRAND_COLOR="${BRAND_COLOR:-#1a73e8}"
BRAND_BG_COLOR="${BRAND_BG_COLOR:-#f8f9fa}"
BRAND_TEXT_COLOR="${BRAND_TEXT_COLOR:-#202124}"
BRAND_NAME="${BRAND_NAME:-}"
BRAND_LOGO_PATH="${BRAND_LOGO_PATH:-}"

mkdir -p "$OUTPUT_DIR"

if [ ! -f "$QUOTES_JSON" ]; then
    echo "ERROR: Quotes JSON not found: $QUOTES_JSON" >&2
    exit 1
fi

if [ ! -f "$TEMPLATE_PATH" ]; then
    echo "ERROR: Template not found: $TEMPLATE_PATH" >&2
    exit 1
fi

# Check for wkhtmltoimage
if ! command -v wkhtmltoimage &>/dev/null; then
    echo "ERROR: wkhtmltoimage not found. Install via: brew install wkhtmltopdf" >&2
    exit 1
fi

QUOTE_COUNT=$(python3 -c "
import json
with open('$QUOTES_JSON') as f:
    print(len(json.load(f)))
")

if [ "$QUOTE_COUNT" -eq 0 ]; then
    echo "WARN: No quotes found in JSON" >&2
    exit 0
fi

echo "Generating $QUOTE_COUNT quote graphics..."

# Read template
TEMPLATE_CONTENT=$(cat "$TEMPLATE_PATH")

# Encode logo as base64 if provided
LOGO_BASE64=""
if [ -n "$BRAND_LOGO_PATH" ] && [ -f "$BRAND_LOGO_PATH" ]; then
    LOGO_BASE64=$(base64 < "$BRAND_LOGO_PATH" | tr -d '\n')
fi

SUCCESS_COUNT=0

for i in $(seq 0 $((QUOTE_COUNT - 1))); do
    QUOTE_NUM=$(printf '%03d' $((i + 1)))
    OUTPUT_FILE="${OUTPUT_DIR}/quote_${QUOTE_NUM}.png"
    TEMP_HTML="${OUTPUT_DIR}/_temp_quote_${QUOTE_NUM}.html"

    # Extract quote data
    QUOTE_DATA=$(python3 -c "
import json, html
with open('$QUOTES_JSON') as f:
    quotes = json.load(f)
q = quotes[$i]
print(html.escape(q.get('quote', '')))
print(html.escape(q.get('attribution', '')))
")

    QUOTE_TEXT=$(echo "$QUOTE_DATA" | sed -n '1p')
    ATTRIBUTION=$(echo "$QUOTE_DATA" | sed -n '2p')

    # Build logo HTML
    LOGO_HTML=""
    if [ -n "$LOGO_BASE64" ]; then
        LOGO_HTML="<img src=\"data:image/png;base64,${LOGO_BASE64}\" class=\"logo\" />"
    fi

    # Generate HTML from template with substitutions
    echo "$TEMPLATE_CONTENT" | \
        sed "s|{{QUOTE}}|$QUOTE_TEXT|g" | \
        sed "s|{{ATTRIBUTION}}|$ATTRIBUTION|g" | \
        sed "s|{{BRAND_COLOR}}|$BRAND_COLOR|g" | \
        sed "s|{{BRAND_BG_COLOR}}|$BRAND_BG_COLOR|g" | \
        sed "s|{{BRAND_TEXT_COLOR}}|$BRAND_TEXT_COLOR|g" | \
        sed "s|{{BRAND_NAME}}|$BRAND_NAME|g" | \
        sed "s|{{LOGO_HTML}}|$LOGO_HTML|g" \
        > "$TEMP_HTML"

    # Convert HTML to PNG
    if wkhtmltoimage \
        --width 1080 \
        --height 1080 \
        --quality 95 \
        --enable-local-file-access \
        "$TEMP_HTML" \
        "$OUTPUT_FILE" 2>/dev/null; then
        echo "  OK: $OUTPUT_FILE"
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
    else
        echo "  FAIL: Could not generate quote image $QUOTE_NUM" >&2
    fi

    rm -f "$TEMP_HTML"
done

echo ""
echo "Quote graphics complete: $SUCCESS_COUNT of $QUOTE_COUNT generated"

if [ "$SUCCESS_COUNT" -eq 0 ]; then
    echo "ERROR: No quote graphics were generated" >&2
    exit 1
fi

exit 0

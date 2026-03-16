#!/usr/bin/env bash
# cut_audiogram.sh — Cut audiogram clips from source audio using FFmpeg
#
# Usage: ./cut_audiogram.sh <audio_file> <output_dir> <clips_json>
# Example: ./cut_audiogram.sh /tmp/repurposer/job123/audio.mp3 /tmp/repurposer/job123/audiograms clips.json
#
# clips_json format:
#   [{"start": "00:05:30", "end": "00:06:00", "caption": "The key insight about..."}]
#
# Outputs:
#   <output_dir>/audiogram_001.mp4  — Video with waveform visualization
#   <output_dir>/audiogram_002.mp4
#   ...
#
# Each audiogram is a square (1080x1080) video with:
#   - Waveform visualization
#   - Caption text overlay
#   - Brand color background

set -euo pipefail

AUDIO_FILE="${1:?Usage: cut_audiogram.sh <audio_file> <output_dir> <clips_json>}"
OUTPUT_DIR="${2:?Usage: cut_audiogram.sh <audio_file> <output_dir> <clips_json>}"
CLIPS_JSON="${3:?Usage: cut_audiogram.sh <audio_file> <output_dir> <clips_json>}"

# Configurable via environment
BG_COLOR="${AUDIOGRAM_BG_COLOR:-#1a1a2e}"
WAVE_COLOR="${AUDIOGRAM_WAVE_COLOR:-#e94560}"
TEXT_COLOR="${AUDIOGRAM_TEXT_COLOR:-#ffffff}"
FONT_SIZE="${AUDIOGRAM_FONT_SIZE:-36}"
WIDTH=1080
HEIGHT=1080

mkdir -p "$OUTPUT_DIR"

if [ ! -f "$AUDIO_FILE" ]; then
    echo "ERROR: Audio file not found: $AUDIO_FILE" >&2
    exit 1
fi

if [ ! -f "$CLIPS_JSON" ]; then
    echo "ERROR: Clips JSON not found: $CLIPS_JSON" >&2
    exit 1
fi

# Parse clips from JSON
CLIP_COUNT=$(python3 -c "
import json, sys
with open('$CLIPS_JSON') as f:
    clips = json.load(f)
print(len(clips))
")

if [ "$CLIP_COUNT" -eq 0 ]; then
    echo "WARN: No clips found in JSON" >&2
    exit 0
fi

echo "Processing $CLIP_COUNT audiogram clips..."

SUCCESS_COUNT=0
FAIL_COUNT=0

for i in $(seq 0 $((CLIP_COUNT - 1))); do
    CLIP_NUM=$(printf '%03d' $((i + 1)))
    OUTPUT_FILE="${OUTPUT_DIR}/audiogram_${CLIP_NUM}.mp4"

    # Extract clip data
    CLIP_DATA=$(python3 -c "
import json
with open('$CLIPS_JSON') as f:
    clips = json.load(f)
clip = clips[$i]
print(clip.get('start', '00:00:00'))
print(clip.get('end', '00:00:30'))
print(clip.get('caption', ''))
")

    START=$(echo "$CLIP_DATA" | sed -n '1p')
    END=$(echo "$CLIP_DATA" | sed -n '2p')
    CAPTION=$(echo "$CLIP_DATA" | sed -n '3p')

    echo "  Clip $CLIP_NUM: $START → $END"

    # Calculate duration from start/end timestamps
    START_SECS=$(echo "$START" | awk -F: '{print ($1 * 3600) + ($2 * 60) + $3}')
    END_SECS=$(echo "$END" | awk -F: '{print ($1 * 3600) + ($2 * 60) + $3}')
    DURATION_SECS=$((END_SECS - START_SECS))

    if [ "$DURATION_SECS" -le 0 ] || [ "$DURATION_SECS" -gt 60 ]; then
        echo "  WARN: Invalid duration (${DURATION_SECS}s), skipping" >&2
        FAIL_COUNT=$((FAIL_COUNT + 1))
        continue
    fi

    # Escape caption for FFmpeg drawtext
    ESCAPED_CAPTION=$(echo "$CAPTION" | sed "s/'/\\\\'/g" | sed 's/:/\\:/g')

    # Generate audiogram video:
    # 1. Extract audio segment
    # 2. Create waveform visualization
    # 3. Add caption text overlay
    # 4. Composite into square video
    if ffmpeg -y \
        -ss "$START" -t "$DURATION_SECS" -i "$AUDIO_FILE" \
        -filter_complex "
            color=c=${BG_COLOR}:s=${WIDTH}x${HEIGHT}:d=${DURATION_SECS}[bg];
            [0:a]showwaves=s=${WIDTH}x300:mode=cline:rate=30:colors=${WAVE_COLOR}[waves];
            [bg][waves]overlay=0:(H-h)/2[vid];
            [vid]drawtext=text='${ESCAPED_CAPTION}':
                fontsize=${FONT_SIZE}:
                fontcolor=${TEXT_COLOR}:
                x=(w-text_w)/2:
                y=h-120:
                borderw=2:
                bordercolor=black@0.5[out]
        " \
        -map "[out]" -map 0:a \
        -c:v libx264 -preset fast -crf 23 \
        -c:a aac -b:a 128k \
        -shortest \
        "$OUTPUT_FILE" 2>/dev/null; then
        echo "  OK: $OUTPUT_FILE"
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
    else
        echo "  FAIL: Could not generate audiogram for clip $CLIP_NUM" >&2
        FAIL_COUNT=$((FAIL_COUNT + 1))
    fi
done

echo ""
echo "Audiograms complete: $SUCCESS_COUNT succeeded, $FAIL_COUNT failed"

if [ "$SUCCESS_COUNT" -eq 0 ]; then
    echo "ERROR: No audiograms were generated" >&2
    exit 1
fi

exit 0

#!/usr/bin/env bash
# transcribe.sh — Wrapper around whisper.cpp for local transcription
# Falls back to OpenAI Whisper API if local transcription fails.
#
# Usage: ./transcribe.sh <audio_file> <output_dir> [model_size]
# Example: ./transcribe.sh /tmp/repurposer/job123/audio.mp3 /tmp/repurposer/job123 base
#
# Outputs:
#   <output_dir>/transcript.txt     — Plain text transcript
#   <output_dir>/transcript.json    — JSON with timestamps
#
# Environment variables:
#   WHISPER_CPP_PATH  — Path to whisper.cpp main binary (default: ~/whisper.cpp/main)
#   WHISPER_MODEL     — Path to whisper model file (default: ~/whisper.cpp/models/ggml-base.en.bin)
#   OPENAI_API_KEY    — Required for fallback to OpenAI Whisper API

set -euo pipefail

AUDIO_FILE="${1:?Usage: transcribe.sh <audio_file> <output_dir> [model_size]}"
OUTPUT_DIR="${2:?Usage: transcribe.sh <audio_file> <output_dir> [model_size]}"
MODEL_SIZE="${3:-base}"

WHISPER_CPP_PATH="${WHISPER_CPP_PATH:-$HOME/whisper.cpp/main}"
WHISPER_MODEL="${WHISPER_MODEL:-$HOME/whisper.cpp/models/ggml-${MODEL_SIZE}.en.bin}"

MAX_DURATION_SECONDS=5400  # 90 minutes

mkdir -p "$OUTPUT_DIR"

# --- Validation ---

if [ ! -f "$AUDIO_FILE" ]; then
    echo "ERROR: Audio file not found: $AUDIO_FILE" >&2
    exit 1
fi

# Check audio duration
DURATION=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$AUDIO_FILE" 2>/dev/null | cut -d. -f1)
if [ -z "$DURATION" ]; then
    echo "ERROR: Could not determine audio duration" >&2
    exit 1
fi

if [ "$DURATION" -gt "$MAX_DURATION_SECONDS" ]; then
    echo "ERROR: Audio duration (${DURATION}s) exceeds maximum (${MAX_DURATION_SECONDS}s / 90 minutes)" >&2
    exit 2
fi

echo "Audio duration: ${DURATION}s"

# --- Convert to WAV 16kHz mono (whisper.cpp requirement) ---

WAV_FILE="${OUTPUT_DIR}/audio_16k.wav"
echo "Converting to 16kHz WAV..."
ffmpeg -y -i "$AUDIO_FILE" -ar 16000 -ac 1 -c:a pcm_s16le "$WAV_FILE" 2>/dev/null

if [ ! -f "$WAV_FILE" ]; then
    echo "ERROR: WAV conversion failed" >&2
    exit 1
fi

# --- Transcription via whisper.cpp ---

transcribe_local() {
    if [ ! -f "$WHISPER_CPP_PATH" ]; then
        echo "WARN: whisper.cpp binary not found at $WHISPER_CPP_PATH" >&2
        return 1
    fi

    if [ ! -f "$WHISPER_MODEL" ]; then
        echo "WARN: whisper model not found at $WHISPER_MODEL" >&2
        return 1
    fi

    echo "Transcribing with whisper.cpp (model: $MODEL_SIZE)..."

    # For long audio (> 30 min), process in chunks
    if [ "$DURATION" -gt 1800 ]; then
        echo "Long audio detected — processing in 25-minute chunks..."
        CHUNK_DIR="${OUTPUT_DIR}/chunks"
        mkdir -p "$CHUNK_DIR"

        # Split audio into 25-minute chunks with 30s overlap
        CHUNK_DURATION=1500
        OFFSET=0
        CHUNK_NUM=0

        while [ "$OFFSET" -lt "$DURATION" ]; do
            CHUNK_FILE="${CHUNK_DIR}/chunk_$(printf '%03d' $CHUNK_NUM).wav"
            ffmpeg -y -i "$WAV_FILE" -ss "$OFFSET" -t "$CHUNK_DURATION" -c:a copy "$CHUNK_FILE" 2>/dev/null

            "$WHISPER_CPP_PATH" \
                -m "$WHISPER_MODEL" \
                -f "$CHUNK_FILE" \
                -otxt \
                -oj \
                --output-file "${CHUNK_DIR}/chunk_$(printf '%03d' $CHUNK_NUM)" \
                2>/dev/null

            OFFSET=$((OFFSET + CHUNK_DURATION - 30))
            CHUNK_NUM=$((CHUNK_NUM + 1))
        done

        # Merge chunk transcripts
        cat "${CHUNK_DIR}"/chunk_*.txt > "${OUTPUT_DIR}/transcript.txt"

        # Merge JSON outputs (simplified — takes text from each chunk)
        echo '{"chunks":[' > "${OUTPUT_DIR}/transcript.json"
        FIRST=true
        for chunk_json in "${CHUNK_DIR}"/chunk_*.json; do
            if [ "$FIRST" = true ]; then
                FIRST=false
            else
                echo "," >> "${OUTPUT_DIR}/transcript.json"
            fi
            cat "$chunk_json" >> "${OUTPUT_DIR}/transcript.json"
        done
        echo ']}' >> "${OUTPUT_DIR}/transcript.json"

        rm -rf "$CHUNK_DIR"
    else
        "$WHISPER_CPP_PATH" \
            -m "$WHISPER_MODEL" \
            -f "$WAV_FILE" \
            -otxt \
            -oj \
            --output-file "${OUTPUT_DIR}/transcript" \
            2>/dev/null
    fi

    # Validate output
    if [ ! -f "${OUTPUT_DIR}/transcript.txt" ]; then
        echo "WARN: whisper.cpp produced no text output" >&2
        return 1
    fi

    WORD_COUNT=$(wc -w < "${OUTPUT_DIR}/transcript.txt")
    MIN_EXPECTED_WORDS=$(( DURATION / 10 ))  # Expect at least 1 word per 10 seconds

    if [ "$WORD_COUNT" -lt "$MIN_EXPECTED_WORDS" ] && [ "$WORD_COUNT" -lt 50 ]; then
        echo "WARN: Transcript suspiciously short ($WORD_COUNT words for ${DURATION}s audio)" >&2
        return 1
    fi

    echo "Local transcription complete: $WORD_COUNT words"
    return 0
}

# --- Fallback: OpenAI Whisper API ---

transcribe_openai() {
    if [ -z "${OPENAI_API_KEY:-}" ]; then
        echo "ERROR: OPENAI_API_KEY not set — cannot use fallback transcription" >&2
        return 1
    fi

    echo "Falling back to OpenAI Whisper API..."

    # OpenAI Whisper API has a 25 MB file size limit
    FILE_SIZE=$(stat -f%z "$AUDIO_FILE" 2>/dev/null || stat -c%s "$AUDIO_FILE" 2>/dev/null)
    if [ "$FILE_SIZE" -gt 26214400 ]; then
        echo "WARN: File too large for OpenAI API (${FILE_SIZE} bytes). Compressing..."
        COMPRESSED="${OUTPUT_DIR}/compressed.mp3"
        ffmpeg -y -i "$AUDIO_FILE" -b:a 64k "$COMPRESSED" 2>/dev/null
        UPLOAD_FILE="$COMPRESSED"
    else
        UPLOAD_FILE="$AUDIO_FILE"
    fi

    RESPONSE=$(curl -s -X POST "https://api.openai.com/v1/audio/transcriptions" \
        -H "Authorization: Bearer $OPENAI_API_KEY" \
        -F "file=@$UPLOAD_FILE" \
        -F "model=whisper-1" \
        -F "response_format=verbose_json" \
        -F "timestamp_granularities[]=segment")

    # Check for API error
    if echo "$RESPONSE" | grep -q '"error"'; then
        echo "ERROR: OpenAI API error: $(echo "$RESPONSE" | grep -o '"message":"[^"]*"')" >&2
        return 1
    fi

    # Extract text and save
    echo "$RESPONSE" | python3 -c "
import json, sys
data = json.load(sys.stdin)
print(data.get('text', ''))
" > "${OUTPUT_DIR}/transcript.txt"

    echo "$RESPONSE" > "${OUTPUT_DIR}/transcript.json"

    WORD_COUNT=$(wc -w < "${OUTPUT_DIR}/transcript.txt")
    echo "OpenAI transcription complete: $WORD_COUNT words"
    return 0
}

# --- Main ---

# Clean up WAV on exit
cleanup() {
    rm -f "$WAV_FILE"
}
trap cleanup EXIT

if transcribe_local; then
    echo "SUCCESS: Transcript saved to ${OUTPUT_DIR}/transcript.txt"
elif transcribe_openai; then
    echo "SUCCESS (fallback): Transcript saved to ${OUTPUT_DIR}/transcript.txt"
else
    echo "ERROR: All transcription methods failed" >&2
    exit 1
fi

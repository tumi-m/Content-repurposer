# Content Repurposing Engine — Architecture

## System Overview

```mermaid
flowchart TD
    subgraph Intake["Intake Layer"]
        A[Webhook Endpoint] --> B{Detect Content Type}
        B -->|YouTube URL| C[yt-dlp Download]
        B -->|Podcast URL| D[Audio Download]
        B -->|Blog URL| E[Web Scraper]
        B -->|Raw Text| F[Pass Through]
    end

    subgraph Transcription["Transcription Layer"]
        C --> G[Extract Audio via FFmpeg]
        D --> G
        G --> H{Audio Duration Check}
        H -->|≤ 90 min| I[whisper.cpp Local]
        H -->|> 90 min| J[Chunk + whisper.cpp]
        I --> K[Transcript + Timestamps]
        J --> K
        E --> K
        F --> K
    end

    subgraph Processing["Processing Layer"]
        K --> L[Store Job Record in Google Sheet]
        L --> M[Claude API — Haiku]
        M --> N[Structured JSON Output]
        N --> O{Generate Visual Assets}
        O --> P[Quote Graphics — HTML → Image]
        O --> Q[Carousel Slides — HTML → Image]
        O --> R[Audiogram Clips — FFmpeg]
    end

    subgraph Delivery["Delivery Layer"]
        P --> S[Upload to Google Drive]
        Q --> S
        R --> S
        N --> S
        S --> T[Generate Delivery Report]
        T --> U[Send Email via Resend]
        T --> V[Send Telegram Alert]
        U --> W[Log Completion to Sheet]
        V --> W
    end

    subgraph ErrorHandling["Error Handling"]
        B -.->|Invalid URL| X[Error: Unsupported Source]
        H -.->|> 3 hours| Y[Error: Content Too Long]
        M -.->|API Failure| Z[Retry with Backoff]
        S -.->|Quota Exceeded| AA[Alert + Queue]
        X --> AB[Telegram Alert to Admin]
        Y --> AB
        Z -.->|3 failures| AB
        AA --> AB
    end
```

## Job State Machine

```mermaid
stateDiagram-v2
    [*] --> submitted: Webhook received
    submitted --> validating: Content type detected
    validating --> rejected: Invalid source
    validating --> downloading: Valid source
    downloading --> download_failed: Network/access error
    downloading --> transcribing: Audio/video downloaded
    downloading --> analysing: Text content scraped
    transcribing --> transcription_failed: Whisper error
    transcribing --> analysing: Transcript ready
    analysing --> generation_failed: Claude API error
    analysing --> generating: AI analysis complete
    generating --> asset_failed: FFmpeg/image error
    generating --> packaging: All assets generated
    packaging --> delivery_failed: Google Drive error
    packaging --> delivering: Assets uploaded
    delivering --> completed: Notification sent

    rejected --> [*]
    download_failed --> submitted: Auto-retry (3x)
    transcription_failed --> submitted: Auto-retry (2x)
    generation_failed --> analysing: Auto-retry (3x)
    asset_failed --> generating: Skip failed asset
    delivery_failed --> packaging: Auto-retry (2x)
    completed --> [*]
```

## Content Transformation Matrix

Each output format has specific requirements from the source material:

| Output Format | Source Needs | Length Constraints | Tone | Key Extraction |
|---|---|---|---|---|
| **Twitter/X Thread** | Key arguments, surprising stats, quotable moments | Hook tweet ≤ 280 chars, 5-8 tweets, CTA tweet | Punchy, direct, conversational | Top 5-8 insights, each standalone |
| **LinkedIn Post** | Professional narrative, business insight, personal angle | 1,300 chars optimal (3,000 max) | Professional, story-driven, first-person | Core narrative arc: problem → insight → solution |
| **Instagram Carousel** | Visual-friendly takeaways, step-by-step breakdowns | 8-10 slides, ~30 words per slide | Clean, scannable, actionable | Key takeaways as discrete visual points |
| **YouTube Shorts Script** | High-energy moment, surprising claim, quick tip | 15-60 seconds (~40-150 words) | Hook-first, energetic, direct to camera | Most surprising/emotional 60-second segment |
| **Newsletter Excerpt** | Summary + hook to drive clicks to full content | 200 words max | Warm, personal, value-forward | Core value proposition + 2-3 key points |
| **Quote Graphics** | Standalone profound/witty/actionable statements | 15-25 words per quote | Authoritative, memorable | 3-5 most quotable sentences |
| **Blog Summary** | Full narrative compressed with SEO keywords | 500 words, H2/H3 structure | Informative, SEO-friendly | Full arc + keyword integration |
| **Audiogram Clips** | High-energy audio segments with clear speech | 15-30 seconds per clip | N/A (raw audio) | Timestamps of peak moments |
| **TikTok Scripts** | Pattern interrupt, controversial take, quick hack | 15-60 seconds (~40-150 words) | Casual, trend-aware, hook-first | Most relatable/surprising moment |
| **Pinterest Descriptions** | Searchable, keyword-rich summary of value | 100-500 chars, keyword-dense | Aspirational, helpful, searchable | Keywords + core value proposition |

## Processing Pipeline Detail

```mermaid
flowchart LR
    subgraph SingleAPICall["Single Claude API Call"]
        A[System Prompt:<br/>Content Analyst + Writer] --> B[Input: Full Transcript<br/>+ Metadata]
        B --> C[Output: Structured JSON<br/>with all 10 formats]
    end

    subgraph PostProcessing["Post-Processing"]
        C --> D[Validate JSON Schema]
        D --> E[Enforce Character Limits]
        E --> F[Generate Visual Assets]
        F --> G[Cut Audio Clips]
    end
```

### Why Single API Call?

- **Cost**: One Haiku call for ~5,000 token input + ~3,000 token output ≈ R0.50 per job
- **Consistency**: All outputs derived from same understanding of source material
- **Speed**: Parallel generation in one call vs 10 sequential calls
- **Failure surface**: One call to retry vs ten

### When to Split Calls

Split into multiple calls only when:
1. Source transcript exceeds 100,000 tokens (extremely long content, 3+ hours)
2. Specific output format needs regeneration (client feedback loop)
3. Adding platform-specific context that would bloat the single prompt

## Failure Modes & Recovery

| Failure | Detection | Recovery | Alert |
|---|---|---|---|
| **Invalid URL** | URL regex + HEAD request fails | Return error to client immediately | None (client-facing error) |
| **YouTube age-restricted/private** | yt-dlp exit code | Notify client to provide accessible link | Email to client |
| **Audio too long (> 3 hours)** | Duration check via ffprobe | Reject with suggestion to provide shorter segment | Email to client |
| **Transcription garbage** | Word count < 50 for > 5 min audio, or confidence < 0.4 | Fallback to OpenAI Whisper API | Telegram to admin |
| **Claude API rate limit** | HTTP 429 response | Exponential backoff: 2s, 4s, 8s, 16s (4 retries) | Telegram after 4 failures |
| **Claude API error** | HTTP 5xx response | Retry 3x with backoff, then queue for manual review | Telegram to admin |
| **JSON parse failure** | JSON.parse throws | Retry API call with stricter prompt | Telegram to admin |
| **Character limit exceeded** | Post-generation validation | Truncate intelligently (sentence boundary) | None (auto-fixed) |
| **FFmpeg clip error** | Non-zero exit code | Skip that audiogram, proceed with others | Log warning |
| **Image generation failure** | wkhtmltoimage exit code | Skip that graphic, proceed with others | Log warning |
| **Google Drive quota** | HTTP 403 from Drive API | Queue delivery, alert admin to upgrade/wait | Telegram to admin |
| **Duplicate submission** | URL match in job tracking sheet | Return existing delivery link | Email to client |
| **Resend email failure** | API error response | Retry 2x, fallback to Telegram-only delivery | Telegram to admin |
| **Temp file cleanup failure** | Post-delivery check | Cron job sweeps /tmp/repurposer/ files > 24 hours old | None |

## Infrastructure

### MVP (Local macOS)
- n8n via `npx n8n` (free, local)
- whisper.cpp compiled for Apple Silicon (free, local)
- FFmpeg via Homebrew (free, local)
- wkhtmltoimage via Homebrew (free, local)
- Google Drive API (free tier: 15 GB)
- Resend (free tier: 3,000 emails/month)
- Claude API via Anthropic (pay-per-use, ~R0.50/job with Haiku)

### Future VPS Deployment
- Docker Compose with n8n + whisper.cpp
- Persistent volume for temp files
- Nginx reverse proxy for webhook
- Let's Encrypt SSL
- Watchtower for auto-updates

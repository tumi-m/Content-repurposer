# Content Repurposing Engine

Turn one piece of long-form content into 15-20 platform-ready assets — automatically.

Submit a YouTube video, podcast episode, blog post, or raw text. Get back a Twitter/X thread, LinkedIn post, Instagram carousel, YouTube Shorts scripts, newsletter excerpt, quote graphics, blog summary, TikTok scripts, Pinterest descriptions, and audiogram clips.

## How It Works

```
Submit content → Transcribe → AI Analysis → Generate assets → Deliver via Google Drive
```

Three n8n workflows handle the pipeline:

1. **Intake** (`workflows/intake.json`) — Webhook receives submissions, detects content type, downloads/transcribes audio, stores job metadata
2. **Processor** (`workflows/processor.json`) — Sends transcript to Claude API (Haiku), generates all 10 output formats in one call, creates visual assets (quote graphics, carousel slides, audiogram clips)
3. **Delivery** (`workflows/delivery.json`) — Uploads assets to Google Drive, generates delivery report, sends email/Telegram notification, logs completion

## Prerequisites

- **macOS with Apple Silicon** (for local whisper.cpp) or any system with FFmpeg
- **Node.js 18+** (for n8n)
- **FFmpeg** — `brew install ffmpeg`
- **wkhtmltoimage** — `brew install wkhtmltopdf`
- **yt-dlp** — `brew install yt-dlp`
- **whisper.cpp** — [Build instructions](https://github.com/ggerganov/whisper.cpp)
- **Python 3** (for JSON processing in scripts)

## API Keys Required

| Service | Purpose | Cost |
|---------|---------|------|
| Anthropic (Claude) | Content generation | ~R0.50/job with Haiku |
| Google Drive | Asset delivery | Free (15 GB) |
| Resend | Email notifications | Free (3k emails/mo) |
| Telegram Bot | Admin alerts | Free |
| OpenAI (optional) | Whisper fallback | Pay-per-use |

## Quick Start

```bash
# 1. Clone and configure
cp .env.example .env
# Edit .env with your API keys

# 2. Build whisper.cpp (one-time)
git clone https://github.com/ggerganov/whisper.cpp.git ~/whisper.cpp
cd ~/whisper.cpp && make -j
bash models/download-ggml-model.sh base.en

# 3. Start n8n
npx n8n

# 4. Import workflows
# Open http://localhost:5678
# Import each JSON from workflows/ directory
# Update environment variables in n8n settings
# Activate the Intake workflow

# 5. Test
curl -X POST http://localhost:5678/webhook/content-intake \
  -H "Content-Type: application/json" \
  -d '{
    "source_url": "https://www.youtube.com/watch?v=example",
    "client_name": "Test Client",
    "client_email": "test@example.com",
    "notes": ""
  }'
```

## Project Structure

```
content-repurposer/
├── workflows/
│   ├── intake.json              # n8n intake workflow
│   ├── processor.json           # n8n content processing workflow
│   └── delivery.json            # n8n delivery + notification workflow
├── scripts/
│   ├── transcribe.sh            # Whisper wrapper with fallback
│   ├── cut_audiogram.sh         # FFmpeg audiogram cutter
│   ├── generate_quote_image.sh  # Quote graphic generator
│   └── generate_carousel.sh     # Instagram carousel generator
├── templates/
│   ├── quote_template.html      # HTML template for quote graphics
│   ├── carousel_slide.html      # HTML template for carousel slides
│   └── delivery_report.md       # Delivery summary template
├── docs/
│   ├── product-brief.md         # Product strategy document
│   ├── architecture.md          # Mermaid diagrams + system design
│   ├── pricing.md               # Service pricing (3 tiers)
│   └── onboarding.md            # Client onboarding checklist
├── .env.example
├── .gitignore
├── docker-compose.yml           # For VPS deployment
└── README.md
```

## Output Formats

| Format | Assets Per Job | Ready to Post? |
|--------|---------------|----------------|
| Twitter/X Thread | 1 (5-8 tweets) | Yes |
| LinkedIn Post | 1 | Yes |
| Instagram Carousel | 8-10 slides | Yes (images) |
| YouTube Shorts Script | 1-2 | Script only |
| Newsletter Excerpt | 1 | Yes |
| Quote Graphics | 3-5 | Yes (images) |
| Blog Summary | 1 (500 words) | Yes |
| Audiogram Clips | 2-3 | Yes (video) |
| TikTok Script | 1-2 | Script only |
| Pinterest Descriptions | 3-5 | Yes |

## Intake Form Fields

For your Tally/Typeform intake form, include these fields:

| Field | Type | Required |
|-------|------|----------|
| Client Name | Short text | Yes |
| Client Email | Email | Yes |
| Source URL | URL | Yes (unless raw text) |
| Raw Text | Long text | No |
| Notes | Long text | No |
| Urgency | Dropdown (Standard/Rush) | No |

## Cost Per Job

| Component | Cost |
|-----------|------|
| Claude API (Haiku) | ~R0.50 |
| whisper.cpp (local) | R0.00 |
| Google Drive | R0.00 |
| Resend email | R0.00 |
| FFmpeg/wkhtmltoimage | R0.00 |
| **Total** | **~R0.50** |

At R1,500/month for 4 pieces, that's R375 revenue per piece vs ~R0.50 cost = **99.9% gross margin**.

## Deployment

### Local (MVP)
Run with `npx n8n` on macOS. All processing happens locally.

### VPS (Production)
```bash
docker-compose up -d
```

See `docker-compose.yml` for the full setup with n8n, whisper.cpp, and nginx reverse proxy.

## Documentation

- [Product Brief](docs/product-brief.md) — Strategy, personas, pricing rationale
- [Architecture](docs/architecture.md) — System diagrams, state machine, failure modes
- [Pricing](docs/pricing.md) — Tiered pricing with feature breakdown
- [Onboarding](docs/onboarding.md) — Client checklist and setup guide

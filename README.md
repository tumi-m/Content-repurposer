# Content Repurposing Engine

A full-stack web app that turns one piece of long-form content into 15-20 platform-ready assets.

Submit a YouTube video, podcast episode, blog post, or raw text. Get back a Twitter/X thread, LinkedIn post, Instagram carousel slides, YouTube Shorts scripts, newsletter excerpt, quote graphics, blog summary, TikTok scripts, Pinterest descriptions, and audiogram clips.

## Tech Stack

- **Frontend**: React 19 + Vite + Tailwind CSS v4
- **Backend**: Express.js + SQLite (better-sqlite3)
- **AI**: Claude API (Haiku) for content generation
- **Media**: FFmpeg + whisper.cpp for audio/video processing
- **Assets**: wkhtmltoimage for quote graphics and carousel slides

## Quick Start

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env — at minimum set ANTHROPIC_API_KEY

# Start development (Express + Vite in parallel)
npm run dev
```

Open http://localhost:3000 for the web UI. The API runs on port 3001.

## Prerequisites

- **Node.js 18+**
- **FFmpeg** — `brew install ffmpeg`
- **yt-dlp** — `brew install yt-dlp` (for YouTube downloads)
- **wkhtmltoimage** — `brew install wkhtmltopdf` (for image generation)
- **whisper.cpp** — [build from source](https://github.com/ggerganov/whisper.cpp) (for transcription)

## Project Structure

```
content-repurposer/
├── server/
│   ├── index.js             # Express entry point
│   ├── db.js                # SQLite database
│   ├── worker.js            # Background job processor
│   ├── routes/
│   │   ├── jobs.js          # /api/jobs endpoints
│   │   └── webhook.js       # /api/webhook/intake endpoint
│   └── services/
│       ├── processor.js     # Claude API content generation
│       ├── transcriber.js   # Whisper transcription + source download
│       ├── assets.js        # Visual asset generation
│       └── delivery.js      # Delivery + notifications
├── src/
│   ├── main.jsx             # React entry
│   ├── App.jsx              # Router
│   ├── pages/
│   │   ├── Dashboard.jsx    # Stats overview
│   │   ├── Submit.jsx       # Content submission form
│   │   ├── Jobs.jsx         # Job list
│   │   └── JobDetail.jsx    # Job detail + assets
│   ├── components/
│   │   ├── Layout.jsx       # App shell + navigation
│   │   ├── JobCard.jsx      # Job list item
│   │   └── StatusBadge.jsx  # Status indicator
│   └── lib/
│       └── api.js           # API client
├── scripts/                 # Shell scripts for media processing
├── templates/               # HTML templates for visual assets
├── docs/                    # Product brief, architecture, pricing
├── .env.example
└── package.json
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/jobs/stats | Dashboard statistics |
| GET | /api/jobs | List jobs (paginated) |
| GET | /api/jobs/:id | Job detail + assets |
| POST | /api/jobs | Submit new content |
| GET | /api/jobs/:id/assets/* | Serve asset files |
| POST | /api/webhook/intake | External webhook intake |

## Production Deployment

```bash
# Build the frontend
npm run build

# Start in production mode (serves built React app)
NODE_ENV=production node server/index.js
```

## Cost Per Job

| Component | Cost |
|-----------|------|
| Claude API (Haiku) | ~R0.50 |
| whisper.cpp (local) | R0.00 |
| FFmpeg/wkhtmltoimage | R0.00 |
| **Total** | **~R0.50** |

## Documentation

- [Product Brief](docs/product-brief.md) — strategy, personas, pricing rationale
- [Architecture](docs/architecture.md) — system diagrams, state machine, failure modes
- [Pricing](docs/pricing.md) — tiered pricing with feature breakdown
- [Onboarding](docs/onboarding.md) — client onboarding checklist

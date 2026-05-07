# Stock Watch AI Agent Demo

A local portfolio demo for a stock-watch AI agent. The app helps a user open one stock detail page and quickly understand current market facts, same-day events, video viewpoints, and next observation points.

This repository is intentionally scoped as a vertical slice, not a full investment platform.

## Product Overview

The demo combines factual stock data with narrative analysis:

- Futu-backed quote and 1-year trend data
- Real same-day market event lookup
- Rule-based stock observation layer
- Manual YouTube URL and transcript workflow for finance video analysis
- DeepSeek LLM-first video viewpoint extraction with rule-based fallback
- Evidence panel for facts, events, and generated observations

The product goal is research assistance and market narrative organization. It does not provide trading recommendations.

## Key Features

- Single stock detail page for a fixed V1 demo stock set
- Fact-first page flow: quote, price position, trend, and same-day events load before generated observations
- Degraded-state handling when a data source is unavailable
- Video insight module with YouTube URL recognition, editable metadata fields, transcript paste, `.txt` upload, and transcript cleanup
- DeepSeek/OpenAI-compatible LLM analysis for transcript understanding
- Rule-based fallback when no LLM key is configured or the LLM request fails
- Structured market view: bullish, bearish, neutral, and disagreement points
- Chinese product copy and demo-oriented information architecture

Supported demo routes:

- `/stocks/HK.01810` - Xiaomi
- `/stocks/US.NVDA` - NVIDIA
- `/stocks/US.NVO` - Novo Nordisk
- `/stocks/US.INTC` - Intel
- `/stocks/US.SNDK` - SanDisk

## Tech Stack

- React 18
- TypeScript
- Vite
- React Router
- Vite local middleware for demo API endpoints
- Futu OpenD integration through local server helper code
- DeepSeek API through an OpenAI-compatible Chat Completions client

## Local Setup

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp .env.example .env
```

Fill in the variables you need. The app can run without an LLM key, but video transcript analysis will fall back to the rule-based analyzer.

Start the local app:

```bash
npm run dev
```

Build for verification:

```bash
npm run build
```

## Environment Variables

Required for LLM video analysis:

```bash
LLM_API_KEY=your_deepseek_api_key
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-v4-flash
```

OpenAI-compatible aliases are also supported:

```bash
OPENAI_API_KEY=your_api_key
OPENAI_BASE_URL=https://api.deepseek.com
OPENAI_MODEL=deepseek-v4-flash
```

Optional:

```bash
YOUTUBE_API_KEY=your_youtube_api_key
```

`YOUTUBE_API_KEY` is used only for basic video metadata lookup when available. The app does not scrape YouTube, download captions, or persist transcripts.

Do not commit `.env` or any API keys.

## Demo Flow

1. Open `/stocks/US.INTC` or another supported stock route.
2. Read the top summary to understand current status, same-day events, video viewpoint state, and next observation area.
3. Review factual data: quote, 1-year price position, and same-day events.
4. Paste a YouTube URL in the finance video module and click `识别视频链接`.
5. Paste transcript text or upload a `.txt` transcript file.
6. Click `分析视频观点`.
7. Review video insight cards and the market view structure.
8. Check the rule-based observation and evidence panel.

## Current Limitations

- The app uses a fixed stock set and does not include full stock search.
- Video transcript input is manual; there is no automatic caption download.
- YouTube integration is limited to URL parsing and optional metadata lookup.
- LLM output is structured for research support, but still needs human review.
- The stock observation layer remains rule-based.
- This is a local demo and does not include auth, database persistence, alerts, watchlists, or portfolio features.

## Roadmap

- Improve LLM prompt evaluation with real user-test transcripts
- Add explicit quality checks for generated claims and evidence grounding
- Add safer source attribution and event deduplication
- Explore official caption/provider integrations if legally and technically stable
- Add lightweight demo telemetry for user-testing sessions
- Consider full stock search only after the single-detail-page workflow is validated

## Disclaimer

This project is for product demonstration, market research assistance, and technical portfolio review only. It does not provide investment advice, trading recommendations, target prices, or guarantees of future returns.

## Documentation

- [Data Flow and State Machine](docs/data-flow-and-state-machine.md)
- [DeepSeek LLM Setup](docs/deepseek-llm-setup.md)
- [Product Case Study](docs/product-case-study.md)
- [V1 User Feedback Summary](docs/v1-user-feedback-summary.md)
- [Demo Script](docs/demo-script.md)

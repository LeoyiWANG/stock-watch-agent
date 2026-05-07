# Demo Script

## Setup

1. Run `npm install`.
2. Copy `.env.example` to `.env`.
3. Add `LLM_API_KEY` if DeepSeek LLM analysis should be demonstrated.
4. Run `npm run dev`.
5. Open `/stocks/US.INTC`.

## Opening Narrative

This is a focused stock-watch AI agent demo. It is designed to answer three questions on one stock detail page:

- What is the current stock status?
- What happened today?
- What should the user watch next?

The page separates factual market data, finance video viewpoints, generated observations, and evidence.

## Walkthrough

### 1. Top Summary

Start at the top summary area. Explain that it gives the tester a quick reading order: current status, today events, video viewpoint state, and next observation.

### 2. Facts

Show the quote card, 1-year trend, 52-week position, and same-day events. Emphasize that this is the factual layer and loads before generated observations.

### 3. Finance Video Insight

Paste a YouTube URL and click `识别视频链接`.

Explain:

- The app can parse and normalize the video URL.
- Title and channel can be edited manually.
- The current version does not automatically fetch captions.

Paste transcript text or upload a `.txt` transcript file, then click `分析视频观点`.

### 4. Market View Structure

Show how the transcript is transformed into:

- 看多观点
- 看空观点
- 中性 / 观望观点
- 主要分歧点

Explain that DeepSeek LLM is used by default when configured, and rule-based analysis is used only as fallback.

### 5. Rule-Based Observation

Show the one-line overview, stock interpretation, and next watchpoints. Explain that this layer is intentionally separate from video viewpoints.

### 6. Evidence

Open the evidence panel and point out source, time, title, and links where available.

## Failure Path To Show

If no LLM key is configured, run the video analysis anyway. The app should show that LLM analysis is unavailable and use the rule-based fallback.

If transcript text is too short, show the message that more complete transcript content is needed for stable analysis.

## Closing

The demo is not an investment recommendation tool. It is a research assistant prototype that organizes market facts, same-day events, and finance video narratives into a more readable stock detail page.

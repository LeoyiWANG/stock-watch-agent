# Product Case Study

## Project

Stock Watch AI Agent Demo is a local vertical slice for exploring how an AI-assisted stock detail page can combine factual market data, same-day events, finance video narratives, and evidence-backed observations.

## Problem

Retail and semi-professional market watchers often need to answer three questions quickly:

1. What is the stock doing now?
2. What happened today?
3. What should I watch next?

The hard part is not only collecting data. Users also need to separate factual market data from narrative viewpoints and generated interpretation.

## Product Approach

The demo keeps the workflow narrow: one stock detail page, a fixed stock set, and a fact-first data flow.

The page is organized into:

- factual quote and trend data
- same-day market events
- finance video viewpoint extraction
- market view structure
- rule-based observation and next watchpoints
- evidence and source references

The V1 direction adds finance video analysis because user testing showed that video narratives are useful but hard to structure manually.

## Design Principles

- Facts first, generation second
- Keep generated content grounded in visible evidence
- Degrade gracefully when external data is unavailable
- Avoid trading recommendations and target prices
- Prefer a focused vertical slice over broad product surface area

## Implementation Highlights

- Vite middleware provides local API endpoints for the demo.
- Futu-backed fact integration powers quote and 1-year trend data.
- Same-day events are fetched through a lightweight event source.
- Video analysis is LLM-first through a DeepSeek/OpenAI-compatible client.
- Rule-based video analysis remains available as fallback.
- The frontend keeps transcript input local and in memory.

## Validation Learnings

Early user testing showed:

- The core analysis direction is useful.
- Rule-generated text can feel mechanical.
- Users need clearer page hierarchy.
- Manual transcript collection is the largest friction point.

The current V1 demo responds by improving page structure, transcript upload/cleanup, and LLM-first transcript analysis.

## Portfolio Value

This project demonstrates:

- constrained product scoping
- AI feature design with fallback paths
- separation between facts, events, and generated analysis
- local full-stack demo implementation
- safety-aware financial product copy and guardrails

## Current Boundary

The app is not a trading tool. It is a research and narrative-organization demo. It intentionally avoids automatic recommendations, portfolio actions, and target-price output.

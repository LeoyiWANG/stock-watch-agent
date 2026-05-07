# V1 User Feedback Summary

## Context

The V1 demo was tested around the existing stock detail page and finance video insight workflow. The goal was to validate whether users could understand factual stock status, same-day events, video viewpoints, and next watchpoints in one page.

## What Worked

- Users found the combined stock facts and event context useful.
- The finance video insight module was seen as a valuable direction.
- The market view structure helped users compare bullish, bearish, neutral, and disagreement points.
- Evidence visibility increased trust when claims could be tied back to facts or event sources.

## Main Feedback

### A. Rule-generated text felt mechanical

Users understood the rule-based analysis but felt the wording was repetitive and less insightful for real finance transcripts.

Product response:

- Add LLM-first video transcript analysis through DeepSeek.
- Keep the rule-based analyzer as fallback only.
- Continue using structured JSON output and safety guardrails.

### B. Information felt scattered

Users were not always sure where to look first.

Product response:

- Add a top summary area.
- Group modules into clear sections: facts, video viewpoints, market view structure, rule-based observation, and evidence.
- Improve Chinese helper copy and empty states.

### C. Manual transcript input had too much friction

Users found transcript copying useful but cumbersome.

Product response:

- Add `.txt` transcript upload.
- Add transcript cleanup for timestamp-heavy captions.
- Add transcript length helper and clearer guidance.
- Keep manual transcript input because automatic caption download is intentionally out of scope.

## Current V1.4 Decision

Video transcript analysis now defaults to LLM mode. Rule-based analysis remains as a fallback when no API key is configured or the LLM request fails.

## Remaining Open Questions

- Which official transcript or content-provider path is stable enough for future integration?
- How should generated claims be evaluated against source snippets?
- What minimum transcript quality should be required before showing high-confidence viewpoints?
- Which demo stocks and video examples best communicate product value?

## Safety Notes

The product should continue to avoid investment advice, trading recommendations, target prices, and certainty claims. Video content should be presented as viewpoint material, not as verified market fact.

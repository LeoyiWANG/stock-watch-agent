import type { FactsPayload, VideoInput, VideoInsightResponse } from "../src/api/schema";
import { callLlmJson } from "./llmClient";
import { analyzeVideos } from "./videoAnalyzer";

const FORBIDDEN_PATTERNS = [
  /建议买入/g,
  /建议卖出/g,
  /买入/g,
  /卖出/g,
  /加仓/g,
  /减仓/g,
  /目标价/g,
  /保证收益/g,
  /必涨/g,
  /必跌/g,
  /\bbuy\b/gi,
  /\bsell\b/gi,
  /\badd position\b/gi,
  /\breduce position\b/gi,
  /\btarget price\b/gi,
];

function sanitizeText(text: string) {
  return FORBIDDEN_PATTERNS.reduce((current, pattern) => current.replace(pattern, "视频中出现交易倾向表达"), text)
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeJson(value: unknown): unknown {
  if (typeof value === "string") return sanitizeText(value);
  if (Array.isArray(value)) return value.map(sanitizeJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, sanitizeJson(child)]));
  }
  return value;
}

function compactFacts(facts?: FactsPayload | null) {
  if (!facts) return null;
  return {
    quote: facts.quoteSnapshot,
    trend: facts.trendSnapshot,
    todayEvents: facts.todayEvents.map((event) => ({
      id: event.id,
      time: event.time,
      title: event.title,
      source: event.source,
      url: event.url,
    })),
    sourceDegraded: facts.sourceDegraded,
  };
}

function isVideoInsightResponse(value: unknown): value is VideoInsightResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<VideoInsightResponse>;
  return Array.isArray(candidate.videoInsights) && Boolean(candidate.marketView);
}

export async function analyzeVideosWithLlm(
  symbol: string,
  videos: VideoInput[],
  facts?: FactsPayload | null,
): Promise<VideoInsightResponse> {
  const ruleBaseline = analyzeVideos(symbol, videos);

  const systemPrompt = [
    "你是财经视频观点整理助手，只做市场叙事研究辅助，不提供投资建议。",
    "必须把 transcript 当作视频观点来源，不要当作事实本身。",
    "必须清楚区分：视频观点、行情事实、同日事件。不要把视频观点描述为事实结论。",
    "不要过度归因，不要声称价格变化一定由某条视频观点或事件导致。",
    "必须避免系统生成以下表达：买入、卖出、加仓、减仓、目标价、保证收益、必涨、必跌。",
    "如果 transcript 中出现这些交易倾向表达，只能概括为“视频中出现交易倾向表达”，不得背书。",
    "输出严格 JSON，必须匹配：{ videoInsights: [...], marketView: {...} }。",
    "stance 只能是 bullish / bearish / neutral / mixed。",
    "claimType 只能是 growth / valuation / risk / capital_flow / catalyst / macro / industry_cycle / technical。",
    "信息不足时明确写证据有限或信息不足。",
  ].join("\n");

  const userPrompt = JSON.stringify({
    task: "基于用户提供的财经视频 transcript，生成结构化视频观点和市场观点结构，不输出投资建议。",
    symbol,
    videos,
    currentFacts: compactFacts(facts),
    ruleBaseline,
    requiredOutputShape: {
      videoInsights: [
        {
          videoId: "string",
          url: "string",
          title: "string",
          channelName: "string optional",
          stance: "bullish | bearish | neutral | mixed",
          summary: "string",
          keyClaims: [
            {
              claim: "string",
              claimType: "growth | valuation | risk | capital_flow | catalyst | macro | industry_cycle | technical",
              evidenceSnippet: "string optional",
              confidence: 0.0,
            },
          ],
          risksMentioned: ["string"],
          evidenceRefs: ["string"],
        },
      ],
      marketView: {
        bullishArguments: [{ text: "string", sourceVideoIds: ["string"], confidence: 0.0 }],
        bearishArguments: [{ text: "string", sourceVideoIds: ["string"], confidence: 0.0 }],
        neutralArguments: [{ text: "string", sourceVideoIds: ["string"] }],
        disagreementPoints: [{ topic: "string", bullishView: "string optional", bearishView: "string optional" }],
      },
    },
  });

  const raw = await callLlmJson([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);
  const sanitized = sanitizeJson(raw);

  if (!isVideoInsightResponse(sanitized)) {
    throw new Error("llm_schema_mismatch");
  }

  return {
    ...sanitized,
    analysisMode: "llm",
  };
}

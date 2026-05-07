import type {
  MarketViewStructure,
  VideoClaim,
  VideoClaimType,
  VideoInput,
  VideoInsight,
  VideoInsightResponse,
  VideoStance,
} from "../src/api/schema";

const MIN_TRANSCRIPT_LENGTH = 80;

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

const BULLISH_KEYWORDS = [
  "growth",
  "demand",
  "upside",
  "recovery",
  "margin improvement",
  "ai demand",
  "data center",
  "storage demand",
  "cpu cycle",
  "strong earnings",
  "beat expectations",
  "增长",
  "需求",
  "复苏",
  "利润率改善",
  "数据中心",
  "业绩强",
  "超预期",
];

const BEARISH_KEYWORDS = [
  "risk",
  "pressure",
  "decline",
  "slowdown",
  "weak demand",
  "competition",
  "overvalued",
  "capex pressure",
  "margin pressure",
  "inventory",
  "pricing pressure",
  "风险",
  "压力",
  "下滑",
  "放缓",
  "需求疲软",
  "竞争",
  "估值偏高",
  "库存",
  "定价压力",
];

const CAPITAL_FLOW_KEYWORDS = [
  "fund flow",
  "inflow",
  "outflow",
  "volume",
  "institutional",
  "rotation",
  "sector rotation",
  "资金流",
  "流入",
  "流出",
  "成交量",
  "机构",
  "轮动",
];

const CLAIM_TYPE_KEYWORDS: Record<VideoClaimType, string[]> = {
  growth: ["growth", "demand", "recovery", "strong earnings", "增长", "需求", "复苏", "业绩"],
  valuation: ["valuation", "overvalued", "multiple", "估值", "市盈率", "倍数"],
  risk: ["risk", "pressure", "decline", "slowdown", "风险", "压力", "下滑", "放缓"],
  capital_flow: CAPITAL_FLOW_KEYWORDS,
  catalyst: ["catalyst", "earnings", "launch", "guidance", "催化", "财报", "发布", "指引"],
  macro: ["macro", "rate", "inflation", "economy", "宏观", "利率", "通胀", "经济"],
  industry_cycle: ["cycle", "inventory", "pricing", "行业周期", "库存", "定价"],
  technical: ["technical", "support", "resistance", "breakout", "技术面", "支撑", "压力位", "突破"],
};

function sanitize(text: string) {
  return FORBIDDEN_PATTERNS.reduce((current, pattern) => current.replace(pattern, "相关操作表述"), text)
    .replace(/\s+/g, " ")
    .trim();
}

function splitTranscript(transcript: string) {
  return transcript
    .replace(/\n+/g, " ")
    .split(/(?<=[。！？.!?])\s+|[。！？!?]/)
    .map((sentence) => sanitize(sentence))
    .filter((sentence) => sentence.length >= 12)
    .slice(0, 80);
}

function hasKeyword(text: string, keywords: string[]) {
  const lower = text.toLowerCase();
  return keywords.some((keyword) => lower.includes(keyword.toLowerCase()));
}

function classifyClaimType(sentence: string): VideoClaimType {
  for (const [claimType, keywords] of Object.entries(CLAIM_TYPE_KEYWORDS) as Array<[VideoClaimType, string[]]>) {
    if (hasKeyword(sentence, keywords)) return claimType;
  }
  return "catalyst";
}

function makeVideoId(url: string, index: number) {
  const match = url.match(/[?&]v=([^&]+)/) ?? url.match(/youtu\.be\/([^?]+)/);
  return match?.[1] ? `video-${match[1]}` : `video-${index + 1}`;
}

function stanceFromScores(bullish: number, bearish: number): VideoStance {
  if (bullish >= 2 && bearish >= 2) return "mixed";
  if (bullish >= bearish + 2) return "bullish";
  if (bearish >= bullish + 2) return "bearish";
  if (bullish > 0 || bearish > 0) return "mixed";
  return "neutral";
}

function summarize(title: string, stance: VideoStance, claimCount: number, riskCount: number) {
  const stanceText: Record<VideoStance, string> = {
    bullish: "整体偏多",
    bearish: "整体偏空",
    neutral: "整体中性",
    mixed: "多空观点并存",
  };

  if (claimCount === 0) {
    return "当前 transcript 信息有限，暂未识别到稳定的市场观点结构。";
  }

  const riskText = riskCount > 0 ? `同时提到 ${riskCount} 条风险线索` : "风险线索较少";
  return `${title} 的观点整理显示：${stanceText[stance]}，识别到 ${claimCount} 条核心观点，${riskText}。`;
}

function analyzeOneVideo(video: VideoInput, index: number): VideoInsight {
  const title = sanitize(video.title?.trim() || "未命名视频");
  const transcript = video.transcript.trim();
  const videoId = makeVideoId(video.url, index);

  if (transcript.length < MIN_TRANSCRIPT_LENGTH) {
    return {
      videoId,
      url: video.url,
      title,
      channelName: video.channelName?.trim(),
      stance: "neutral",
      summary: "当前 transcript 信息不足，暂无法形成稳定观点结构。",
      keyClaims: [],
      risksMentioned: [],
      evidenceRefs: [],
    };
  }

  const sentences = splitTranscript(transcript);
  let bullishScore = 0;
  let bearishScore = 0;
  const claims: VideoClaim[] = [];
  const risks: string[] = [];

  sentences.forEach((sentence) => {
    const bullish = hasKeyword(sentence, BULLISH_KEYWORDS);
    const bearish = hasKeyword(sentence, BEARISH_KEYWORDS);
    const capitalFlow = hasKeyword(sentence, CAPITAL_FLOW_KEYWORDS);
    if (!bullish && !bearish && !capitalFlow) return;

    if (bullish) bullishScore += 1;
    if (bearish) bearishScore += 1;
    if (capitalFlow) bullishScore += 0.5;

    const claimType = capitalFlow ? "capital_flow" : classifyClaimType(sentence);
    claims.push({
      claim: sentence,
      claimType,
      evidenceSnippet: sentence,
      confidence: bullish && bearish ? 0.56 : 0.68,
    });

    if (bearish || claimType === "risk") {
      risks.push(sentence);
    }
  });

  const keyClaims = claims.slice(0, 8);
  const stance = stanceFromScores(bullishScore, bearishScore);

  return {
    videoId,
    url: video.url,
    title,
    channelName: video.channelName?.trim(),
    stance,
    summary: summarize(title, stance, keyClaims.length, risks.length),
    keyClaims,
    risksMentioned: Array.from(new Set(risks)).slice(0, 5),
    evidenceRefs: keyClaims.map((_, claimIndex) => `${videoId}-claim-${claimIndex + 1}`),
  };
}

function groupDirectionalArguments(insights: VideoInsight[], type: "bullish" | "bearish") {
  return insights
    .flatMap((insight) => {
      const sourceVideoIds = [insight.videoId];
      if (type === "bullish") {
        return insight.keyClaims
          .filter((claim) => claim.claimType !== "risk" && insight.stance !== "bearish")
          .slice(0, 2)
          .map((claim) => ({ text: claim.claim, sourceVideoIds, confidence: claim.confidence }));
      }
      return [...insight.risksMentioned, ...insight.keyClaims.filter((claim) => claim.claimType === "risk").map((claim) => claim.claim)]
        .slice(0, 2)
        .map((text) => ({ text, sourceVideoIds, confidence: 0.66 }));
    })
    .slice(0, 5);
}

function groupNeutralArguments(insights: VideoInsight[]) {
  return insights.flatMap((insight) => {
    const sourceVideoIds = [insight.videoId];
    return insight.keyClaims.length === 0 || insight.stance === "neutral"
      ? [{ text: "视频 transcript 信息有限，暂不形成明确方向性观点。", sourceVideoIds }]
      : [];
  }).slice(0, 5);
}

function buildMarketView(insights: VideoInsight[]): MarketViewStructure {
  const bullishArguments = groupDirectionalArguments(insights, "bullish");
  const bearishArguments = groupDirectionalArguments(insights, "bearish");
  const neutralArguments = groupNeutralArguments(insights);
  const hasBull = bullishArguments.length > 0;
  const hasBear = bearishArguments.length > 0;

  return {
    bullishArguments,
    bearishArguments,
    neutralArguments:
      neutralArguments.length > 0
        ? neutralArguments
        : hasBull || hasBear
          ? [{ text: "当前观点结构仍需结合更多视频或事实来源交叉验证。", sourceVideoIds: insights.map((item) => item.videoId) }]
          : [{ text: "当前 transcript 信息不足，暂无法形成稳定观点结构。", sourceVideoIds: [] }],
    disagreementPoints:
      hasBull && hasBear
        ? [
            {
              topic: "增长线索与风险线索的权重",
              bullishView: bullishArguments[0]?.text,
              bearishView: bearishArguments[0]?.text,
            },
          ]
        : [],
  };
}

export function analyzeVideos(symbol: string, videos: VideoInput[]): VideoInsightResponse {
  const validVideos = videos.filter((video) => video.url.trim() && video.transcript.trim());
  const videoInsights = validVideos.map((video, index) => analyzeOneVideo(video, index));
  return {
    videoInsights,
    marketView: buildMarketView(videoInsights),
  };
}

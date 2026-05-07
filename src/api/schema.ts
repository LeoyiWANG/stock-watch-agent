export type Market = "HK" | "US" | "CN";

export type FactInferenceTag = "fact" | "inference";

export interface QuoteSnapshot {
  symbol: string;
  market: Market;
  name: string;
  exchange: string;
  lastPrice: number;
  changePct: number;
  volume: number;
  turnover: number;
  updatedAt: string;
}

export interface TrendSnapshot {
  symbol: string;
  lookbackDays: number;
  kline: Array<{
    date: string;
    close: number;
  }>;
  high52w: number;
  low52w: number;
  percentile52w: number;
  positionLabel: "接近年内高位" | "接近年内低位" | "区间中部";
  trendLabel: "uptrend" | "downtrend" | "range" | "insufficient_data";
  supportLevels: number[];
  resistanceLevels: number[];
}

export interface EventItem {
  id: string;
  time: string;
  title: string;
  type: "news" | "filing" | "earnings" | "regulatory" | "other";
  source: string;
  url: string;
  importance: "high" | "medium" | "low";
  relevanceScore: number;
  summary: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  scheduledAt: string;
  source: string;
}

export interface FactsPayload {
  quoteSnapshot: QuoteSnapshot;
  trendSnapshot: TrendSnapshot;
  todayEvents: EventItem[];
  calendarEvents: CalendarEvent[];
  stale: boolean;
  sourceDegraded: boolean;
}

export interface EvidenceRef {
  evidenceId: string;
  source: string;
  publishedAt: string;
  title: string;
  url: string;
  excerpt: string;
  tag: FactInferenceTag;
}

export interface OneLineOverview {
  oneLineOverview: string;
  labels: {
    priceState: "high" | "mid" | "low" | "range";
    tone: "trading_stable" | "volatility_increasing" | "event_driven" | "limited_information";
  };
  evidenceRefs: string[];
}

export interface StockInterpretation {
  current_state: string;
  drivers: Array<{ text: string; evidenceRefs: string[] }>;
  risks: Array<{ text: string; evidenceRefs: string[] }>;
  disagreements: Array<{ text: string; evidenceRefs: string[] }>;
  confidence: number;
}

export interface NextWatchpoint {
  text: string;
  timeAnchor: string | null;
  triggerCondition: string;
  evidenceRefs: string[];
}

export interface AgentPayload {
  symbol: string;
  generatedAt: string;
  overview: OneLineOverview;
  interpretation: StockInterpretation;
  nextWatchpoints: NextWatchpoint[];
  evidencePool: EvidenceRef[];
}

export interface FactApiResponse {
  ok: boolean;
  data?: FactsPayload;
  error?: string;
}

export interface AgentApiResponse {
  ok: boolean;
  data?: AgentPayload;
  error?: string;
}

export interface VideoInput {
  url: string;
  title?: string;
  channelName?: string;
  publishedAt?: string;
  transcript: string;
}

export type VideoAnalysisMode = "rule" | "llm";

export interface PreparedVideoInfo {
  videoId: string;
  normalizedUrl: string;
  title?: string;
  channelName?: string;
  publishedAt?: string;
  metadataSource: "youtube_api" | "manual";
  metadataError?: string;
}

export type VideoClaimType =
  | "growth"
  | "valuation"
  | "risk"
  | "capital_flow"
  | "catalyst"
  | "macro"
  | "industry_cycle"
  | "technical";

export interface VideoClaim {
  claim: string;
  claimType: VideoClaimType;
  evidenceSnippet?: string;
  confidence: number;
}

export type VideoStance = "bullish" | "bearish" | "neutral" | "mixed";

export interface VideoInsight {
  videoId: string;
  url: string;
  title: string;
  channelName?: string;
  stance: VideoStance;
  summary: string;
  keyClaims: VideoClaim[];
  risksMentioned: string[];
  evidenceRefs: string[];
}

export interface MarketViewArgument {
  text: string;
  sourceVideoIds: string[];
  confidence: number;
}

export interface MarketViewStructure {
  bullishArguments: MarketViewArgument[];
  bearishArguments: MarketViewArgument[];
  neutralArguments: Array<{
    text: string;
    sourceVideoIds: string[];
  }>;
  disagreementPoints: Array<{
    topic: string;
    bullishView?: string;
    bearishView?: string;
  }>;
}

export interface VideoInsightResponse {
  videoInsights: VideoInsight[];
  marketView: MarketViewStructure;
  analysisMode?: VideoAnalysisMode;
  fallbackNotice?: string;
}

export interface VideoInsightApiResponse {
  ok: boolean;
  data?: VideoInsightResponse;
  error?: string;
}

export interface PrepareVideoApiResponse {
  ok: boolean;
  data?: PreparedVideoInfo;
  error?: string;
}

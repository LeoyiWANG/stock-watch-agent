import react from "@vitejs/plugin-react";
import { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig } from "vite";
import { attachRealTodayEvents } from "./server/eventFacts";
import { makeFutuFacts } from "./server/futuFacts";
import { LlmConfigurationError } from "./server/llmClient";
import { generateRuleBasedAgent } from "./server/ruleAgent";
import { analyzeVideos } from "./server/videoAnalyzer";
import { analyzeVideosWithLlm } from "./server/videoInsightLLM";
import { prepareYouTubeVideo } from "./server/youtubePrepare";
import type { FactsPayload, VideoInput } from "./src/api/schema";

function json(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

const STOCKS = {
  "HK.01810": {
    market: "HK",
    name: "Xiaomi Corporation",
    exchange: "HKEX",
    lastPrice: 16.82,
    changePct: 1.08,
    volume: 118_420_000,
    turnover: 1_987_000_000,
    high52w: 24.7,
    low52w: 13.02,
    percentile52w: 32.5,
    positionLabel: "接近年内低位",
    trendLabel: "range",
    supportLevels: [15.9, 14.8],
    resistanceLevels: [18.2, 20.1],
    kline: [
      { date: "2025-04-28", close: 16.15 },
      { date: "2025-07-28", close: 18.72 },
      { date: "2025-10-28", close: 22.38 },
      { date: "2026-01-28", close: 17.95 },
      { date: "2026-04-28", close: 16.82 },
    ],
  },
  "US.NVDA": {
    market: "US",
    name: "NVIDIA Corporation",
    exchange: "NASDAQ",
    lastPrice: 913.56,
    changePct: -0.64,
    volume: 44_800_000,
    turnover: 40_929_000_000,
    high52w: 974.0,
    low52w: 421.3,
    percentile52w: 89.1,
    positionLabel: "接近年内高位",
    trendLabel: "uptrend",
    supportLevels: [875, 824],
    resistanceLevels: [940, 974],
    kline: [
      { date: "2025-04-28", close: 448.4 },
      { date: "2025-07-28", close: 612.7 },
      { date: "2025-10-28", close: 731.2 },
      { date: "2026-01-28", close: 856.9 },
      { date: "2026-04-28", close: 913.56 },
    ],
  },
  "US.NVO": {
    market: "US",
    name: "Novo Nordisk A/S",
    exchange: "NYSE",
    lastPrice: 121.44,
    changePct: 0.22,
    volume: 5_620_000,
    turnover: 682_500_000,
    high52w: 148.15,
    low52w: 96.1,
    percentile52w: 48.7,
    positionLabel: "区间中部",
    trendLabel: "range",
    supportLevels: [115.5, 108.2],
    resistanceLevels: [128.9, 137.4],
    kline: [
      { date: "2025-04-28", close: 107.8 },
      { date: "2025-07-28", close: 132.4 },
      { date: "2025-10-28", close: 145.7 },
      { date: "2026-01-28", close: 117.2 },
      { date: "2026-04-28", close: 121.44 },
    ],
  },
  "US.INTC": {
    market: "US",
    name: "Intel Corporation",
    exchange: "NASDAQ",
    lastPrice: 31.24,
    changePct: -1.12,
    volume: 62_500_000,
    turnover: 1_952_000_000,
    high52w: 50.3,
    low52w: 18.84,
    percentile52w: 39.4,
    positionLabel: "区间中部",
    trendLabel: "range",
    supportLevels: [29.8, 27.5],
    resistanceLevels: [34.2, 38.6],
    kline: [
      { date: "2025-04-28", close: 29.7 },
      { date: "2025-07-28", close: 34.1 },
      { date: "2025-10-28", close: 41.8 },
      { date: "2026-01-28", close: 28.6 },
      { date: "2026-04-28", close: 31.24 },
    ],
  },
  "US.SNDK": {
    market: "US",
    name: "SanDisk Corporation",
    exchange: "NASDAQ",
    lastPrice: 44.18,
    changePct: 0.74,
    volume: 4_850_000,
    turnover: 214_300_000,
    high52w: 56.9,
    low52w: 32.4,
    percentile52w: 48.1,
    positionLabel: "区间中部",
    trendLabel: "range",
    supportLevels: [41.2, 38.5],
    resistanceLevels: [47.9, 52.6],
    kline: [
      { date: "2025-04-28", close: 39.6 },
      { date: "2025-07-28", close: 43.4 },
      { date: "2025-10-28", close: 51.2 },
      { date: "2026-01-28", close: 40.8 },
      { date: "2026-04-28", close: 44.18 },
    ],
  },
} as const;

type SupportedSymbol = keyof typeof STOCKS;

function resolveStock(symbol: string) {
  return STOCKS[symbol as SupportedSymbol] ?? STOCKS["HK.01810"];
}

function makeFacts(symbol: string): FactsPayload {
  const now = new Date().toISOString();
  const stock = resolveStock(symbol);

  return {
    quoteSnapshot: {
      symbol,
      market: stock.market,
      name: stock.name,
      exchange: stock.exchange,
      lastPrice: stock.lastPrice,
      changePct: stock.changePct,
      volume: stock.volume,
      turnover: stock.turnover,
      updatedAt: now,
    },
    trendSnapshot: {
      symbol,
      lookbackDays: 252,
      kline: [...stock.kline],
      high52w: stock.high52w,
      low52w: stock.low52w,
      percentile52w: stock.percentile52w,
      positionLabel: stock.positionLabel,
      trendLabel: stock.trendLabel,
      supportLevels: [...stock.supportLevels],
      resistanceLevels: [...stock.resistanceLevels],
    },
    todayEvents: [],
    calendarEvents: [
      {
        id: "ev-calendar",
        title: "下一次公司日历事件（模拟）",
        scheduledAt: "2026-04-28T12:30:00.000Z",
        source: "Mock Exchange Calendar",
      },
    ],
    stale: false,
    sourceDegraded: false,
  };
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: "mock-api",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url || !req.method) {
            next();
            return;
          }

          if (req.method === "GET" && req.url.startsWith("/api/facts")) {
            const url = new URL(req.url, "http://localhost");
            const symbol = url.searchParams.get("symbol") ?? "HK.01810";
            const facts = await makeFutuFacts(symbol, makeFacts(symbol));
            json(res, 200, await attachRealTodayEvents(symbol, facts));
            return;
          }

          if (req.method === "POST" && req.url === "/api/agent/generate") {
            const bodyText = await readBody(req);
            let parsed: Record<string, unknown> = {};
            if (bodyText) {
              try {
                parsed = JSON.parse(bodyText) as Record<string, unknown>;
              } catch {
                json(res, 400, { ok: false, error: "invalid_json" });
                return;
              }
            }
            const symbol = typeof parsed.symbol === "string" ? parsed.symbol : "HK.01810";
            if (symbol === "MOCK.AGENT_FAIL") {
              json(res, 503, { ok: false, error: "mock_agent_failure" });
              return;
            }
            if (!parsed.context) {
              json(res, 400, { ok: false, error: "missing_facts_context" });
              return;
            }
            json(res, 200, generateRuleBasedAgent(symbol, parsed.context as FactsPayload));
            return;
          }

          if (req.method === "POST" && req.url === "/api/video/analyze") {
            const bodyText = await readBody(req);
            let parsed: Record<string, unknown> = {};
            if (bodyText) {
              try {
                parsed = JSON.parse(bodyText) as Record<string, unknown>;
              } catch {
                json(res, 400, { ok: false, error: "invalid_json" });
                return;
              }
            }

            const symbol = typeof parsed.symbol === "string" ? parsed.symbol : "HK.01810";
            const videos = Array.isArray(parsed.videos) ? (parsed.videos as VideoInput[]) : [];
            const analysisMode = parsed.analysisMode === "llm" ? "llm" : "rule";
            const context = parsed.context && typeof parsed.context === "object" ? (parsed.context as FactsPayload) : null;

            if (analysisMode === "llm") {
              try {
                json(res, 200, await analyzeVideosWithLlm(symbol, videos, context));
              } catch (error) {
                json(res, 200, {
                  ...analyzeVideos(symbol, videos),
                  analysisMode: "rule",
                  fallbackNotice:
                    error instanceof LlmConfigurationError
                      ? "未配置 DeepSeek API Key，暂无法使用 LLM 分析，已切换为规则版兜底。"
                      : "LLM 分析暂不可用，已使用规则版兜底结果。",
                });
              }
              return;
            }

            json(res, 200, { ...analyzeVideos(symbol, videos), analysisMode: "rule" });
            return;
          }

          if (req.method === "POST" && req.url === "/api/video/prepare") {
            const bodyText = await readBody(req);
            let parsed: Record<string, unknown> = {};
            if (bodyText) {
              try {
                parsed = JSON.parse(bodyText) as Record<string, unknown>;
              } catch {
                json(res, 400, { ok: false, error: "invalid_json" });
                return;
              }
            }

            const rawUrl = typeof parsed.url === "string" ? parsed.url : "";
            const prepared = await prepareYouTubeVideo(rawUrl);
            if (!prepared) {
              json(res, 400, { ok: false, error: "invalid_youtube_url" });
              return;
            }
            json(res, 200, prepared);
            return;
          }

          next();
        });
      },
    },
  ],
});

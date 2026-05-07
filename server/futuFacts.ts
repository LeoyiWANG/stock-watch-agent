import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

type Market = "HK" | "US" | "CN";
type TrendLabel = "uptrend" | "downtrend" | "range" | "insufficient_data";

interface KlinePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface FutuPayload {
  ok: boolean;
  error?: string;
  quote?: {
    name?: string;
    last_price?: number;
    change_pct?: number;
    volume?: number;
    turnover?: number;
    quote_updated_at?: string;
  };
  kline_1y?: KlinePoint[];
}

interface StockMetadata {
  market: Market;
  name: string;
  exchange: string;
}

interface FactsPayload {
  quoteSnapshot: {
    symbol: string;
    market: Market;
    name: string;
    exchange: string;
    lastPrice: number;
    changePct: number;
    volume: number;
    turnover: number;
    updatedAt: string;
  };
  trendSnapshot: {
    symbol: string;
    lookbackDays: number;
    kline: Array<{ date: string; close: number }>;
    high52w: number;
    low52w: number;
    percentile52w: number;
    positionLabel: "接近年内高位" | "接近年内低位" | "区间中部";
    trendLabel: TrendLabel;
    supportLevels: number[];
    resistanceLevels: number[];
  };
  todayEvents: Array<{
    id: string;
    time: string;
    title: string;
    type: "news" | "filing" | "earnings" | "regulatory" | "other";
    source: string;
    url: string;
    importance: "high" | "medium" | "low";
    relevanceScore: number;
    summary: string;
  }>;
  calendarEvents: Array<{
    id: string;
    title: string;
    scheduledAt: string;
    source: string;
  }>;
  stale: boolean;
  sourceDegraded: boolean;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_PATH = path.resolve(__dirname, "../scripts/futu_facts.py");
const DEFAULT_PYTHON_SITE_PACKAGES = path.join(
  process.env.HOME ?? "",
  "Library/Python/3.9/lib/python/site-packages",
);

const STOCK_METADATA: Record<string, StockMetadata> = {
  "HK.01810": { market: "HK", name: "Xiaomi Corporation", exchange: "HKEX" },
  "US.NVDA": { market: "US", name: "NVIDIA Corporation", exchange: "NASDAQ" },
  "US.NVO": { market: "US", name: "Novo Nordisk A/S", exchange: "NYSE" },
  "US.INTC": { market: "US", name: "Intel Corporation", exchange: "NASDAQ" },
  "US.SNDK": { market: "US", name: "SanDisk Corporation", exchange: "NASDAQ" },
};

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function computePositionLabel(currentPrice: number, high52w: number, low52w: number) {
  if (high52w > 0 && (high52w - currentPrice) / high52w <= 0.1) return "接近年内高位";
  if (low52w > 0 && (currentPrice - low52w) / low52w <= 0.1) return "接近年内低位";
  return "区间中部";
}

function computePercentile(currentPrice: number, high52w: number, low52w: number) {
  if (high52w === low52w) return 50;
  return Math.max(0, Math.min(100, round1(((currentPrice - low52w) / (high52w - low52w)) * 100)));
}

function computeTrendLabel(kline: KlinePoint[]): TrendLabel {
  const first = kline[0]?.close;
  const last = kline[kline.length - 1]?.close;
  if (!first || !last) return "insufficient_data";
  const change = ((last - first) / first) * 100;
  if (change > 10) return "uptrend";
  if (change < -10) return "downtrend";
  return "range";
}

function uniqueSorted(values: number[], direction: "asc" | "desc") {
  const deduped = Array.from(new Set(values.map(round1)));
  return deduped.sort((a, b) => (direction === "asc" ? a - b : b - a)).slice(0, 2);
}

function runFutuScript(symbol: string): Promise<FutuPayload> {
  const pythonBin = process.env.FUTU_PYTHON_BIN ?? "python3";
  const host = process.env.FUTU_OPEND_HOST ?? "127.0.0.1";
  const port = process.env.FUTU_OPEND_PORT ?? "11111";
  const timeoutMs = Number(process.env.FUTU_FACTS_TIMEOUT_MS ?? 15_000);
  const pythonPath = [process.env.PYTHONPATH, DEFAULT_PYTHON_SITE_PACKAGES].filter(Boolean).join(":");

  return new Promise((resolve) => {
    execFile(
      pythonBin,
      [SCRIPT_PATH, symbol, host, port],
      {
        timeout: timeoutMs,
        env: {
          ...process.env,
          HOME: process.env.FUTU_LOG_HOME ?? "/tmp",
          PYTHONPATH: pythonPath,
        },
      },
      (error, stdout, stderr) => {
        if (error) {
          resolve({ ok: false, error: `futu_process_failed:${error.message || stderr}` });
          return;
        }

        try {
          const jsonLine = stdout
            .trim()
            .split("\n")
            .reverse()
            .find((line) => line.trim().startsWith("{"));
          resolve(JSON.parse(jsonLine ?? "") as FutuPayload);
        } catch {
          resolve({ ok: false, error: "futu_invalid_json" });
        }
      },
    );
  });
}

export async function makeFutuFacts(symbol: string, fallback: FactsPayload): Promise<FactsPayload> {
  const metadata = STOCK_METADATA[symbol];
  if (!metadata) {
    return { ...fallback, stale: true, sourceDegraded: true };
  }

  const result = await runFutuScript(symbol);
  const quote = result.quote;
  const kline = result.kline_1y ?? [];

  if (!result.ok || !quote || kline.length === 0) {
    return {
      ...fallback,
      stale: true,
      sourceDegraded: true,
    };
  }

  const currentPrice = quote.last_price ?? fallback.quoteSnapshot.lastPrice;
  const highs = kline.map((point) => point.high).filter((value) => value > 0);
  const lows = kline.map((point) => point.low).filter((value) => value > 0);
  const recent = kline.slice(-60);
  const high52w = round1(Math.max(...highs));
  const low52w = round1(Math.min(...lows));
  const percentile52w = computePercentile(currentPrice, high52w, low52w);

  return {
    ...fallback,
    quoteSnapshot: {
      symbol,
      market: metadata.market,
      name: quote.name || metadata.name,
      exchange: metadata.exchange,
      lastPrice: currentPrice,
      changePct: quote.change_pct ?? fallback.quoteSnapshot.changePct,
      volume: quote.volume ?? fallback.quoteSnapshot.volume,
      turnover: quote.turnover ?? fallback.quoteSnapshot.turnover,
      updatedAt: quote.quote_updated_at || new Date().toISOString(),
    },
    trendSnapshot: {
      symbol,
      lookbackDays: kline.length,
      kline: kline.map((point) => ({ date: point.date, close: point.close })),
      high52w,
      low52w,
      percentile52w,
      positionLabel: computePositionLabel(currentPrice, high52w, low52w),
      trendLabel: computeTrendLabel(kline),
      supportLevels: uniqueSorted(recent.map((point) => point.low), "asc"),
      resistanceLevels: uniqueSorted(recent.map((point) => point.high), "desc"),
    },
    stale: false,
    sourceDegraded: false,
  };
}

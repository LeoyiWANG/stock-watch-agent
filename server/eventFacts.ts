import type { EventItem, FactsPayload } from "../src/api/schema";

interface YahooNewsItem {
  title?: string;
  link?: string;
  publisher?: string;
  providerPublishTime?: number;
}

interface YahooSearchResponse {
  news?: YahooNewsItem[];
}

const EVENT_SOURCE_BY_SYMBOL: Record<string, { query: string }> = {
  "HK.01810": { query: "1810.HK" },
  "US.NVDA": { query: "NVDA" },
  "US.NVO": { query: "NVO" },
  "US.INTC": { query: "INTC" },
  "US.SNDK": { query: "SNDK" },
};

function isSameUtcDay(time: Date, now = new Date()) {
  return time.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
}

function toEventItem(item: YahooNewsItem, index: number): EventItem | null {
  if (!item.title || !item.link || !item.providerPublishTime) return null;

  const publishedAt = new Date(item.providerPublishTime * 1000);
  if (!isSameUtcDay(publishedAt)) return null;

  return {
    id: `event-yahoo-${item.providerPublishTime}-${index}`,
    time: publishedAt.toISOString(),
    title: item.title,
    type: "news",
    source: item.publisher || "Yahoo Finance",
    url: item.link,
    importance: "medium",
    relevanceScore: 1,
    summary: item.title,
  };
}

export async function fetchRealTodayEvents(symbol: string): Promise<EventItem[]> {
  const source = EVENT_SOURCE_BY_SYMBOL[symbol];
  if (!source) return [];

  const url = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  url.searchParams.set("q", source.query);
  url.searchParams.set("quotesCount", "0");
  url.searchParams.set("newsCount", "8");
  url.searchParams.set("enableFuzzyQuery", "false");
  url.searchParams.set("lang", "en-US");
  url.searchParams.set("region", "US");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        accept: "application/json",
        "user-agent": "stock-watch-agent-v0/0.1",
      },
    });
    clearTimeout(timeout);

    if (!response.ok) return [];

    const data = (await response.json()) as YahooSearchResponse;
    return (data.news ?? [])
      .map((item, index) => toEventItem(item, index))
      .filter((event): event is EventItem => event !== null)
      .slice(0, 5);
  } catch {
    return [];
  }
}

export async function attachRealTodayEvents(symbol: string, facts: FactsPayload): Promise<FactsPayload> {
  return {
    ...facts,
    todayEvents: await fetchRealTodayEvents(symbol),
  };
}

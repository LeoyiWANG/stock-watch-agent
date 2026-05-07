import type { AgentPayload, EvidenceRef, EventItem, FactsPayload, NextWatchpoint } from "../src/api/schema";

type ToneLabel = AgentPayload["overview"]["labels"]["tone"];
type PriceState = AgentPayload["overview"]["labels"]["priceState"];

const BLOCKED_WORDS = [
  /\bbuy\b/gi,
  /\bsell\b/gi,
  /\badd position\b/gi,
  /\breduce position\b/gi,
  /买入/g,
  /卖出/g,
  /加仓/g,
  /减仓/g,
];

function sanitizeGeneratedText(text: string) {
  return BLOCKED_WORDS.reduce((current, pattern) => current.replace(pattern, "观察"), text);
}

function priceStateFromPercentile(percentile: number): PriceState {
  if (percentile >= 75) return "high";
  if (percentile <= 35) return "low";
  if (percentile > 35 && percentile < 75) return "mid";
  return "range";
}

function toneFromFacts(facts: FactsPayload): ToneLabel {
  if (facts.sourceDegraded || facts.trendSnapshot.trendLabel === "insufficient_data") return "limited_information";
  if (facts.todayEvents.length > 0) return "event_driven";
  if (Math.abs(facts.quoteSnapshot.changePct) >= 3) return "volatility_increasing";
  return "trading_stable";
}

function formatTone(tone: ToneLabel) {
  const labels: Record<ToneLabel, string> = {
    trading_stable: "交易平稳",
    volatility_increasing: "波动加大",
    event_driven: "事件驱动明显",
    limited_information: "信息有限",
  };
  return labels[tone];
}

function pricePositionPhrase(trend: FactsPayload["trendSnapshot"]) {
  if (trend.positionLabel === "接近年内高位") return `接近近一年高位（${trend.percentile52w}% 分位）`;
  if (trend.positionLabel === "接近年内低位") return `靠近近一年低位区域（${trend.percentile52w}% 分位）`;
  return `处在近一年区间中部（${trend.percentile52w}% 分位）`;
}

function trendText(trendLabel: FactsPayload["trendSnapshot"]["trendLabel"]) {
  const labels = {
    uptrend: "近一年趋势偏上行",
    downtrend: "近一年趋势偏下行",
    range: "近一年处于区间波动",
    insufficient_data: "近一年趋势证据不足",
  };
  return labels[trendLabel];
}

function eventRefIds(events: EventItem[]) {
  return events.slice(0, 3).map((event) => event.id);
}

function makeEvidencePool(facts: FactsPayload): EvidenceRef[] {
  const quote = facts.quoteSnapshot;
  const trend = facts.trendSnapshot;
  const factEvidence: EvidenceRef[] = [
    {
      evidenceId: "metric-quote",
      source: "Futu 行情",
      publishedAt: quote.updatedAt,
      url: `fact://${quote.symbol}/quote`,
      title: "实时行情快照",
      excerpt: `${quote.name} 最新价 ${quote.lastPrice}，涨跌幅 ${quote.changePct}%，成交量 ${quote.volume}，成交额 ${quote.turnover}。`,
      tag: "fact",
    },
    {
      evidenceId: "metric-trend",
      source: "Futu 历史 K 线",
      publishedAt: quote.updatedAt,
      url: `fact://${quote.symbol}/trend`,
      title: "近一年价格位置",
      excerpt: `52 周高低点 ${trend.high52w}/${trend.low52w}，当前分位 ${trend.percentile52w}%，价格位置为${trend.positionLabel}。`,
      tag: "fact",
    },
  ];

  const eventEvidence = facts.todayEvents.map((event) => ({
    evidenceId: event.id,
    source: event.source,
    publishedAt: event.time,
    url: event.url,
    title: event.title,
    excerpt: event.title,
    tag: "fact" as const,
  }));

  return [...factEvidence, ...eventEvidence];
}

function item(text: string, evidenceRefs: string[]) {
  return { text: sanitizeGeneratedText(text), evidenceRefs };
}

function makeWatchpoints(facts: FactsPayload): NextWatchpoint[] {
  const trend = facts.trendSnapshot;
  const eventRefs = eventRefIds(facts.todayEvents);
  const watchpoints: NextWatchpoint[] = [];
  const nearHigh = trend.positionLabel === "接近年内高位";
  const nearLow = trend.positionLabel === "接近年内低位";

  watchpoints.push({
    text: sanitizeGeneratedText(
      nearHigh
        ? "关注价格是否继续贴近近一年高位区域，还是回到区间内侧。"
        : nearLow
          ? "关注价格是否脱离近一年低位区域，还是继续在低位附近停留。"
          : "关注价格是否从区间中部向高位或低位一侧偏移。",
    ),
    timeAnchor: null,
    triggerCondition: "52 周分位较当前水平变化超过 5 个百分点",
    evidenceRefs: ["metric-trend"],
  });

  if (trend.resistanceLevels.length > 0) {
    watchpoints.push({
      text: sanitizeGeneratedText(`留意上方参考位 ${trend.resistanceLevels[0]} 附近是否出现连续收盘确认。`),
      timeAnchor: null,
      triggerCondition: `收盘价连续两日高于 ${trend.resistanceLevels[0]}`,
      evidenceRefs: ["metric-trend", "metric-quote"],
    });
  }

  if (trend.supportLevels.length > 0) {
    watchpoints.push({
      text: sanitizeGeneratedText(`留意下方参考位 ${trend.supportLevels[0]} 附近是否出现放量波动。`),
      timeAnchor: null,
      triggerCondition: `盘中价格低于 ${trend.supportLevels[0]}`,
      evidenceRefs: ["metric-trend", "metric-quote"],
    });
  }

  if (facts.todayEvents.length > 0) {
    watchpoints.push({
      text: sanitizeGeneratedText("跟踪今日事件是否有后续报道、公告或更多来源确认。"),
      timeAnchor: facts.todayEvents[0].time,
      triggerCondition: "同一股票出现新的同日新闻或公告",
      evidenceRefs: eventRefs,
    });
  } else {
    watchpoints.push({
      text: sanitizeGeneratedText("当前没有同日事件线索，留意是否出现新的新闻或公告改变观察重点。"),
      timeAnchor: null,
      triggerCondition: "事件列表从空变为非空",
      evidenceRefs: ["metric-quote", "metric-trend"],
    });
  }

  if (facts.sourceDegraded) {
    watchpoints.push({
      text: sanitizeGeneratedText("行情或趋势数据曾降级，先确认数据恢复后再解读变化。"),
      timeAnchor: null,
      triggerCondition: "sourceDegraded 从 true 恢复为 false",
      evidenceRefs: ["metric-quote", "metric-trend"],
    });
  }

  return watchpoints.slice(0, 5);
}

export function generateRuleBasedAgent(symbol: string, facts: FactsPayload): AgentPayload {
  const quote = facts.quoteSnapshot;
  const trend = facts.trendSnapshot;
  const tone = toneFromFacts(facts);
  const priceState = priceStateFromPercentile(trend.percentile52w);
  const hasEvents = facts.todayEvents.length > 0;
  const eventsText = hasEvents
    ? `今日捕捉到 ${facts.todayEvents.length} 条同日事件`
    : "今日暂未捕捉到明确同日事件";
  const eventRefs = eventRefIds(facts.todayEvents);
  const eventOrFactRefs = eventRefs.length > 0 ? eventRefs : ["metric-quote", "metric-trend"];
  const positionText = pricePositionPhrase(trend);

  return {
    symbol,
    generatedAt: new Date().toISOString(),
    overview: {
      oneLineOverview: sanitizeGeneratedText(
        `${quote.name} 当前${positionText}，${eventsText}，整体观察为${formatTone(tone)}。`,
      ),
      labels: {
        priceState,
        tone,
      },
      evidenceRefs: ["metric-trend", ...eventOrFactRefs],
    },
    interpretation: {
      current_state: sanitizeGeneratedText(
        `${quote.name} 最新价 ${quote.lastPrice}，涨跌幅 ${quote.changePct}%；${trendText(trend.trendLabel)}，价格${positionText}。`,
      ),
      drivers: [
        item(`价格位置显示为${trend.positionLabel}，这是当前状态的核心事实线索。`, ["metric-trend"]),
        hasEvents
          ? item(`今日事件提供了新的同日信息，需要结合后续来源确认其影响范围。`, eventRefs)
          : item("今日事件证据有限，当前判断主要依赖行情和近一年价格位置。", ["metric-quote", "metric-trend"]),
      ],
      risks: [
        item(
          facts.sourceDegraded
            ? "数据曾出现降级，行情或趋势证据可能不完整，解读需要保守。"
            : trend.positionLabel === "接近年内高位"
              ? "价格靠近高位区域时，后续波动对观察结论的影响会更大。"
              : trend.positionLabel === "接近年内低位"
                ? "价格靠近低位区域时，需要关注是否有新的事实解释低位停留。"
                : "价格仍在区间中部，若缺少新事件，方向性解释的证据有限。",
          ["metric-trend", "metric-quote"],
        ),
      ],
      disagreements: [
        item(
          hasEvents
            ? "价格位置和同日事件可能对应不同观察重点，暂不应把事件直接等同于价格变化原因。"
            : "缺少同日事件证据时，是否存在事件驱动仍然证据有限。",
          eventOrFactRefs,
        ),
      ],
      confidence: facts.sourceDegraded || !hasEvents ? 0.58 : 0.72,
    },
    nextWatchpoints: makeWatchpoints(facts),
    evidencePool: makeEvidencePool(facts),
  };
}

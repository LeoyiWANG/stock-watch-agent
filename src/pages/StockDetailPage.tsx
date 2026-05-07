import { useEffect, useReducer } from "react";
import { generateAgentView } from "../api/agentApi";
import { fetchFacts } from "../api/factsApi";
import { EvidencePanel } from "../components/detail/EvidencePanel";
import { NextWatchpointsSection } from "../components/detail/NextWatchpointsSection";
import { OneLineOverviewCard } from "../components/detail/OneLineOverviewCard";
import { StockInterpretationSection } from "../components/detail/StockInterpretationSection";
import { StockOverviewHeader } from "../components/detail/StockOverviewHeader";
import { TimelineEventsSection } from "../components/detail/TimelineEventsSection";
import { TrendSnapshotCard } from "../components/detail/TrendSnapshotCard";
import { VideoInsightSections } from "../components/detail/VideoInsightSections";
import {
  detailReducer,
  initialDetailState,
  shouldRefreshFacts,
  shouldRegenerateAgent,
} from "../state/detailStateMachine";

interface StockDetailPageProps {
  symbol: string;
}

function TopSummaryArea({ pageState }: { pageState: typeof initialDetailState }) {
  const facts = pageState.facts;
  const agent = pageState.agent;
  if (!facts) return null;

  const eventText =
    facts.todayEvents.length > 0 ? `今日捕捉到 ${facts.todayEvents.length} 条同日事件` : "今日暂无明确同日事件";
  const watchText =
    agent?.nextWatchpoints.length && agent.nextWatchpoints.length > 0
      ? `${agent.nextWatchpoints.length} 个后续观察点`
      : "观察清单生成中";

  return (
    <section className="top-summary">
      <h2>先看这里</h2>
      <p>建议先看事实数据了解当前价格和事件，再查看视频观点与多空分歧，最后参考规则版观察形成后续关注清单。</p>
      <div className="summary-grid">
        <div>
          <strong>当前状态</strong>
          <p>
            {facts.quoteSnapshot.name} {facts.quoteSnapshot.lastPrice}（{facts.quoteSnapshot.changePct}%）
          </p>
          <small>{facts.trendSnapshot.positionLabel}</small>
        </div>
        <div>
          <strong>今日事件</strong>
          <p>{eventText}</p>
          <small>来自同日市场事件源</small>
        </div>
        <div>
          <strong>视频观点</strong>
          <p>待粘贴视频 transcript</p>
          <small>用于整理财经视频叙事</small>
        </div>
        <div>
          <strong>下一步观察</strong>
          <p>{watchText}</p>
          <small>由规则版观察生成</small>
        </div>
      </div>
    </section>
  );
}

export function StockDetailPage({ symbol }: StockDetailPageProps) {
  const [pageState, dispatch] = useReducer(detailReducer, initialDetailState);

  useEffect(() => {
    let mounted = true;
    async function loadPageData() {
      dispatch({ type: "ENTER_PAGE", symbol });
      const factRes = await fetchFacts(symbol);
      if (!mounted) return;

      if (!factRes.ok || !factRes.data) {
        dispatch({ type: "FACTS_FAILED", error: factRes.error ?? "facts_unavailable" });
        return;
      }

      dispatch({ type: "FACTS_SUCCESS", facts: factRes.data, timestamp: Date.now() });
      dispatch({ type: "AGENT_START" });

      const agentRes = await generateAgentView(symbol, factRes.data);
      if (!mounted) return;

      if (!agentRes.ok || !agentRes.data) {
        dispatch({ type: "AGENT_FAILED", error: agentRes.error ?? "agent_unavailable" });
        return;
      }

      dispatch({ type: "AGENT_SUCCESS", agent: agentRes.data, timestamp: Date.now() });
    }

    void loadPageData();

    return () => {
      mounted = false;
    };
  }, [symbol]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      const needsFact = shouldRefreshFacts(pageState.lastFactAt, now);
      const needsAgent = shouldRegenerateAgent(pageState.lastAgentAt, false, false, now);
      if (needsFact || needsAgent) {
        dispatch({ type: "MARK_STALE" });
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [pageState.lastFactAt, pageState.lastAgentAt]);

  if (pageState.state === "INIT" || pageState.state === "FACT_LOADING") {
    return <div>正在加载行情与事件...</div>;
  }

  if (pageState.state === "ERROR") {
    return <div>事实数据加载失败: {pageState.error}</div>;
  }

  if (!pageState.facts) {
    return <div>暂无事实数据</div>;
  }

  return (
    <main>
      <section className="page-intro">
        <h2>股票盯盘 Demo</h2>
        <p>把事实数据、财经视频观点和规则版观察放在同一页，帮助快速形成后续关注清单。</p>
        <small>当前为规则版分析，暂未接入真实大模型。</small>
      </section>

      <TopSummaryArea pageState={pageState} />

      <div className="module-label">一、事实数据</div>
      <StockOverviewHeader quote={pageState.facts.quoteSnapshot} />
      {pageState.facts.sourceDegraded && (
        <aside>部分实时数据暂不可用，当前展示回退快照；页面中的规则版观察会按“信息有限”处理。</aside>
      )}
      <TrendSnapshotCard trend={pageState.facts.trendSnapshot} />
      <TimelineEventsSection events={pageState.facts.todayEvents} />

      <VideoInsightSections symbol={symbol} facts={pageState.facts} />

      <div className="module-label">四、规则版观察</div>
      {pageState.agent?.overview && <OneLineOverviewCard overview={pageState.agent.overview} />}

      {pageState.agent?.interpretation && (
        <StockInterpretationSection interpretation={pageState.agent.interpretation} />
      )}

      {pageState.agent?.nextWatchpoints && (
        <NextWatchpointsSection watchpoints={pageState.agent.nextWatchpoints} />
      )}

      <div className="module-label">五、事实依据与来源</div>
      {pageState.agent?.evidencePool && <EvidencePanel evidence={pageState.agent.evidencePool} />}

      {pageState.state === "PARTIAL_READY" && <aside>观察解读暂不可用，事实层仍可正常查看。</aside>}
      {pageState.state === "STALE" && <aside>数据可能已过期，建议刷新后再继续观察。</aside>}
    </main>
  );
}

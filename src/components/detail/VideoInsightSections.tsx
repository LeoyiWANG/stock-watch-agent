import { FormEvent, useState } from "react";
import { analyzeVideoInsights, prepareVideoUrl } from "../../api/videoApi";
import {
  FactsPayload,
  MarketViewStructure,
  PreparedVideoInfo,
  VideoAnalysisMode,
  VideoClaimType,
  VideoInput,
  VideoInsight,
  VideoInsightResponse,
  VideoStance,
} from "../../api/schema";

interface VideoInsightSectionsProps {
  symbol: string;
  facts: FactsPayload;
}

const stanceLabels: Record<VideoStance, string> = {
  bullish: "偏多",
  bearish: "偏空",
  neutral: "中性",
  mixed: "分歧",
};

const claimTypeLabels: Record<VideoClaimType, string> = {
  growth: "增长逻辑",
  valuation: "估值",
  risk: "风险",
  capital_flow: "资金流",
  catalyst: "催化因素",
  macro: "宏观因素",
  industry_cycle: "行业周期",
  technical: "技术面",
};

const MIN_TRANSCRIPT_CHARS = 80;

function emptyInput(): VideoInput {
  return {
    url: "",
    title: "",
    channelName: "",
    transcript: "",
  };
}

function cleanTranscript(text: string) {
  return text
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, " ")
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, " ")
    .replace(/\r/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

function VideoInsightCard({ insight }: { insight: VideoInsight }) {
  return (
    <article className="video-card">
      <h3>{insight.title}</h3>
      <small>
        {insight.channelName || "频道未填写"} |{" "}
        <a href={insight.url} target="_blank" rel="noreferrer">
          查看视频
        </a>{" "}
        | 观点倾向: {stanceLabels[insight.stance]}
      </small>
      <p>{insight.summary}</p>

      {insight.keyClaims.length > 0 ? (
        <>
          <h4>核心观点</h4>
          <ul>
            {insight.keyClaims.map((claim, index) => (
              <li key={`${insight.videoId}-claim-${index}`}>
                {claim.claim}
                <small className="evidence-excerpt">类型: {claimTypeLabels[claim.claimType]}</small>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>当前文本中未识别到明确观点，可尝试补充更完整的 transcript。</p>
      )}

      <h4>提到的风险</h4>
      {insight.risksMentioned.length > 0 ? (
        <ul>
          {insight.risksMentioned.map((risk, index) => (
            <li key={`${insight.videoId}-risk-${index}`}>{risk}</li>
          ))}
        </ul>
      ) : (
        <p>该 transcript 中暂未识别到明确风险表述。</p>
      )}
    </article>
  );
}

function ArgumentList({
  title,
  items,
}: {
  title: string;
  items: Array<{ text: string; sourceVideoIds: string[]; confidence?: number }>;
}) {
  return (
    <div>
      <h3>{title}</h3>
      {items.length > 0 ? (
        <ul>
          {items.map((item, index) => (
            <li key={`${title}-${index}`}>
              {item.text}
              <small className="evidence-excerpt">来源视频: {item.sourceVideoIds.join(", ") || "暂不可用"}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>暂未形成明确观点。</p>
      )}
    </div>
  );
}

function MarketViewStructureSection({ marketView }: { marketView: MarketViewStructure | null }) {
  return (
    <section>
      <h2>三、市场观点结构</h2>
      <small>视频观点结构来自用户粘贴的 transcript，用于整理叙事分歧，不代表系统判断方向。</small>
      {!marketView ? (
        <p>还没有可展示的视频观点结构。先在上方识别视频链接，并粘贴 transcript 进行分析。</p>
      ) : (
        <>
          <ArgumentList title="看多观点" items={marketView.bullishArguments} />
          <ArgumentList title="看空观点" items={marketView.bearishArguments} />
          <ArgumentList title="中性 / 观望观点" items={marketView.neutralArguments} />

          <h3>主要分歧点</h3>
          {marketView.disagreementPoints.length > 0 ? (
            <ul>
              {marketView.disagreementPoints.map((point, index) => (
                <li key={`disagreement-${index}`}>
                  <p>{point.topic}</p>
                  {point.bullishView && <small className="evidence-excerpt">看多侧: {point.bullishView}</small>}
                  {point.bearishView && <small className="evidence-excerpt">看空侧: {point.bearishView}</small>}
                </li>
              ))}
            </ul>
          ) : (
            <p>当前 transcript 信息不足，暂无法形成稳定观点结构。</p>
          )}
        </>
      )}
    </section>
  );
}

export function VideoInsightSections({ symbol, facts }: VideoInsightSectionsProps) {
  const [input, setInput] = useState<VideoInput>(() => emptyInput());
  const [result, setResult] = useState<VideoInsightResponse | null>(null);
  const [analysisMode, setAnalysisMode] = useState<VideoAnalysisMode>("llm");
  const [preparedVideo, setPreparedVideo] = useState<PreparedVideoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const transcriptLength = input.transcript.trim().length;
  const transcriptReady = transcriptLength >= MIN_TRANSCRIPT_CHARS;

  async function handlePrepareUrl() {
    setError(null);
    setNotice(null);

    if (!input.url.trim()) {
      setError("请先输入视频链接。");
      return;
    }

    setPreparing(true);
    const response = await prepareVideoUrl(input.url.trim());
    setPreparing(false);

    if (!response.ok || !response.data) {
      setPreparedVideo(null);
      setError(response.error === "video_prepare_http_400" ? "请输入有效的 YouTube 视频链接。" : "视频信息获取失败，请稍后重试或手动填写标题和频道。");
      return;
    }

    const prepared = response.data;
    setPreparedVideo(prepared);
    setInput((current) => ({
      ...current,
      url: prepared.normalizedUrl,
      title: prepared.title ?? current.title,
      channelName: prepared.channelName ?? current.channelName,
      publishedAt: prepared.publishedAt ?? current.publishedAt,
    }));
    setNotice(
      prepared.metadataError
        ? "已识别视频链接，基础信息获取失败；可手动填写标题和频道。"
        : "已识别视频链接，但当前版本暂无法自动获取字幕。请粘贴 transcript 后继续分析。",
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!input.url.trim()) {
      setError("请先输入视频链接。");
      return;
    }

    if (!input.transcript.trim()) {
      setError(preparedVideo ? "已识别视频链接，但当前版本暂无法自动获取字幕。请粘贴 transcript 后继续分析。" : "请粘贴视频 transcript 后再分析。");
      return;
    }

    if (!transcriptReady) {
      setError("当前 transcript 信息不足，暂无法形成稳定观点结构。");
      return;
    }

    setLoading(true);
    const response = await analyzeVideoInsights(
      symbol,
      [{ ...input, url: input.url.trim(), transcript: input.transcript.trim() }],
      analysisMode,
      facts,
    );
    setLoading(false);

    if (!response.ok || !response.data) {
      setError("视频观点分析暂时失败，请稍后重试。");
      return;
    }

    setResult(response.data);
    setNotice(response.data.fallbackNotice ?? null);
  }

  async function handleTranscriptFile(file: File | undefined) {
    setError(null);
    setNotice(null);
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".txt")) {
      setError("请上传 .txt 格式的字幕文本。");
      return;
    }

    try {
      const text = await file.text();
      const cleaned = cleanTranscript(text);
      setInput((current) => ({ ...current, transcript: cleaned }));
      setNotice("已读取并清理 transcript，你仍可在文本框中继续编辑。");
    } catch {
      setError("字幕文件读取失败，请重新上传或直接粘贴 transcript。");
    }
  }

  function handleCleanTranscript() {
    setInput((current) => ({ ...current, transcript: cleanTranscript(current.transcript) }));
    setNotice("已清理 transcript 中的时间戳和多余换行。");
  }

  return (
    <>
      <section>
        <h2>二、财经视频观点</h2>
        <p>先识别 YouTube 链接，再粘贴 transcript。以下内容仅为财经视频观点整理和市场研究辅助，不构成投资建议。</p>
        <small>当前默认使用 DeepSeek LLM 对 transcript 进行观点提取和市场结构化整理；规则版仅作为 LLM 不可用时的兜底。系统可以识别 YouTube 链接，但仍需要你手动粘贴 transcript。</small>
        <small className="evidence-excerpt">你可以粘贴 transcript，也可以上传 .txt 字幕文本。当前版本不会自动抓取 YouTube 字幕。</small>
        <form onSubmit={handleSubmit} className="video-form">
          <fieldset className="mode-selector">
            <legend>分析模式</legend>
            <label>
              <input
                type="radio"
                name="analysisMode"
                checked={analysisMode === "llm"}
                onChange={() => setAnalysisMode("llm")}
              />
              DeepSeek LLM 分析
            </label>
            <label>
              <input
                type="radio"
                name="analysisMode"
                checked={analysisMode === "rule"}
                onChange={() => setAnalysisMode("rule")}
              />
              兜底规则版
            </label>
          </fieldset>
          <small>DeepSeek LLM 分析用于提升 transcript 理解和观点归纳质量，结果仍仅作为研究辅助，不构成投资建议。</small>
          <label>
            YouTube 链接
            <input
              value={input.url}
              onChange={(event) => setInput((current) => ({ ...current, url: event.target.value }))}
              placeholder="https://www.youtube.com/watch?v=..."
            />
          </label>
          <button type="button" onClick={handlePrepareUrl} disabled={preparing}>
            {preparing ? "识别中..." : "识别视频链接"}
          </button>
          {preparedVideo && (
            <div className="video-prepared">
              <p>已识别视频 ID: {preparedVideo.videoId}</p>
              <p>状态: 等待 transcript</p>
              <small>
                标准链接:{" "}
                <a href={preparedVideo.normalizedUrl} target="_blank" rel="noreferrer">
                  {preparedVideo.normalizedUrl}
                </a>
              </small>
              <small className="evidence-excerpt">
                {preparedVideo.metadataSource === "youtube_api" ? "已读取 YouTube 基础信息。" : "未配置 YouTube API Key，标题和频道可手动填写。"}
              </small>
              {preparedVideo.title && <small className="evidence-excerpt">标题: {preparedVideo.title}</small>}
              {preparedVideo.channelName && <small className="evidence-excerpt">频道: {preparedVideo.channelName}</small>}
            </div>
          )}
          <label>
            视频标题
            <input
              value={input.title}
              onChange={(event) => setInput((current) => ({ ...current, title: event.target.value }))}
              placeholder="可选"
            />
          </label>
          <label>
            频道名称
            <input
              value={input.channelName}
              onChange={(event) => setInput((current) => ({ ...current, channelName: event.target.value }))}
              placeholder="可选"
            />
          </label>
          <label>
            Transcript
            <textarea
              value={input.transcript}
              onChange={(event) => setInput((current) => ({ ...current, transcript: event.target.value }))}
              placeholder="请粘贴视频 transcript。当前版本不会自动获取字幕，文本越完整，观点结构越稳定。"
              rows={8}
            />
          </label>
          <div className="transcript-tools">
            <label>
              上传 .txt 字幕文本
              <input
                type="file"
                accept=".txt,text/plain"
                onChange={(event) => void handleTranscriptFile(event.target.files?.[0])}
              />
            </label>
            <button type="button" onClick={handleCleanTranscript}>
              清理 transcript
            </button>
          </div>
          <small>
            当前 {transcriptLength} 字；建议至少 {MIN_TRANSCRIPT_CHARS} 字。
            {transcriptReady ? " 已达到基础分析长度。" : " 当前偏短，观点结构可能不稳定。"}
          </small>
          <button type="submit" disabled={loading}>
            {loading ? "分析中..." : "分析视频观点"}
          </button>
        </form>

        {error && <aside>{error}</aside>}
        {notice && <aside>{notice}</aside>}

        {result?.videoInsights.map((insight) => <VideoInsightCard key={insight.videoId} insight={insight} />)}
      </section>

      <MarketViewStructureSection marketView={result?.marketView ?? null} />
    </>
  );
}

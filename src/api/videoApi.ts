import {
  FactsPayload,
  PrepareVideoApiResponse,
  PreparedVideoInfo,
  VideoAnalysisMode,
  VideoInput,
  VideoInsightApiResponse,
  VideoInsightResponse,
} from "./schema";

export async function analyzeVideoInsights(
  symbol: string,
  videos: VideoInput[],
  analysisMode: VideoAnalysisMode = "rule",
  context?: FactsPayload,
): Promise<VideoInsightApiResponse> {
  try {
    const res = await fetch("/api/video/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, videos, analysisMode, context }),
    });

    if (!res.ok) {
      return { ok: false, error: `video_api_http_${res.status}` };
    }

    const data = (await res.json()) as VideoInsightResponse;
    return { ok: true, data };
  } catch {
    return { ok: false, error: "video_api_network_error" };
  }
}

export async function prepareVideoUrl(url: string): Promise<PrepareVideoApiResponse> {
  try {
    const res = await fetch("/api/video/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });

    if (!res.ok) {
      return { ok: false, error: `video_prepare_http_${res.status}` };
    }

    const data = (await res.json()) as PreparedVideoInfo;
    return { ok: true, data };
  } catch {
    return { ok: false, error: "video_prepare_network_error" };
  }
}

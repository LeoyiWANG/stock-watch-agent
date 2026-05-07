import type { PreparedVideoInfo } from "../src/api/schema";

interface YouTubeVideoListResponse {
  items?: Array<{
    snippet?: {
      title?: string;
      channelTitle?: string;
      publishedAt?: string;
    };
  }>;
}

export function parseYouTubeUrl(rawUrl: string): Pick<PreparedVideoInfo, "videoId" | "normalizedUrl"> | null {
  try {
    const url = new URL(rawUrl.trim());
    const host = url.hostname.replace(/^www\./, "");
    let videoId: string | null = null;

    if (host === "youtube.com" || host === "m.youtube.com") {
      if (url.pathname === "/watch") {
        videoId = url.searchParams.get("v");
      } else if (url.pathname.startsWith("/shorts/")) {
        videoId = url.pathname.split("/").filter(Boolean)[1] ?? null;
      }
    }

    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] ?? null;
    }

    if (!videoId || !/^[A-Za-z0-9_-]{6,}$/.test(videoId)) return null;

    return {
      videoId,
      normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  } catch {
    return null;
  }
}

async function fetchYouTubeMetadata(videoId: string) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return { metadataSource: "manual" as const };

  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("id", videoId);
  url.searchParams.set("key", apiKey);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return { metadataSource: "manual" as const, metadataError: "metadata_fetch_failed" };
    }

    const data = (await response.json()) as YouTubeVideoListResponse;
    const snippet = data.items?.[0]?.snippet;
    if (!snippet) {
      return { metadataSource: "manual" as const, metadataError: "metadata_not_found" };
    }

    return {
      title: snippet.title,
      channelName: snippet.channelTitle,
      publishedAt: snippet.publishedAt,
      metadataSource: "youtube_api" as const,
    };
  } catch {
    return { metadataSource: "manual" as const, metadataError: "metadata_fetch_failed" };
  }
}

export async function prepareYouTubeVideo(rawUrl: string): Promise<PreparedVideoInfo | null> {
  const parsed = parseYouTubeUrl(rawUrl);
  if (!parsed) return null;

  const metadata = await fetchYouTubeMetadata(parsed.videoId);
  return {
    ...parsed,
    ...metadata,
  };
}

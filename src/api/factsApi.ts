import { FactApiResponse, FactsPayload } from "./schema";

export interface FetchFactsOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT = 8000;

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return controller.signal;
}

export async function fetchFacts(symbol: string, options: FetchFactsOptions = {}): Promise<FactApiResponse> {
  const finalSignal = withTimeout(options.signal, options.timeoutMs ?? DEFAULT_TIMEOUT);

  try {
    const res = await fetch(`/api/facts?symbol=${encodeURIComponent(symbol)}`, {
      method: "GET",
      signal: finalSignal,
      headers: { "Content-Type": "application/json" },
    });

    if (!res.ok) {
      return { ok: false, error: `facts_api_http_${res.status}` };
    }

    const data = (await res.json()) as FactsPayload;
    return { ok: true, data };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, error: "facts_api_timeout" };
    }
    return { ok: false, error: "facts_api_network_error" };
  }
}

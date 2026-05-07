import { AgentApiResponse, AgentPayload, FactsPayload } from "./schema";

export interface FetchAgentOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT = 10000;

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return controller.signal;
}

export async function generateAgentView(
  symbol: string,
  facts: FactsPayload,
  options: FetchAgentOptions = {},
): Promise<AgentApiResponse> {
  const finalSignal = withTimeout(options.signal, options.timeoutMs ?? DEFAULT_TIMEOUT);

  try {
    const res = await fetch("/api/agent/generate", {
      method: "POST",
      signal: finalSignal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        symbol,
        context: facts,
      }),
    });

    if (!res.ok) {
      return { ok: false, error: `agent_api_http_${res.status}` };
    }

    const data = (await res.json()) as AgentPayload;
    return { ok: true, data };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, error: "agent_api_timeout" };
    }
    return { ok: false, error: "agent_api_network_error" };
  }
}

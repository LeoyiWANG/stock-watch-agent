import { AgentPayload, FactsPayload } from "../api/schema";

export type DetailPageState =
  | "INIT"
  | "FACT_LOADING"
  | "FACT_READY"
  | "AGENT_GENERATING"
  | "READY"
  | "PARTIAL_READY"
  | "STALE"
  | "ERROR";

export interface DetailPageDataState {
  state: DetailPageState;
  symbol: string;
  facts: FactsPayload | null;
  agent: AgentPayload | null;
  error: string | null;
  lastFactAt: number | null;
  lastAgentAt: number | null;
}

export type DetailAction =
  | { type: "ENTER_PAGE"; symbol: string }
  | { type: "FACTS_SUCCESS"; facts: FactsPayload; timestamp: number }
  | { type: "FACTS_FAILED"; error: string }
  | { type: "AGENT_START" }
  | { type: "AGENT_SUCCESS"; agent: AgentPayload; timestamp: number }
  | { type: "AGENT_FAILED"; error: string }
  | { type: "MARK_STALE" }
  | { type: "RETRY" };

export const initialDetailState: DetailPageDataState = {
  state: "INIT",
  symbol: "",
  facts: null,
  agent: null,
  error: null,
  lastFactAt: null,
  lastAgentAt: null,
};

export function detailReducer(state: DetailPageDataState, action: DetailAction): DetailPageDataState {
  switch (action.type) {
    case "ENTER_PAGE":
      return { ...initialDetailState, symbol: action.symbol, state: "FACT_LOADING" };
    case "FACTS_SUCCESS":
      return {
        ...state,
        state: "FACT_READY",
        facts: action.facts,
        error: null,
        lastFactAt: action.timestamp,
      };
    case "FACTS_FAILED":
      return { ...state, state: "ERROR", error: action.error };
    case "AGENT_START":
      return { ...state, state: "AGENT_GENERATING", error: null };
    case "AGENT_SUCCESS":
      return {
        ...state,
        state: "READY",
        agent: action.agent,
        error: null,
        lastAgentAt: action.timestamp,
      };
    case "AGENT_FAILED":
      return { ...state, state: "PARTIAL_READY", error: action.error };
    case "MARK_STALE":
      return { ...state, state: "STALE" };
    case "RETRY":
      return { ...state, state: "FACT_LOADING", error: null };
    default:
      return state;
  }
}

export function shouldRefreshFacts(lastFactAt: number | null, now = Date.now()): boolean {
  if (!lastFactAt) return true;
  return now - lastFactAt > 10_000;
}

export function shouldRegenerateAgent(
  lastAgentAt: number | null,
  hasImportantEvent: boolean,
  crossedPriceThreshold: boolean,
  now = Date.now(),
): boolean {
  if (!lastAgentAt) return true;
  const debouncePassed = now - lastAgentAt > 60_000;
  return debouncePassed && (hasImportantEvent || crossedPriceThreshold);
}

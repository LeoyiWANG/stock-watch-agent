# Stock Detail Data Flow & State Machine (V0)

## 1. Data Flow

1. UI enters `StockDetailPage(symbol)` and dispatches `ENTER_PAGE`.
2. Facts layer fetches from `/api/facts?symbol=...`:
   - quote snapshot
   - 1y trend snapshot
   - today timeline events
   - upcoming calendar events
3. Facts success transitions to `FACT_READY`.
4. Agent layer is triggered with facts context via `/api/agent/generate`.
5. Agent success transitions to `READY`.
6. Agent failure transitions to `PARTIAL_READY` while fact layer stays visible.

## 2. State Machine

- `INIT` -> `FACT_LOADING` on page entry
- `FACT_LOADING` -> `FACT_READY` when fact payload is complete
- `FACT_READY` -> `AGENT_GENERATING` when agent generation starts
- `AGENT_GENERATING` -> `READY` when all agent tasks complete
- `AGENT_GENERATING` -> `PARTIAL_READY` on timeout/failure
- any state -> `STALE` when freshness SLA is exceeded
- `STALE` -> `FACT_LOADING` after manual/auto retry
- `FACT_LOADING` -> `ERROR` if critical facts are unavailable and no cache exists

## 3. Refresh Strategy

- Quote: push first, fallback 5-second polling
- Timeline events: 30-second incremental pull
- Agent regeneration trigger:
  - high-importance event arrival
  - price crossing threshold
  - manual refresh
- Agent debounce: maximum 1 generation per 60 seconds

## 4. Cache & Degrade Policy

- Facts cache TTL: 2 minutes
- Agent cache TTL: 5 minutes
- On facts API failure:
  - show last valid snapshot
  - mark delayed/stale
- On agent API failure:
  - hide generated sections
  - keep fact layer and show partial-ready hint

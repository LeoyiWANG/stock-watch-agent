import { QuoteSnapshot } from "../../api/schema";

interface StockOverviewHeaderProps {
  quote: QuoteSnapshot;
}

export function StockOverviewHeader({ quote }: StockOverviewHeaderProps) {
  const sign = quote.changePct > 0 ? "+" : "";

  return (
    <section>
      <h1>
        {quote.name} ({quote.symbol})
      </h1>
      <p>
        {quote.lastPrice} ({sign}
        {quote.changePct}%)
      </p>
      <p>
        成交量: {quote.volume.toLocaleString()} | 成交额: {quote.turnover.toLocaleString()}
      </p>
      <small>更新时间: {quote.updatedAt}</small>
    </section>
  );
}

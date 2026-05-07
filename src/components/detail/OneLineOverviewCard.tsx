import { OneLineOverview } from "../../api/schema";

interface OneLineOverviewCardProps {
  overview: OneLineOverview;
}

export function OneLineOverviewCard({ overview }: OneLineOverviewCardProps) {
  const priceStateLabels: Record<OneLineOverview["labels"]["priceState"], string> = {
    high: "偏高位",
    mid: "区间中部",
    low: "偏低位",
    range: "区间内",
  };
  const toneLabels: Record<OneLineOverview["labels"]["tone"], string> = {
    trading_stable: "交易平稳",
    volatility_increasing: "波动加大",
    event_driven: "事件驱动明显",
    limited_information: "信息有限",
  };

  return (
    <section>
      <h2>一句话总览</h2>
      <p>{overview.oneLineOverview}</p>
      <small>
        价格状态: {priceStateLabels[overview.labels.priceState]} | 观察语气:{" "}
        {toneLabels[overview.labels.tone]}
      </small>
    </section>
  );
}

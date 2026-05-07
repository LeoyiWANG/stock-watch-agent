import { TrendSnapshot } from "../../api/schema";

interface TrendSnapshotCardProps {
  trend: TrendSnapshot;
}

export function TrendSnapshotCard({ trend }: TrendSnapshotCardProps) {
  const firstClose = trend.kline[0]?.close;
  const lastClose = trend.kline[trend.kline.length - 1]?.close;
  const trendLabels: Record<TrendSnapshot["trendLabel"], string> = {
    uptrend: "偏上行",
    downtrend: "偏下行",
    range: "区间波动",
    insufficient_data: "数据不足",
  };

  return (
    <section>
      <h2>近一年走势与价格状态</h2>
      <p>
        52 周高点: {trend.high52w} | 52 周低点: {trend.low52w}
      </p>
      <p>52 周分位: {trend.percentile52w}%</p>
      <p>价格位置: {trend.positionLabel}</p>
      <p>近一年趋势: {trendLabels[trend.trendLabel]}</p>
      {firstClose !== undefined && lastClose !== undefined && (
        <p>
          近一年收盘价: {firstClose} {'->'} {lastClose}（{trend.kline.length} 个交易日样本）
        </p>
      )}
      <p>
        支撑位: {trend.supportLevels.join(", ")} | 压力位: {trend.resistanceLevels.join(", ")}
      </p>
    </section>
  );
}

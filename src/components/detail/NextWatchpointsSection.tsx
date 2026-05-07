import { NextWatchpoint } from "../../api/schema";

interface NextWatchpointsSectionProps {
  watchpoints: NextWatchpoint[];
}

export function NextWatchpointsSection({ watchpoints }: NextWatchpointsSectionProps) {
  return (
    <section>
      <h2>下一步关注点</h2>
      <ul>
        {watchpoints.map((item, idx) => (
          <li key={`watch-${idx}`}>
            <p>{item.text}</p>
            <small>
              触发条件: {item.triggerCondition}
              {item.timeAnchor ? ` | 时间锚点: ${item.timeAnchor}` : ""}
            </small>
          </li>
        ))}
      </ul>
    </section>
  );
}

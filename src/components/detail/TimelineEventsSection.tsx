import { EventItem } from "../../api/schema";

interface TimelineEventsSectionProps {
  events: EventItem[];
}

export function TimelineEventsSection({ events }: TimelineEventsSectionProps) {
  return (
    <section>
      <h2>今天发生了什么</h2>
      {events.length === 0 ? (
        <p>今天暂未捕捉到明确的同日新闻或公告，当前观察主要依赖行情与价格位置。</p>
      ) : (
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              <p>{event.title}</p>
              <small>
                {event.time} | {event.source} |{" "}
                <a href={event.url} target="_blank" rel="noreferrer">
                  查看来源
                </a>
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

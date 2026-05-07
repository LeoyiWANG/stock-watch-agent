import { EvidenceRef } from "../../api/schema";

interface EvidencePanelProps {
  evidence: EvidenceRef[];
}

export function EvidencePanel({ evidence }: EvidencePanelProps) {
  if (evidence.length === 0) {
    return (
      <details>
        <summary>事实依据与来源</summary>
        <p>当前暂无可展示的事实依据。请先确认事实数据或规则版观察是否已生成。</p>
      </details>
    );
  }

  return (
    <details>
      <summary>事实依据与来源</summary>
      <ul>
        {evidence.map((item) => (
          <li key={item.evidenceId}>
            <p>{item.title || item.excerpt || "依据暂不可用"}</p>
            <small>
              {item.source || "来源暂不可用"} | {item.publishedAt || "时间暂不可用"}
              {item.url && !item.url.startsWith("fact://") ? (
                <>
                  {" | "}
                  <a href={item.url} target="_blank" rel="noreferrer">
                    查看来源
                  </a>
                </>
              ) : null}
            </small>
            {item.excerpt && item.excerpt !== item.title && <small className="evidence-excerpt">摘要: {item.excerpt}</small>}
          </li>
        ))}
      </ul>
    </details>
  );
}

import { StockInterpretation } from "../../api/schema";

interface StockInterpretationSectionProps {
  interpretation: StockInterpretation;
}

export function StockInterpretationSection({ interpretation }: StockInterpretationSectionProps) {
  return (
    <section>
      <h2>个股解读</h2>
      <p>{interpretation.current_state}</p>
      <h3>核心驱动</h3>
      <ul>{interpretation.drivers.map((x, i) => <li key={`d-${i}`}>{x.text}</li>)}</ul>
      <h3>风险点</h3>
      <ul>{interpretation.risks.map((x, i) => <li key={`r-${i}`}>{x.text}</li>)}</ul>
      <h3>市场分歧</h3>
      <ul>{interpretation.disagreements.map((x, i) => <li key={`g-${i}`}>{x.text}</li>)}</ul>
    </section>
  );
}

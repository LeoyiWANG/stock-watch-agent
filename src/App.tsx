import { Navigate, Route, BrowserRouter as Router, Routes, useParams } from "react-router-dom";
import { StockDetailPage } from "./pages/StockDetailPage";

function StockDetailRoute() {
  const { symbol = "HK.01810" } = useParams();
  return <StockDetailPage symbol={symbol} />;
}

export function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/stocks/HK.01810" replace />} />
        <Route path="/stocks/:symbol" element={<StockDetailRoute />} />
      </Routes>
    </Router>
  );
}

import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { RankView } from "./components/RankView";
import { MinerView } from "./components/MinerView";
import { SubnetStatusView } from "./components/SubnetStatusView";

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <nav className="top-nav">
          <Link to="/" className="brand">
            Affine miners
          </Link>
          <div className="nav-links">
            <Link to="/">Ranking</Link>
            <Link to="/miner">Miner detail</Link>
            <Link to="/subnet">Subnet</Link>
          </div>
        </nav>
        <main className="main">
          <Routes>
            <Route path="/" element={<RankView />} />
            <Route path="/miner" element={<MinerView />} />
            <Route path="/miner/:uid" element={<MinerView />} />
            <Route path="/subnet" element={<SubnetStatusView />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

import React, { useEffect, useState } from "react";
import { api } from "./services/api.js";
import Goals from "./pages/Goals.jsx";
import Plans from "./pages/Plans.jsx";

export default function App() {
  const [page, setPage] = useState("Plans");
  const [goals, setGoals] = useState([]);
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState("");

  // Goals and plans always come from MongoDB through the API.
  async function load() {
    const [g, p] = await Promise.all([api("/goals"), api("/plans")]);
    setGoals(g);
    setPlans(p);
    setError("");
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          StudyPilot <span>AI</span>
        </div>
        <small>STUDENT WORKSPACE</small>
        <nav>
          {["Goals", "Plans"].map((p) => (
            <button key={p} className={page === p ? "active" : ""} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
        </nav>
        <footer>Week 2 · AI study plans</footer>
      </aside>
      <main>
        {error && (
          <div role="alert" className="error">
            {error}{" "}
            <button className="secondary" onClick={() => load().catch((e) => setError(e.message))}>
              Retry
            </button>
          </div>
        )}
        {/* Both pages stay mounted so an open preview survives a visit to Goals. */}
        <div hidden={page !== "Goals"}>
          <Goals goals={goals} reload={load} />
        </div>
        <div hidden={page !== "Plans"}>
          <Plans goals={goals} plans={plans} reload={load} />
        </div>
      </main>
    </div>
  );
}

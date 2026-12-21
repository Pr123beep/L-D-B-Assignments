import React, { useEffect, useState } from "react";
import { api } from "./services/api.js";
import Dashboard from "./pages/Dashboard.jsx";
import NewSubmission from "./pages/NewSubmission.jsx";
import Rubrics from "./pages/Rubrics.jsx";

const PAGES = ["Review dashboard", "New submission", "Rubrics"];

export default function App() {
  const [page, setPage] = useState("Review dashboard");
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [error, setError] = useState("");

  const loadRubrics = async () => setRubrics(await api("/rubrics"));
  const loadSubmissions = async () => setSubmissions(await api("/submissions"));

  function loadAll() {
    setError("");
    Promise.all([loadRubrics(), loadSubmissions()]).catch((e) => setError(e.message));
  }
  useEffect(loadAll, []);

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          Review <span>Desk</span>
        </div>
        <small>TEACHING ASSISTANT</small>
        <nav>
          {PAGES.map((p) => (
            <button key={p} className={page === p ? "active" : ""} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
        </nav>
        <footer>Week 2 · AI draft, human approval</footer>
      </aside>
      <main>
        {error && (
          <div role="alert" className="error">
            {error} <button className="secondary" onClick={loadAll}>Retry</button>
          </div>
        )}
        {page === "Review dashboard" && <Dashboard submissions={submissions} reloadSubmissions={loadSubmissions} />}
        {page === "New submission" && (
          <NewSubmission rubrics={rubrics} onCreated={async () => { await loadSubmissions(); setPage("Review dashboard"); }} />
        )}
        {page === "Rubrics" && <Rubrics rubrics={rubrics} reload={loadRubrics} />}
      </main>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { api } from "./services/api.js";
import Profiles from "./pages/Profiles.jsx";
import Practice from "./pages/Practice.jsx";
import History from "./pages/History.jsx";

const PAGES = ["Profiles", "Practice", "Feedback history"];

export default function App() {
  const [page, setPage] = useState("Profiles");
  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfileId] = useState(""); // selected profile, shared by all pages
  const [error, setError] = useState("");

  async function loadProfiles() {
    const list = await api("/profiles");
    setProfiles(list);
    setError("");
    return list;
  }

  useEffect(() => {
    loadProfiles().catch((e) => setError(e.message));
  }, []);

  const shared = { profiles, profileId, setProfileId };

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          Interview <span>Prep</span>
        </div>
        <small>PLACEMENT PRACTICE</small>
        <nav>
          {PAGES.map((p) => (
            <button key={p} className={page === p ? "active" : ""} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
        </nav>
        <footer>Week 2 · AI interview workspace</footer>
      </aside>
      <main>
        {error && (
          <div role="alert" className="error">
            {error}{" "}
            <button className="secondary" onClick={() => loadProfiles().catch((e) => setError(e.message))}>
              Retry
            </button>
          </div>
        )}
        {page === "Profiles" && (
          <Profiles {...shared} reload={loadProfiles} openPractice={(id) => { setProfileId(id); setPage("Practice"); }} />
        )}
        {page === "Practice" && <Practice {...shared} />}
        {page === "Feedback history" && <History {...shared} />}
      </main>
    </div>
  );
}

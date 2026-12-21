import React, { useState } from "react";
import { api } from "../services/api.js";

const EMPTY = { role: "", experienceLevel: "Intermediate", topics: "" };

export default function Profiles({ profiles, reload, openPractice }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/profiles", "POST", {
        role: form.role,
        experienceLevel: form.experienceLevel,
        topics: form.topics.split(",").map((t) => t.trim()).filter(Boolean),
      });
      setForm(EMPTY);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Interview profiles</h1>
      <section className="panel">
        <h2>New profile</h2>
        <form onSubmit={submit} className="grid-form">
          <label>
            Target role
            <input required maxLength={80} value={form.role} onChange={update("role")} placeholder="Frontend Developer" />
          </label>
          <label>
            Experience level
            <select value={form.experienceLevel} onChange={update("experienceLevel")}>
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </label>
          <label>
            Topics (comma separated)
            <input required value={form.topics} onChange={update("topics")} placeholder="JavaScript, React, Browser APIs" />
          </label>
          <div className="actions">
            <button disabled={busy}>{busy ? "Saving…" : "Create profile"}</button>
          </div>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
      </section>

      <div className="cards">
        {profiles.map((p) => (
          <article key={p._id}>
            <span className="tag">{p.experienceLevel}</span>
            <h2>{p.role}</h2>
            <p>{p.topics.join(" · ")}</p>
            <div className="actions">
              <button className="secondary" onClick={() => openPractice(p._id)}>Practice with this profile</button>
            </div>
          </article>
        ))}
      </div>
      {!profiles.length && <p>No profiles yet. Create one above or run the seed script.</p>}
    </>
  );
}

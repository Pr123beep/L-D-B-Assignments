import React, { useState } from "react";
import { api } from "../services/api.js";

const EMPTY_CRITERION = { name: "", description: "" };

// Create rubrics with a dynamic list of criteria, and list saved rubrics.
export default function Rubrics({ rubrics, reload }) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [criteria, setCriteria] = useState([{ ...EMPTY_CRITERION }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const setCriterion = (i, field, value) =>
    setCriteria(criteria.map((c, j) => (j === i ? { ...c, [field]: value } : c)));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/rubrics", "POST", { title, assignmentInstructions: instructions, criteria });
      setTitle("");
      setInstructions("");
      setCriteria([{ ...EMPTY_CRITERION }]);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Rubrics</h1>
      <section className="panel">
        <h2>New rubric</h2>
        <form onSubmit={submit}>
          <label>
            Title
            <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Assignment instructions
            <textarea required rows={4} maxLength={5000} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          </label>
          <h3>Criteria</h3>
          {criteria.map((c, i) => (
            <div className="criterion-row" key={i}>
              <input required placeholder="Name" maxLength={80} value={c.name} onChange={(e) => setCriterion(i, "name", e.target.value)} />
              <input required placeholder="Description" maxLength={500} value={c.description} onChange={(e) => setCriterion(i, "description", e.target.value)} />
              <button type="button" className="danger" disabled={criteria.length === 1} onClick={() => setCriteria(criteria.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          ))}
          <div className="actions">
            <button type="button" className="secondary" disabled={criteria.length >= 10} onClick={() => setCriteria([...criteria, { ...EMPTY_CRITERION }])}>
              Add criterion
            </button>
            <button disabled={busy}>{busy ? "Saving…" : "Save rubric"}</button>
          </div>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
      </section>

      {rubrics.map((r) => (
        <article key={r._id} className="rubric">
          <h2>{r.title}</h2>
          <p>{r.assignmentInstructions}</p>
          <ul>
            {r.criteria.map((c) => (
              <li key={c.name}>
                <strong>{c.name}</strong>: {c.description}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </>
  );
}

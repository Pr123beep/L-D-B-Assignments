import React, { useState } from "react";
import { api } from "../services/api.js";

const EMPTY = { rubricId: "", projectName: "", summary: "", codeExcerpt: "" };

// Enter a synthetic student submission (summary + optional code excerpt).
export default function NewSubmission({ rubrics, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/submissions", "POST", form);
      setForm(EMPTY);
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>New submission</h1>
      <section className="panel">
        <form onSubmit={submit}>
          <label>
            Rubric
            <select required value={form.rubricId} onChange={update("rubricId")}>
              <option value="">Select a rubric</option>
              {rubrics.map((r) => (
                <option key={r._id} value={r._id}>{r.title}</option>
              ))}
            </select>
          </label>
          <label>
            Project name
            <input required maxLength={120} value={form.projectName} onChange={update("projectName")} />
          </label>
          <label>
            Submission summary
            <textarea required rows={5} maxLength={5000} value={form.summary} onChange={update("summary")} />
          </label>
          <label>
            Selected code excerpt (optional)
            <textarea rows={10} maxLength={20000} className="code" value={form.codeExcerpt} onChange={update("codeExcerpt")} />
          </label>
          <div className="actions">
            <button disabled={busy}>{busy ? "Saving…" : "Save submission"}</button>
          </div>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
      </section>
    </>
  );
}

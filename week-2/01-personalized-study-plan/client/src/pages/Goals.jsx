import React, { useState } from "react";
import { api } from "../services/api.js";

const EMPTY = { subject: "", topics: "", deadline: "", hoursPerDay: "1.5", proficiency: "Beginner" };

export default function Goals({ goals, reload }) {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      subject: form.subject,
      topics: form.topics.split(",").map((t) => t.trim()).filter(Boolean),
      deadline: form.deadline, // "YYYY-MM-DD" is stored as midnight UTC
      hoursPerDay: Number(form.hoursPerDay),
      proficiency: form.proficiency,
    };
    try {
      await api(editingId ? `/goals/${editingId}` : "/goals", editingId ? "PATCH" : "POST", body);
      setForm(EMPTY);
      setEditingId(null);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(goal) {
    setEditingId(goal._id);
    setForm({
      subject: goal.subject,
      topics: goal.topics.join(", "),
      deadline: goal.deadline.slice(0, 10),
      hoursPerDay: String(goal.hoursPerDay),
      proficiency: goal.proficiency,
    });
  }

  async function remove(goal) {
    if (!confirm(`Delete the goal "${goal.subject}"?`)) return;
    setError("");
    try {
      await api(`/goals/${goal._id}`, "DELETE");
      await reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Study goals</h1>
      <section className="panel">
        <h2>{editingId ? "Edit goal" : "New goal"}</h2>
        <form onSubmit={submit} className="grid-form">
          <label>
            Subject
            <input required maxLength={120} value={form.subject} onChange={update("subject")} />
          </label>
          <label>
            Topics (comma separated)
            <input required value={form.topics} onChange={update("topics")} placeholder="Hooks, Routing, Redux" />
          </label>
          <label>
            Deadline
            <input required type="date" value={form.deadline} onChange={update("deadline")} />
          </label>
          <label>
            Hours per day
            <input required type="number" min="0.5" max="24" step="0.5" value={form.hoursPerDay} onChange={update("hoursPerDay")} />
          </label>
          <label>
            Proficiency
            <select value={form.proficiency} onChange={update("proficiency")}>
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </label>
          <div className="actions">
            <button disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Add goal"}</button>
            {editingId && (
              <button type="button" className="secondary" onClick={() => { setEditingId(null); setForm(EMPTY); }}>
                Cancel
              </button>
            )}
          </div>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
      </section>

      <div className="cards">
        {goals.map((g) => (
          <article key={g._id}>
            <span className="tag">{g.proficiency}</span>
            <h2>{g.subject}</h2>
            <p>{g.topics.join(" · ")}</p>
            <small>
              Deadline {g.deadline.slice(0, 10)} · {g.hoursPerDay} h/day
            </small>
            <div className="actions">
              <button className="secondary" onClick={() => startEdit(g)}>Edit</button>
              <button className="danger" onClick={() => remove(g)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
      {!goals.length && <p>No goals yet. Add one above or run the seed script.</p>}
    </>
  );
}

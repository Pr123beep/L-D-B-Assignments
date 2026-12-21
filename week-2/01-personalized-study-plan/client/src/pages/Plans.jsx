import React, { useState } from "react";
import { api } from "../services/api.js";

// Preview -> (edit) -> Save. Preview and Regenerate never save anything;
// only "Save plan" calls /plans/confirm, which writes to MongoDB.
export default function Plans({ goals, plans, reload }) {
  const [goalId, setGoalId] = useState("");
  const [preview, setPreview] = useState(null); // last response from /plans/preview
  const [draft, setDraft] = useState(""); // student-editable copy of the preview text
  const [status, setStatus] = useState("idle"); // idle | generating | saving
  const [error, setError] = useState("");
  const [needsNewPreview, setNeedsNewPreview] = useState(false);
  const [notice, setNotice] = useState("");

  const goal = goals.find((g) => g._id === goalId);
  // The goal list was reloaded and its version no longer matches the preview.
  const goalChanged = preview && goal && goal.updatedAt !== preview.goalVersion;
  const visiblePlans = goalId ? plans.filter((p) => p.goalId?._id === goalId) : plans;

  // Changing the selected goal throws away any preview for the old goal.
  function selectGoal(id) {
    setGoalId(id);
    setPreview(null);
    setDraft("");
    setError("");
    setNotice("");
    setNeedsNewPreview(false);
  }

  async function generate() {
    setStatus("generating");
    setError("");
    setNotice("");
    setNeedsNewPreview(false);
    try {
      const data = await api("/plans/preview", "POST", { goalId });
      setPreview(data);
      setDraft(data.generatedPlan);
    } catch (err) {
      setError(err.message);
    } finally {
      setStatus("idle");
    }
  }

  async function save() {
    setStatus("saving");
    setError("");
    try {
      await api("/plans/confirm", "POST", {
        goalId,
        goalVersion: preview.goalVersion,
        generatedPlan: draft,
        previewId: preview.previewId,
      });
      setPreview(null);
      setDraft("");
      setNotice("Plan saved to your study plans.");
      await reload();
    } catch (err) {
      setError(err.message);
      if (err.status === 409) setNeedsNewPreview(true);
    } finally {
      setStatus("idle");
    }
  }

  async function removePlan(plan) {
    if (!confirm(`Delete "${plan.title}"?`)) return;
    try {
      await api(`/plans/${plan._id}`, "DELETE");
      await reload();
    } catch (err) {
      setError(err.message);
    }
  }

  const busy = status !== "idle";

  return (
    <>
      <h1>AI study plan</h1>
      <section className="panel">
        <label>
          Study goal
          <select value={goalId} onChange={(e) => selectGoal(e.target.value)} disabled={busy}>
            <option value="">Select a goal</option>
            {goals.map((g) => (
              <option key={g._id} value={g._id}>
                {g.subject} (due {g.deadline.slice(0, 10)})
              </option>
            ))}
          </select>
        </label>

        {goal && (
          <dl className="facts">
            <div><dt>Topics</dt><dd>{goal.topics.join(", ")}</dd></div>
            <div><dt>Deadline</dt><dd>{goal.deadline.slice(0, 10)}</dd></div>
            <div><dt>Hours per day</dt><dd>{goal.hoursPerDay}</dd></div>
            <div><dt>Proficiency</dt><dd>{goal.proficiency}</dd></div>
          </dl>
        )}

        <div className="actions">
          <button onClick={generate} disabled={!goalId || busy}>
            {status === "generating" ? "Generating…" : preview ? "Regenerate preview" : "Preview AI plan"}
          </button>
        </div>
        {status === "generating" && <p role="status">Asking Gemini for a plan. This can take up to a minute…</p>}
        {error && <p role="alert" className="error">{error}</p>}
        {notice && <p role="status" className="success">{notice}</p>}
      </section>

      {preview && (
        <section className="panel preview">
          <div className="preview-head">
            <h2>Preview (not saved yet)</h2>
            <span className="tag">{preview.days} day(s) · {preview.availableHours} h budget</span>
          </div>
          <p className="checks">
            Check: {preview.checks.plannedMinutes} of {preview.checks.budgetMinutes} min planned ·
            highest day labelled: Day {preview.checks.highestDay}
          </p>
          {preview.checks.warnings.map((w) => (
            <p key={w} className="warning">⚠ {w}</p>
          ))}
          {(goalChanged || needsNewPreview) && (
            <p className="warning">This goal changed after the preview. Regenerate before saving.</p>
          )}
          <label>
            Review and edit the draft before saving
            <textarea className="plan-text" value={draft} onChange={(e) => setDraft(e.target.value)} rows={18} />
          </label>
          <small>{draft.length.toLocaleString()} / 50,000 characters</small>
          <div className="actions">
            <button onClick={save} disabled={busy || !draft.trim()}>
              {status === "saving" ? "Saving…" : "Save plan"}
            </button>
            <button className="secondary" onClick={() => selectGoal(goalId)} disabled={busy}>
              Discard preview
            </button>
          </div>
        </section>
      )}

      <h2 className="section-title">Saved plans {goal ? `for ${goal.subject}` : ""}</h2>
      <div className="cards">
        {visiblePlans.map((p) => (
          <article key={p._id}>
            <span className="tag">{p.source === "ai" ? "AI draft · approved by student" : "Manual"}</span>
            <h2>{p.title}</h2>
            <small>Saved {new Date(p.createdAt).toLocaleString()}</small>
            <details>
              <summary>Show plan</summary>
              <pre className="plan-text">{p.generatedPlan}</pre>
            </details>
            <div className="actions">
              <button className="danger" onClick={() => removePlan(p)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
      {!visiblePlans.length && <p>No saved plans yet.</p>}
    </>
  );
}

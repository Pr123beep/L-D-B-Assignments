import React, { useEffect, useState } from "react";
import { api } from "../services/api.js";
import ProfileSelect from "../components/ProfileSelect.jsx";
import Feedback from "../components/Feedback.jsx";

// "1. What is X?" -> "What is X?"
const splitQuestions = (text) =>
  text.split("\n").map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);

export default function Practice({ profiles, profileId, setProfileId }) {
  const [count, setCount] = useState(5);
  const [sets, setSets] = useState([]); // saved practice sets for this profile, newest first
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState("conceptual");
  const [review, setReview] = useState(null); // latest saved review
  const [status, setStatus] = useState("idle"); // idle | generating | reviewing
  const [error, setError] = useState("");

  // Load this profile's saved question sets whenever the profile changes.
  useEffect(() => {
    setSets([]);
    setReview(null);
    setError("");
    if (!profileId) return;
    api(`/profiles/${profileId}/practice-sets`).then(setSets).catch((e) => setError(e.message));
  }, [profileId]);

  async function generate() {
    setStatus("generating");
    setError("");
    try {
      const saved = await api("/practice/generate", "POST", { profileId, questionCount: Number(count) });
      setSets((old) => [saved, ...old]);
    } catch (err) {
      setError(err.message);
    } finally {
      setStatus("idle");
    }
  }

  async function evaluate(e) {
    e.preventDefault();
    setStatus("reviewing");
    setError("");
    setReview(null);
    try {
      setReview(await api("/practice/review", "POST", { profileId, question, answer, rubric }));
    } catch (err) {
      setError(err.message);
    } finally {
      setStatus("idle");
    }
  }

  const busy = status !== "idle";
  const [latest, ...older] = sets;

  return (
    <>
      <h1>Practice</h1>
      <section className="panel">
        <div className="grid-form">
          <ProfileSelect profiles={profiles} profileId={profileId} setProfileId={setProfileId} disabled={busy} />
          <label>
            Number of questions (1–10)
            <input type="number" min="1" max="10" value={count} onChange={(e) => setCount(e.target.value)} />
          </label>
          <div className="actions">
            <button onClick={generate} disabled={!profileId || busy}>
              {status === "generating" ? "Generating…" : "Generate questions"}
            </button>
          </div>
        </div>
        {status === "generating" && <p role="status">The interviewer model is writing questions…</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </section>

      {latest && (
        <section className="panel">
          <h2>Latest question set · {latest.questionCount} question(s)</h2>
          <small>Saved {new Date(latest.createdAt).toLocaleString()}</small>
          <ol className="questions">
            {splitQuestions(latest.questionsText).map((q) => (
              <li key={q}>
                <span>{q}</span>
                <button className="secondary small" onClick={() => { setQuestion(q); setReview(null); }}>
                  Answer this
                </button>
              </li>
            ))}
          </ol>
          {older.length > 0 && (
            <details>
              <summary>{older.length} earlier set(s)</summary>
              {older.map((s) => (
                <pre key={s._id} className="feedback">{s.questionsText}</pre>
              ))}
            </details>
          )}
        </section>
      )}

      {profileId && (
        <section className="panel">
          <h2>Answer and get feedback</h2>
          <form onSubmit={evaluate}>
            <label>
              Question
              <textarea required rows={2} maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)} />
            </label>
            <label>
              Your answer
              <textarea required rows={6} maxLength={5000} value={answer} onChange={(e) => setAnswer(e.target.value)} />
            </label>
            <label className="inline">
              Rubric
              <select value={rubric} onChange={(e) => setRubric(e.target.value)}>
                <option value="conceptual">Conceptual interview</option>
                <option value="coding">Coding interview</option>
              </select>
            </label>
            <div className="actions">
              <button disabled={busy}>{status === "reviewing" ? "Evaluating…" : "Evaluate answer"}</button>
            </div>
          </form>
          {status === "reviewing" && <p role="status">The evaluator model is reviewing your answer…</p>}
        </section>
      )}

      {review && (
        <>
          <h2 className="section-title">Feedback (saved to your history)</h2>
          <Feedback review={review} showAnswer={false} />
        </>
      )}
    </>
  );
}

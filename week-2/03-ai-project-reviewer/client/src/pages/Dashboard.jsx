import React, { useEffect, useState } from "react";
import { api } from "../services/api.js";
import ReviewCard from "../components/ReviewCard.jsx";

export default function Dashboard({ submissions, reloadSubmissions }) {
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState(null); // the submission with its full rubric
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | generating | approving
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Select the first submission once the list arrives.
  useEffect(() => {
    if (!selectedId && submissions.length) setSelectedId(submissions[0]._id);
  }, [submissions, selectedId]);

  async function load(id) {
    const [submission, list] = await Promise.all([api(`/submissions/${id}`), api(`/submissions/${id}/reviews`)]);
    setDetail(submission);
    setReviews(list);
  }

  useEffect(() => {
    if (!selectedId) return;
    setStatus("loading");
    setError("");
    setNotice("");
    load(selectedId)
      .catch((e) => setError(e.message))
      .finally(() => setStatus("idle"));
  }, [selectedId]);

  async function generate() {
    setStatus("generating");
    setError("");
    setNotice("");
    try {
      await api(`/submissions/${selectedId}/reviews`, "POST");
      await Promise.all([load(selectedId), reloadSubmissions()]);
      setNotice("New AI draft saved. It is not visible to the student until you approve it.");
    } catch (err) {
      setError(err.message);
    } finally {
      setStatus("idle");
    }
  }

  async function approve(reviewId, finalFeedback) {
    if (!confirm("Approve and release this feedback? This cannot be undone.")) return;
    setStatus("approving");
    setError("");
    setNotice("");
    try {
      await api(`/reviews/${reviewId}/approve`, "PATCH", { finalFeedback });
      await Promise.all([load(selectedId), reloadSubmissions()]);
      setNotice("Feedback approved and released.");
    } catch (err) {
      setError(err.message);
    } finally {
      setStatus("idle");
    }
  }

  const busy = status !== "idle";
  const hasApproved = reviews.some((r) => r.status === "approved");

  return (
    <>
      <h1>Review dashboard</h1>
      <div className="split">
        <section className="list">
          {submissions.map((s) => (
            <button
              key={s._id}
              className={`submission ${s._id === selectedId ? "selected" : ""}`}
              onClick={() => setSelectedId(s._id)}
              disabled={busy}
            >
              <strong>{s.projectName}</strong>
              <span className={`badge ${s.status === "reviewed" ? "good" : "mid"}`}>{s.status}</span>
              <small>
                {s.rubricId?.title ?? "Rubric missing"} · {s.reviewCounts.drafts} draft(s), {s.reviewCounts.approved} approved
              </small>
            </button>
          ))}
          {!submissions.length && <p>No submissions yet.</p>}
        </section>

        <section>
          {detail && (
            <div className="panel">
              <div className="review-head">
                <h2>{detail.projectName}</h2>
                <span className={`badge ${detail.status === "reviewed" ? "good" : "mid"}`}>{detail.status}</span>
              </div>
              <p>
                Rubric: <strong>{detail.rubricId?.title}</strong>
              </p>
              <div className="chips">
                {detail.rubricId?.criteria.map((c) => (
                  <span key={c.name} className="tag" title={c.description}>{c.name}</span>
                ))}
              </div>
              <h3>Summary (student evidence)</h3>
              <p className="evidence">{detail.summary}</p>
              <h3>Code excerpt</h3>
              {detail.codeExcerpt.trim() ? (
                <pre className="code">{detail.codeExcerpt}</pre>
              ) : (
                <p className="note">No code excerpt submitted.</p>
              )}
              <div className="actions">
                <button onClick={generate} disabled={busy}>
                  {status === "generating" ? "Drafting…" : hasApproved ? "Generate comparison draft" : "Generate AI draft review"}
                </button>
              </div>
              {status === "generating" && <p role="status">Gemini is drafting rubric-based feedback…</p>}
              {error && <p role="alert" className="error">{error}</p>}
              {notice && <p role="status" className="success">{notice}</p>}
            </div>
          )}

          {reviews.map((r, i) => (
            <ReviewCard
              key={r._id}
              review={r}
              number={i + 1}
              canApprove={!hasApproved}
              busy={busy}
              onApprove={approve}
            />
          ))}
          {detail && !reviews.length && <p>No reviews yet for this submission.</p>}
        </section>
      </div>
    </>
  );
}

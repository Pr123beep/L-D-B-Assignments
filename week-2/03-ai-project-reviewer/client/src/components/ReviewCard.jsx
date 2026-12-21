import React, { useState } from "react";

// One review. A draft shows the AI text plus an editable final version; approving
// is an explicit instructor action. An approved review shows the released text.
export default function ReviewCard({ review, number, canApprove, busy, onApprove }) {
  const [finalText, setFinalText] = useState(review.draftFeedback);
  const approved = review.status === "approved";
  const edited = approved && review.finalFeedback !== review.draftFeedback;

  return (
    <article className={`review ${approved ? "approved" : "draft"}`}>
      <div className="review-head">
        <strong>Review #{number}</strong>
        {approved ? (
          <span className="badge good">Approved by instructor</span>
        ) : (
          <span className="badge mid">AI draft · not released</span>
        )}
        {edited && <span className="tag">edited before approval</span>}
        <small>
          {approved
            ? `Approved ${new Date(review.approvedAt).toLocaleString()}`
            : `Drafted ${new Date(review.createdAt).toLocaleString()}`}
        </small>
      </div>

      {review.warnings.map((w) => (
        <p key={w} className="warning">⚠ {w}</p>
      ))}

      {approved ? (
        <>
          <h3>Released feedback</h3>
          <pre className="feedback final">{review.finalFeedback}</pre>
          <details>
            <summary>Original AI draft (kept separately)</summary>
            <pre className="feedback">{review.draftFeedback}</pre>
          </details>
        </>
      ) : (
        <>
          <details open={!canApprove}>
            <summary>AI draft (read-only)</summary>
            <pre className="feedback">{review.draftFeedback}</pre>
          </details>
          {canApprove ? (
            <>
              <label>
                Final feedback: edit before approving
                <textarea rows={14} value={finalText} onChange={(e) => setFinalText(e.target.value)} />
              </label>
              <div className="actions">
                <button disabled={busy || !finalText.trim()} onClick={() => onApprove(review._id, finalText)}>
                  Approve and release
                </button>
              </div>
            </>
          ) : (
            <p className="note">Comparison draft: another review for this submission is already approved.</p>
          )}
        </>
      )}
    </article>
  );
}

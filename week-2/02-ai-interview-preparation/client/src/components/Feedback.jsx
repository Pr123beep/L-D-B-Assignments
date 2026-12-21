import React from "react";

const VERDICT_CLASS = { Correct: "good", "Partially correct": "mid", Incorrect: "bad" };

// One saved AnswerReview: verdict badge, rubric, the answer and the feedback text.
export default function Feedback({ review, showAnswer = true }) {
  return (
    <article className="review">
      <div className="review-head">
        <span className={`verdict ${VERDICT_CLASS[review.verdict] || ""}`}>{review.verdict || "No verdict line"}</span>
        <span className="tag">{review.rubric} rubric</span>
        {review.suspectedInstructions && <span className="tag flag">instructions in answer ignored</span>}
        <small>{new Date(review.createdAt).toLocaleString()}</small>
      </div>
      <h3>{review.question}</h3>
      {showAnswer && (
        <details>
          <summary>Your answer</summary>
          <p className="answer">{review.answer}</p>
        </details>
      )}
      <pre className="feedback">{review.feedback}</pre>
    </article>
  );
}

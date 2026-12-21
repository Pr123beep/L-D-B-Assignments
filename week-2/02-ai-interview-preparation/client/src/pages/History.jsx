import React, { useEffect, useState } from "react";
import { api } from "../services/api.js";
import ProfileSelect from "../components/ProfileSelect.jsx";
import Feedback from "../components/Feedback.jsx";

// Saved AnswerReview documents for one profile, loaded from MongoDB on every visit.
export default function History({ profiles, profileId, setProfileId }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setReviews([]);
    setError("");
    if (!profileId) return;
    setLoading(true);
    api(`/profiles/${profileId}/reviews`)
      .then(setReviews)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [profileId]);

  return (
    <>
      <h1>Feedback history</h1>
      <section className="panel">
        <ProfileSelect profiles={profiles} profileId={profileId} setProfileId={setProfileId} />
        {loading && <p role="status">Loading saved feedback…</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </section>
      {reviews.map((r) => (
        <Feedback key={r._id} review={r} />
      ))}
      {profileId && !loading && !reviews.length && <p>No saved feedback for this profile yet.</p>}
    </>
  );
}

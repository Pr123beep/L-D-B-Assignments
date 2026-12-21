import React from "react";

// Dropdown of saved profiles. The id is what gets sent to the API; the server
// loads the profile from MongoDB itself.
export default function ProfileSelect({ profiles, profileId, setProfileId, disabled }) {
  return (
    <label>
      Interview profile
      <select value={profileId} onChange={(e) => setProfileId(e.target.value)} disabled={disabled}>
        <option value="">Select a profile</option>
        {profiles.map((p) => (
          <option key={p._id} value={p._id}>
            {p.role} · {p.experienceLevel} · {p.topics.join(", ")}
          </option>
        ))}
      </select>
    </label>
  );
}

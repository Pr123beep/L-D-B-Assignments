// Small input checks shared by the controllers.

// A MongoDB ObjectId is exactly 24 hex characters.
export const isObjectId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

// Non-empty string after trimming, within a maximum length.
export const isText = (value, max) =>
  typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;

// Untrusted submission text goes inside <tag>...</tag> blocks in the prompt.
// Remove copies of those tags so the text cannot close its own block early.
export const asData = (text) =>
  text.replace(/<\/?\s*(project_name|submission_summary|code_excerpt)\s*>/gi, "[tag removed]");

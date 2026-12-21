// Small input checks shared by the controllers.

// A MongoDB ObjectId is exactly 24 hex characters.
export const isObjectId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

// Non-empty string after trimming, within a maximum length.
export const isText = (value, max) =>
  typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;

// Untrusted text is placed inside <tag>...</tag> blocks in prompts. Remove any
// copies of those tags from the text so it cannot "close" its block early.
export const asData = (text) => text.replace(/<\/?\s*(candidate_answer|question)\s*>/gi, "[tag removed]");

// Deterministic checks on the agent's answer, done in JavaScript after the run.

const URL_PATTERN = /https?:\/\/[^\s<>"'()[\]]+/g;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

function normalizeUrl(url) {
  return url.replace(TRAILING_PUNCTUATION, "").replace(/\/+$/, "").toLowerCase();
}

// Replaces any URL in the answer that did NOT come back from a real search.
// This enforces "do not fabricate links" in code instead of trusting the prompt.
export function removeUnverifiedUrls(text, retrievedUrls) {
  const allowed = new Set(retrievedUrls.map(normalizeUrl));
  const kept = [];
  const removed = [];

  const cleaned = text.replace(URL_PATTERN, (url) => {
    const trailing = url.match(TRAILING_PUNCTUATION)?.[0] ?? "";
    const cleanUrl = url.slice(0, url.length - trailing.length);
    if (allowed.has(normalizeUrl(cleanUrl))) {
      kept.push(cleanUrl);
      return url;
    }
    removed.push(cleanUrl);
    return `[link removed: not in search results]${trailing}`;
  });

  return { text: cleaned, kept, removed };
}

export const SEARCH_FAILURE_NOTE =
  "Note: live job-market search was unavailable for this request, so the plan below is general guidance only. It is not based on current job postings and has no sources.";

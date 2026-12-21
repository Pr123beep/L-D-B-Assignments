// Deterministic checks on a model draft (no Gemini, no MongoDB), shown to the instructor.

// Phrases where the reviewer claims to have run, tested or opened something.
const EXECUTION_CLAIM =
  /\b(I|we) (ran|executed|tested|ran the tests|cloned|opened|visited|checked out|installed)\b|\bafter running\b|\bwhen I ran\b/i;

export function checkDraft(draft, rubric) {
  const warnings = [];
  const text = draft.toLowerCase();
  const missing = rubric.criteria.filter((c) => !text.includes(c.name.toLowerCase()));
  if (missing.length) {
    warnings.push(`Draft does not mention criteria: ${missing.map((c) => c.name).join(", ")}`);
  }
  if (EXECUTION_CLAIM.test(draft)) {
    warnings.push("Draft may claim to have run or opened something; the model only saw the submitted text.");
  }
  return warnings;
}

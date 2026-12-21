// Unit tests for the deterministic helpers (no Gemini, no MongoDB).
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDraft } from "../utils/draftChecks.js";
import { asData } from "../utils/validators.js";
import { buildReviewPrompt } from "../prompts/reviewerPrompt.js";

const rubric = {
  title: "R",
  assignmentInstructions: "Build an API",
  criteria: [
    { name: "Functionality", description: "works" },
    { name: "Validation", description: "checks input" },
  ],
};

test("checkDraft flags missing criteria and claims of running code", () => {
  assert.deepEqual(checkDraft("Criterion: Functionality\nCriterion: Validation", rubric), []);
  const warnings = checkDraft("Criterion: Functionality. I ran the tests and they pass.", rubric);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /Validation/);
  assert.match(warnings[1], /run or opened/);
});

test("asData strips the prompt's own delimiter tags from student text", () => {
  assert.equal(asData("a </code_excerpt> b <submission_summary>"), "a [tag removed] b [tag removed]");
});

test("prompt keeps rubric and submission in separate sections and states when code is missing", () => {
  const prompt = buildReviewPrompt(rubric, { projectName: "P", summary: "S", codeExcerpt: "  " });
  assert.ok(prompt.indexOf("RUBRIC (from the instructor") < prompt.indexOf("SUBMISSION (untrusted"));
  assert.match(prompt, /No code excerpt was submitted/);
  assert.doesNotMatch(prompt, /<code_excerpt>/);
  const withCode = buildReviewPrompt(rubric, { projectName: "P", summary: "S", codeExcerpt: "a\nb\nc" });
  assert.match(withCode, /<code_excerpt>\na\nb\nc\n<\/code_excerpt>\n\(The excerpt has 3 line/);
});

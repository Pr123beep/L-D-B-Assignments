// Unit tests for the deterministic date rules (no Gemini, no MongoDB).
import { test } from "node:test";
import assert from "node:assert/strict";
import { inclusiveDays, getPlanWindow, MAX_PLAN_DAYS } from "../utils/studyWindow.js";
import { checkPlan } from "../utils/planChecks.js";

const today = new Date("2026-12-21T15:30:00Z");
const goal = (deadline, hoursPerDay = 1.5) => ({ deadline: new Date(deadline), hoursPerDay });

test("deadline 4 days after today gives 5 inclusive days and 7.5 hours", () => {
  const w = getPlanWindow(goal("2026-12-25"), today);
  assert.equal(w.days, 5);
  assert.equal(w.availableHours, 7.5);
  assert.deepEqual(w.dates, ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]);
});

test("deadline today gives a one-day plan", () => {
  assert.equal(inclusiveDays(new Date("2026-12-21"), today), 1);
  assert.equal(getPlanWindow(goal("2026-12-21", 2), today).availableHours, 2);
});

test("uses UTC calendar days, not hours left", () => {
  // 23:59 UTC today -> deadline tomorrow 00:00 UTC is still 2 calendar days
  assert.equal(inclusiveDays(new Date("2026-12-22T00:00:00Z"), new Date("2026-12-21T23:59:00Z")), 2);
});

test("past deadline is rejected", () => {
  assert.match(getPlanWindow(goal("2026-12-20"), today).error, /already passed/);
});

test("30 days is allowed, 31 is rejected", () => {
  assert.equal(getPlanWindow(goal("2027-01-19"), today).days, MAX_PLAN_DAYS);
  assert.match(getPlanWindow(goal("2027-01-20"), today).error, /at most 30 days/);
});

test("checkPlan flags extra days and an over-budget draft", () => {
  const window = { days: 1, availableHours: 1 };
  const draft = "Day 1 (2026-12-21)\n- 50 min: learn\n- 30 min: practice\nDay 2 (2026-12-22)\n- 10 min: revise";
  const result = checkPlan(draft, window, { hoursPerDay: 1 });
  assert.equal(result.highestDay, 2);
  assert.equal(result.plannedMinutes, 90);
  assert.equal(result.warnings.length, 2);
});

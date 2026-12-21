// Deterministic date rules for AI study plans.
// Pure functions with no Gemini or MongoDB, so they can be unit tested on their own.

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const MAX_PLAN_DAYS = 30;

// Timestamp of midnight UTC on the given date's calendar day.
export function utcDay(date) {
  const d = new Date(date);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// Calendar days from today to the deadline, counting both today and the deadline.
// Example: deadline 4 days after today -> 5 days.
export function inclusiveDays(deadline, today = new Date()) {
  return Math.round((utcDay(deadline) - utcDay(today)) / MS_PER_DAY) + 1;
}

// Returns { days, availableHours, dates } or { error } for a saved goal.
export function getPlanWindow(goal, today = new Date()) {
  if (Number.isNaN(new Date(goal.deadline).getTime())) {
    return { error: "The goal has no valid deadline" };
  }
  const days = inclusiveDays(goal.deadline, today);
  if (days < 1) {
    return { error: "The goal deadline has already passed. Update the deadline first." };
  }
  if (days > MAX_PLAN_DAYS) {
    return { error: `AI plans support at most ${MAX_PLAN_DAYS} days; this goal needs ${days}.` };
  }
  // Round to 2 decimals to avoid floating point noise (e.g. 5 x 1.5 = 7.5).
  const availableHours = Math.round(days * goal.hoursPerDay * 100) / 100;
  // ISO dates (YYYY-MM-DD) for Day 1..Day N, given to the model as fixed facts.
  const start = utcDay(today);
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(start + i * MS_PER_DAY).toISOString().slice(0, 10),
  );
  return { days, availableHours, dates };
}

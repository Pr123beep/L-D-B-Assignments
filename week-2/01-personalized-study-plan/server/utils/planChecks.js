// Pure functions (no Gemini, no MongoDB) so they can be unit tested.

// Deterministic checks on the model's text. A prompt can ask for "N days within
// the time limit" but cannot guarantee it, so JavaScript measures the draft and
// shows warnings to the student before they approve it.
export function checkPlan(planText, window, goal) {
  const dayNumbers = [...planText.matchAll(/\bDay\s+(\d{1,2})\b/gi)].map((m) => Number(m[1]));
  const highestDay = dayNumbers.length ? Math.max(...dayNumbers) : 0;

  // Sum the "- 40 min: ..." activity lines.
  const plannedMinutes = [...planText.matchAll(/^\s*-\s*(\d{1,3})\s*min/gim)].reduce(
    (sum, m) => sum + Number(m[1]),
    0,
  );
  const budgetMinutes = Math.round(window.availableHours * 60);

  const warnings = [];
  if (highestDay > window.days) {
    warnings.push(`The draft mentions Day ${highestDay}, but only ${window.days} day(s) are available.`);
  } else if (highestDay < window.days) {
    warnings.push(`The draft labels ${highestDay} of ${window.days} day(s).`);
  }
  if (plannedMinutes > budgetMinutes) {
    warnings.push(`The draft plans ${plannedMinutes} min, over the ${budgetMinutes} min budget.`);
  }
  if (plannedMinutes === 0) {
    warnings.push("No '- N min:' activity lines were found, so the time budget could not be checked.");
  }

  return { highestDay, plannedMinutes, budgetMinutes, minutesPerDay: Math.round(goal.hoursPerDay * 60), warnings };
}

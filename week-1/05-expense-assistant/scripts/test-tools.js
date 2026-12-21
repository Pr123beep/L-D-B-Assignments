// Checks the business functions and tools against the reference table, without AI.
// Run: npm run test:tools   (no API key needed)
import { getTotalExpenses, getCategoryExpenses, getExpenseBreakdown, getBudgetStatus } from "../src/expenseService.js";
import { starterExpenses } from "../src/expenseData.js";
import { categoryExpensesTool, budgetStatusTool, totalExpensesTool } from "../src/tools.js";

let failures = 0;
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}: ${JSON.stringify(actual)}${ok ? "" : `  (expected ${JSON.stringify(expected)})`}`);
  if (!ok) failures += 1;
}

console.log("1) Business functions vs the reference table");
check("total spent", getTotalExpenses().totalSpent, 13500);
const reference = { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 };
for (const [category, amount] of Object.entries(reference)) {
  check(`category ${category}`, getCategoryExpenses(category).totalSpent, amount);
}
check("category with spaces/capitals '  Food '", getCategoryExpenses("  Food ").totalSpent, 2200);
check("unknown category 'rent' -> found", getCategoryExpenses("rent").found, false);
check("highest category", getExpenseBreakdown().highestCategories, ["shopping"]);
check("lowest categories (tie)", getExpenseBreakdown().lowestCategories, ["travel", "utilities"]);
check("breakdown adds amounts (not counts)", getExpenseBreakdown().breakdown.map((r) => [r.category, r.totalSpent]), [
  ["shopping", 5500],
  ["food", 2200],
  ["entertainment", 2200],
  ["travel", 1800],
  ["utilities", 1800],
]);
check("remaining budget", getBudgetStatus().remainingBudget, 6500);
check("extra INR 8,000 exceeds by", getBudgetStatus(8000).exceedsBudgetBy, 1500);
check("extra INR 6,500 exactly fits", getBudgetStatus(6500).proposedAmountFitsBudget, true);
check("starter data unchanged (read-only tools do not mutate)", starterExpenses.length, 10);

console.log("\n2) Tools via tool.invoke()");
check("get_total_expenses", JSON.parse(await totalExpensesTool.invoke({})).totalSpent, 13500);
check("get_category_expenses food", JSON.parse(await categoryExpensesTool.invoke({ category: "food" })).totalSpent, 2200);
check("get_budget_status proposedAmount 8000", JSON.parse(await budgetStatusTool.invoke({ proposedAmount: 8000 })).exceedsBudgetBy, 1500);

for (const [label, toolToCall, badInput] of [
  ["category is a number", categoryExpensesTool, { category: 5 }],
  ["proposedAmount is negative", budgetStatusTool, { proposedAmount: -100 }],
  ["proposedAmount is a string", budgetStatusTool, { proposedAmount: "8000" }],
]) {
  try {
    await toolToCall.invoke(badInput);
    check(`Zod rejects: ${label}`, "accepted", "rejected");
  } catch {
    check(`Zod rejects: ${label}`, "rejected", "rejected");
  }
}

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;

// Deterministic business logic: plain JavaScript, no AI.
// The same data always gives the same numbers; Gemini never does the arithmetic.
import { expenses, monthlyBudget } from "./expenseData.js";

const sum = (list) => list.reduce((total, expense) => total + expense.amount, 0);
const normalize = (text) => text.trim().toLowerCase();

export function getCategories() {
  return [...new Set(expenses.map((expense) => expense.category))];
}

export function getTotalExpenses() {
  return { currency: "INR", totalSpent: sum(expenses), numberOfExpenses: expenses.length };
}

export function getCategoryExpenses(category) {
  const wanted = normalize(category);
  const matches = expenses.filter((expense) => expense.category === wanted);

  if (matches.length === 0) {
    return {
      found: false,
      category: wanted,
      message: `There are no recorded expenses in the category "${wanted}".`,
      recordedCategories: getCategories(),
    };
  }
  return { found: true, currency: "INR", category: wanted, totalSpent: sum(matches), numberOfExpenses: matches.length };
}

// Groups by category by ADDING amounts (not counting records), highest first.
export function getExpenseBreakdown() {
  const totals = {};
  for (const expense of expenses) {
    totals[expense.category] = (totals[expense.category] ?? 0) + expense.amount;
  }

  const total = sum(expenses);
  const breakdown = Object.entries(totals)
    .map(([category, amount]) => ({
      category,
      totalSpent: amount,
      shareOfSpendingPercent: Math.round((amount / total) * 1000) / 10,
    }))
    .sort((a, b) => b.totalSpent - a.totalSpent);

  // Several categories can tie, so the highest and lowest are lists.
  const highestAmount = breakdown[0].totalSpent;
  const lowestAmount = breakdown.at(-1).totalSpent;
  return {
    currency: "INR",
    totalSpent: total,
    breakdown,
    highestCategories: breakdown.filter((row) => row.totalSpent === highestAmount).map((row) => row.category),
    lowestCategories: breakdown.filter((row) => row.totalSpent === lowestAmount).map((row) => row.category),
  };
}

// Budget status. The optional proposedAmount answers "can I spend X more?"
// with exact arithmetic done here instead of by the model.
export function getBudgetStatus(proposedAmount) {
  const totalSpent = sum(expenses);
  const remaining = monthlyBudget - totalSpent;
  const status = {
    currency: "INR",
    monthlyBudget,
    totalSpent,
    remainingBudget: remaining,
    percentOfBudgetUsed: Math.round((totalSpent / monthlyBudget) * 1000) / 10,
  };

  if (proposedAmount !== undefined) {
    const remainingAfter = remaining - proposedAmount;
    status.proposedAmount = proposedAmount;
    status.remainingAfterProposedAmount = remainingAfter;
    status.proposedAmountFitsBudget = remainingAfter >= 0;
    status.exceedsBudgetBy = remainingAfter < 0 ? -remainingAfter : 0;
  }
  return status;
}

// BONUS: adds an expense to the in-memory list. The caller (server) must only
// make this available after the user explicitly authorised changes.
export function addExpense(category, amount) {
  const newExpense = {
    id: Math.max(...expenses.map((expense) => expense.id)) + 1,
    category: normalize(category),
    amount,
  };
  expenses.push(newExpense);
  return { added: newExpense, newTotalSpent: sum(expenses), note: "Stored in memory only; resets when the server restarts." };
}

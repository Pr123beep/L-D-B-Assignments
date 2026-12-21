// Each business function is wrapped as its own LangChain tool with a Zod schema.
import { tool } from "langchain";
import * as z from "zod";
import {
  getTotalExpenses,
  getCategoryExpenses,
  getExpenseBreakdown,
  getBudgetStatus,
  getCategories,
  addExpense,
} from "./expenseService.js";

// Logs every real execution, then returns the result as JSON text for the model.
function run(name, args, result) {
  console.log(`  [tool executed] ${name}(${JSON.stringify(args)}) -> ${JSON.stringify(result)}`);
  return JSON.stringify(result);
}

export const totalExpensesTool = tool(
  async () => run("get_total_expenses", {}, getTotalExpenses()),
  {
    name: "get_total_expenses",
    description: "Returns the total amount spent this month (INR) across all expenses.",
    schema: z.object({}), // no arguments
  }
);

export const categoryExpensesTool = tool(
  async ({ category }) => run("get_category_expenses", { category }, getCategoryExpenses(category)),
  {
    name: "get_category_expenses",
    description: `Returns how much was spent (INR) in ONE category, or found: false if there are no records for it. Recorded categories: ${getCategories().join(", ")}.`,
    schema: z.object({
      category: z.string().trim().min(1).max(50).describe("Expense category name, e.g. food"),
    }),
  }
);

export const expenseBreakdownTool = tool(
  async () => run("get_expense_breakdown", {}, getExpenseBreakdown()),
  {
    name: "get_expense_breakdown",
    description:
      "Returns spending grouped by category (INR, highest first, with share of total), plus the highest and lowest categories. Use it for comparisons and for grounded saving suggestions.",
    schema: z.object({}),
  }
);

export const budgetStatusTool = tool(
  async ({ proposedAmount }) =>
    run("get_budget_status", proposedAmount === undefined ? {} : { proposedAmount }, getBudgetStatus(proposedAmount)),
  {
    name: "get_budget_status",
    description:
      "Returns the monthly budget, total spent and remaining balance (INR). Pass proposedAmount to check whether an extra purchase fits: it returns the balance after the purchase and by how much the budget would be exceeded.",
    schema: z.object({
      proposedAmount: z
        .number()
        .positive()
        .max(10_000_000)
        .optional()
        .describe("Optional extra amount in INR the user is thinking of spending"),
    }),
  }
);

export const readOnlyTools = [totalExpensesTool, categoryExpensesTool, expenseBreakdownTool, budgetStatusTool];

// BONUS tool: changes data, so it is only given to the agent when the request
// explicitly authorises changes (checked in server.js, not left to the model).
export const addExpenseTool = tool(
  async ({ category, amount }) => run("add_expense", { category, amount }, addExpense(category, amount)),
  {
    name: "add_expense",
    description:
      "Adds ONE new expense to this month's in-memory records. Only use it when the user explicitly asks to add or record an expense with a category and an amount.",
    schema: z.object({
      category: z.string().trim().min(1).max(50).describe("Expense category, e.g. food"),
      amount: z.number().positive().max(10_000_000).describe("Positive amount in INR"),
    }),
  }
);

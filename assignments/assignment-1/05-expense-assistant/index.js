import { z } from "zod";
import { invokeAgent, loggedTool, makeAgent, requireToolResult } from "../src/agents.js";
import { chatBody, endpoint, text } from "../src/http.js";
import { budgetStatus, categoryExpenses, expenseBreakdown, sumExpenses } from "./ledger.js";

const instructions = `
Answer questions about one simulated month in INR. Retrieve the relevant tool
results before giving any figures. Call multiple tools when the question needs
multiple facts. Use the breakdown for largest categories or suggestions. Use
get_budget_status with proposedAmount whenever the user asks whether a proposed
purchase fits; use its computed values verbatim. Never estimate or recalculate
figures yourself. An unknown category has no recorded entries. Offer concrete
suggestions grounded in the breakdown without promising savings or making
assumptions about the user's obligations. The tools cannot change spending.
`;

export function expenseTools(log) {
  return [
    {
      name: "get_total_expenses",
      description: "Return total spending this month in INR.",
      schema: z.object({}),
      run: () => ({ total: sumExpenses(), currency: "INR" })
    },
    {
      name: "get_category_expenses",
      description: "Return total spending for one category, or report an unknown category.",
      schema: z.object({ category: text(80) }),
      run: ({ category }) => categoryExpenses(category)
    },
    {
      name: "get_expense_breakdown",
      description: "Return all categories by descending spend for comparisons and savings suggestions.",
      schema: z.object({}),
      run: expenseBreakdown
    },
    {
      name: "get_budget_status",
      description: "Return the budget, spending and remaining balance. Supply proposedAmount to get the hypothetical balance and shortfall, in INR.",
      schema: z.object({ proposedAmount: z.number().min(0).max(1e9).optional() }),
      run: ({ proposedAmount }) => budgetStatus(proposedAmount)
    }
  ].map((definition) => loggedTool({ ...definition, log }));
}

export function expensesChat({ chatModel, log }) {
  const agent = makeAgent({ model: chatModel, tools: expenseTools(log), instructions });
  return endpoint(chatBody, async ({ prompt }, signal) => {
    const { answer, toolMessages } = await invokeAgent(agent, prompt, signal);
    requireToolResult(toolMessages);
    return answer;
  });
}

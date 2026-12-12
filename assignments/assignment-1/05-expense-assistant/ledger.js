const expenses = [
  { category: "food", amount: 450 },
  { category: "travel", amount: 1200 },
  { category: "shopping", amount: 2500 },
  { category: "food", amount: 800 },
  { category: "entertainment", amount: 1500 },
  { category: "travel", amount: 600 },
  { category: "food", amount: 950 },
  { category: "shopping", amount: 3000 },
  { category: "utilities", amount: 1800 },
  { category: "entertainment", amount: 700 }
];
const monthlyBudget = 20000;
const currency = "INR";

export function sumExpenses(entries = expenses) {
  return entries.reduce((total, { amount }) => total + amount, 0);
}

export function categoryExpenses(category) {
  const normalized = category.trim().toLowerCase();
  const matched = expenses.filter((expense) => expense.category === normalized);
  if (!matched.length) return { status: "not_found", currency };
  return { category: normalized, total: sumExpenses(matched), currency };
}

export function expenseBreakdown() {
  const amounts = new Map();
  for (const { category, amount } of expenses) {
    amounts.set(category, (amounts.get(category) ?? 0) + amount);
  }
  const categories = Array.from(amounts, ([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
  return { currency, categories };
}

export function budgetStatus(proposedAmount, total = sumExpenses(), budget = monthlyBudget) {
  const remaining = budget - total;
  const status = { currency, budget, total, remaining };
  if (proposedAmount === undefined) return status;

  const balanceInPaise = remaining * 100 - Math.round(proposedAmount * 100);
  return {
    ...status,
    proposedAmount,
    withinBudget: balanceInPaise >= 0,
    balanceAfterPurchase: balanceInPaise / 100,
    shortfall: Math.max(0, -balanceInPaise) / 100
  };
}

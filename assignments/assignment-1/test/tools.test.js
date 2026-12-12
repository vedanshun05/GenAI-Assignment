import assert from "node:assert/strict";
import { test } from "node:test";
import { lookupPolicy } from "../04-university-helpdesk/policies.js";
import { expenseTools } from "../05-expense-assistant/index.js";
import { budgetStatus, sumExpenses } from "../05-expense-assistant/ledger.js";
import { catalogueTools } from "../06-shopping-advisor/index.js";
import { priceBundle } from "../06-shopping-advisor/catalogue.js";

test("policy lookup normalizes topics and handles absent data", () => {
  assert.match(lookupPolicy("  LIBRARY ").information, /8 AM to 10 PM/);
  assert.deepEqual(lookupPolicy("housing"), { status: "not_found" });
  assert.deepEqual(lookupPolicy("constructor"), { status: "not_found" });
});

test("expense tools reproduce the ledger and reject invalid input", async () => {
  const [total, category, breakdown, budget] = expenseTools(() => {});
  assert.deepEqual(await total.invoke({}), { total: 13500, currency: "INR" });
  assert.deepEqual(await category.invoke({ category: " Food " }), { category: "food", total: 2200, currency: "INR" });
  assert.equal((await category.invoke({ category: "rent" })).status, "not_found");
  assert.deepEqual((await breakdown.invoke({})).categories, [
    { category: "shopping", total: 5500 },
    { category: "food", total: 2200 },
    { category: "entertainment", total: 2200 },
    { category: "travel", total: 1800 },
    { category: "utilities", total: 1800 }
  ]);
  assert.equal((await budget.invoke({})).remaining, 6500);
  assert.equal((await budget.invoke({ proposedAmount: 8000 })).shortfall, 1500);
  assert.equal((await budget.invoke({ proposedAmount: 6500.01 })).shortfall, 0.01);
  await assert.rejects(budget.invoke({ proposedAmount: -1 }));
  assert.equal(sumExpenses([]), 0);
  assert.equal(budgetStatus(undefined, 150, 100).remaining, -50);
});

test("catalogue tools handle an inclusive price cap, RAM, and inventory", async () => {
  const [search, filter, stock, bundle] = catalogueTools(() => {});
  assert.equal((await search.invoke({ productName: "  macbook   AIR" })).product.price, 90000);
  assert.equal((await search.invoke({ productName: "tablet" })).status, "not_found");
  const laptops = await filter.invoke({ category: "laptops", maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(laptops.products.map(({ name, stock }) => [name, stock]), [
    ["ASUS Vivobook", 5], ["Dell Inspiron", 0]
  ]);
  assert.deepEqual((await filter.invoke({ category: "accessories", minRamGB: 8 })).products, []);
  assert.deepEqual(await stock.invoke({ productName: "Inspiron" }), {
    status: "ok", name: "Dell Inspiron", stock: 0, available: false
  });
  await assert.rejects(filter.invoke({ category: "laptop", maxPrice: -1 }));
  await assert.rejects(filter.invoke({ category: "laptop", minRamGB: 1.1 }));
  const verified = await bundle.invoke({ productNames: ["ASUS Vivobook", "Logitech Mouse"], budget: 56500 });
  assert.equal(verified.total, 56500);
  assert.equal(verified.withinBudget, true);
  assert.equal(priceBundle(["Dell Inspiron"], 90000).status, "insufficient_stock");
});

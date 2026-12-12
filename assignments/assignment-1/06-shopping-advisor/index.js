import { z } from "zod";
import { invokeAgent, loggedTool, makeAgent } from "../src/agents.js";
import { chatBody, endpoint, text } from "../src/http.js";
import { citeSearch } from "../src/search.js";
import { checkStock, filterProducts, priceBundle, searchProduct } from "./catalogue.js";

const instructions = `
Help users shop from a fictional store. Get store prices, specifications and
availability from catalogue tools. Use filter_products for constraints and
include all matches when asked for a list, with the stock status of each.
Only recommend in-stock products as immediately purchasable. For bundles,
find each item and verify the combination with price_bundle before suggesting it.

Use search_web only for explicit external comparisons or current market
research. A store versus online comparison needs both catalogue and web
evidence. Quote external prices only when present in the evidence and name the
source of each quoted offer. Distinguish store INR prices from external
advertised prices and note uncertain availability or currency. Compare like-for-like only with verified
matching identifiers and configurations. State when the catalogue has only a
product family name. Don't use web results to infer store stock. If search
evidence is poor, disclose the gap. Refer to sources by title; the server adds
retrieved links. General educational questions unrelated to products can be
answered directly without any tool.
`;

export function catalogueTools(log) {
  const productInput = z.object({ productName: text(120) });
  return [
    {
      name: "search_product",
      description: "Look up the store item by product name, including its INR price, stock and specifications.",
      schema: productInput,
      run: ({ productName }) => searchProduct(productName)
    },
    {
      name: "filter_products",
      description: "Find store products by category (laptop or accessories) with optional inclusive INR maximum price and minimum RAM in GB. Includes out-of-stock matches.",
      schema: z.object({
        category: text(80),
        maxPrice: z.number().min(0).max(1e9).optional(),
        minRamGB: z.number().int().min(1).max(1024).optional()
      }),
      run: filterProducts
    },
    {
      name: "check_stock",
      description: "Check available quantity for a product by name.",
      schema: productInput,
      run: ({ productName }) => checkStock(productName)
    },
    {
      name: "price_bundle",
      description: "Calculate a bundle total in INR and check stock and the inclusive total budget. Repeat a product name for multiple units.",
      schema: z.object({ productNames: z.array(text(120)).min(1).max(12), budget: z.number().min(0).max(1e9) }),
      run: ({ productNames, budget }) => priceBundle(productNames, budget)
    }
  ].map((definition) => loggedTool({ ...definition, log }));
}

export function shoppingChat({ chatModel, log, searchTool }) {
  const agent = makeAgent({
    model: chatModel,
    tools: [...catalogueTools(log), searchTool],
    instructions
  });
  return endpoint(chatBody, async ({ prompt }, signal) => citeSearch(await invokeAgent(agent, prompt, signal)));
}

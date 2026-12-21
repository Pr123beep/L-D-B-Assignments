// Internal store tools: custom JavaScript functions wrapped with tool() and Zod.
import { tool } from "langchain";
import * as z from "zod";
import { searchProduct, filterProducts, checkStock, calculateBundlePrice, categories } from "./catalog.js";

// Logs every real execution, then returns the result as JSON text for the model.
function run(name, args, result) {
  console.log(`  [tool executed] ${name}(${JSON.stringify(args)}) -> ${JSON.stringify(result)}`);
  return JSON.stringify(result);
}

const productNameSchema = z.string().trim().min(1).max(100).describe("Product name, e.g. ASUS Vivobook");

export const searchProductTool = tool(async ({ productName }) => run("search_product", { productName }, searchProduct(productName)), {
  name: "search_product",
  description: "Looks up ONE product in OUR store by name and returns its store price (INR), category, RAM and stock.",
  schema: z.object({ productName: productNameSchema }),
});

export const filterProductsTool = tool(
  async ({ category, maxPrice, minRamGB }) =>
    run("filter_products", { category, maxPrice, minRamGB }, filterProducts({ category, maxPrice, minRamGB })),
  {
    name: "filter_products",
    description: `Lists OUR store's products in a category, optionally within a maximum price (inclusive, INR) and with a minimum RAM in GB. Results include stock and availability. Categories: ${categories.join(", ")}.`,
    schema: z.object({
      category: z.string().trim().min(1).max(50).describe(`Product category: ${categories.join(" or ")}`),
      maxPrice: z.number().nonnegative().max(10_000_000).optional().describe("Maximum price in INR, inclusive"),
      minRamGB: z.number().int().positive().max(256).optional().describe("Minimum RAM in GB, e.g. 16"),
    }),
  }
);

export const checkStockTool = tool(async ({ productName }) => run("check_stock", { productName }, checkStock(productName)), {
  name: "check_stock",
  description: "Checks whether ONE product in OUR store is available to buy right now (stock count and availability).",
  schema: z.object({ productName: productNameSchema }),
});

// BONUS tool: exact combined price of selected products and a budget check.
export const bundlePriceTool = tool(
  async ({ items, budget }) => run("calculate_bundle_price", { items, budget }, calculateBundlePrice(items, budget)),
  {
    name: "calculate_bundle_price",
    description:
      "Calculates the exact combined store price (INR) of selected products and quantities, checks stock for each, and compares with an optional budget (inclusive). Use it instead of adding prices yourself.",
    schema: z.object({
      items: z
        .array(
          z.object({
            productName: productNameSchema,
            quantity: z.number().int().positive().max(100).default(1).describe("How many units"),
          })
        )
        .min(1)
        .max(10),
      budget: z.number().nonnegative().max(10_000_000).optional().describe("Budget in INR, inclusive"),
    }),
  }
);

export const storeTools = [searchProductTool, filterProductsTool, checkStockTool, bundlePriceTool];

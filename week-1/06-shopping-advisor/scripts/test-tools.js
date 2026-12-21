// Checks the store business rules and custom tools without any AI.
// Run: npm run test:tools   (no API keys needed)
import { searchProduct, checkStock, filterProducts, calculateBundlePrice, ramInGB, products } from "../src/catalog.js";
import { searchProductTool, filterProductsTool, bundlePriceTool } from "../src/storeTools.js";

let failures = 0;
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}: ${JSON.stringify(actual)}${ok ? "" : `  (expected ${JSON.stringify(expected)})`}`);
  if (!ok) failures += 1;
}
const names = (result) => result.products.map((product) => product.name);

console.log("1) Business functions");
check("existing product price (MacBook Air)", searchProduct("MacBook Air").product.priceINR, 90000);
check("name is case/space-insensitive ('  asus vivobook ')", searchProduct("  asus vivobook ").product.name, "ASUS Vivobook");
check("partial name ('Mac') finds MacBook Air", searchProduct("Mac").product.name, "MacBook Air");
check("unknown product (HP Pavilion)", searchProduct("HP Pavilion").found, false);
check("zero stock (Dell Inspiron)", checkStock("Dell Inspiron").availability, "out of stock");
check("in stock (ASUS Vivobook)", checkStock("ASUS Vivobook").purchasableNow, true);
check("RAM text '16GB' -> 16", ramInGB(products[1]), 16);
check("accessory without RAM -> null", ramInGB(products[4]), null);
check("laptops <= 60000 (price equal to budget included)", names(filterProducts({ category: "laptop", maxPrice: 60000 })), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
check("laptops <= 60000 with >= 16GB", names(filterProducts({ category: "laptop", maxPrice: 60000, minRamGB: 16 })), ["ASUS Vivobook", "Dell Inspiron"]);
check("...and the Dell is flagged out of stock", filterProducts({ category: "laptop", maxPrice: 60000, minRamGB: 16 }).products[1].availability, "out of stock");
check("unavailable RAM requirement (32GB)", filterProducts({ category: "laptop", minRamGB: 32 }).count, 0);
check("accessories cannot meet a RAM filter", filterProducts({ category: "accessories", minRamGB: 8 }).count, 0);
check("category alias 'Laptops'", filterProducts({ category: "Laptops", maxPrice: 50000 }).count, 1);
check("unknown category", filterProducts({ category: "phones" }).found, false);
check(
  "bundle Lenovo + mouse + keyboard within 60000",
  (({ totalINR, withinBudget }) => ({ totalINR, withinBudget }))(
    calculateBundlePrice([{ productName: "Lenovo IdeaPad", quantity: 1 }, { productName: "Logitech Mouse", quantity: 1 }, { productName: "Mechanical Keyboard", quantity: 1 }], 60000)
  ),
  { totalINR: 50000, withinBudget: true }
);
check(
  "bundle ASUS + mouse + keyboard = exactly 60000 (inclusive)",
  calculateBundlePrice([{ productName: "ASUS Vivobook", quantity: 1 }, { productName: "Logitech Mouse", quantity: 1 }, { productName: "Mechanical Keyboard", quantity: 1 }], 60000).withinBudget,
  true
);
check("bundle with unknown product", calculateBundlePrice([{ productName: "iPad", quantity: 1 }]).ok, false);

console.log("\n2) Tools via tool.invoke()");
check("search_product tool", JSON.parse(await searchProductTool.invoke({ productName: "MacBook Air" })).product.priceINR, 90000);
check("filter_products tool", JSON.parse(await filterProductsTool.invoke({ category: "laptop", maxPrice: 60000 })).count, 3);
check("calculate_bundle_price tool (quantity defaults to 1)", JSON.parse(await bundlePriceTool.invoke({ items: [{ productName: "Logitech Mouse" }] })).totalINR, 1500);

for (const [label, toolToCall, badInput] of [
  ["maxPrice is negative", filterProductsTool, { category: "laptop", maxPrice: -1 }],
  ["minRamGB is 0", filterProductsTool, { category: "laptop", minRamGB: 0 }],
  ["productName is blank", searchProductTool, { productName: "  " }],
  ["bundle with no items", bundlePriceTool, { items: [] }],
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

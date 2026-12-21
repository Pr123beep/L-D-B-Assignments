// Fictional store catalogue from the assignment brief (prices and stock in INR).
// Internal store facts come ONLY from here, never from web search.
export const products = Object.freeze(
  [
    { id: 1, name: "Lenovo IdeaPad", category: "laptop", price: 45000, stock: 8, ram: "8GB" },
    { id: 2, name: "ASUS Vivobook", category: "laptop", price: 55000, stock: 5, ram: "16GB" },
    { id: 3, name: "MacBook Air", category: "laptop", price: 90000, stock: 3, ram: "16GB" },
    { id: 4, name: "Dell Inspiron", category: "laptop", price: 60000, stock: 0, ram: "16GB" },
    { id: 5, name: "Logitech Mouse", category: "accessories", price: 1500, stock: 20 },
    { id: 6, name: "Mechanical Keyboard", category: "accessories", price: 3500, stock: 12 },
  ].map((product) => Object.freeze(product))
);

export const categories = [...new Set(products.map((product) => product.category))];

const normalize = (text) => text.trim().toLowerCase().replace(/\s+/g, " ");
const categoryAliases = { laptops: "laptop", notebook: "laptop", accessory: "accessories" };

// RAM is stored as text like "16GB"; convert it to a number (16) for comparisons.
// Products without a RAM field (accessories) return null.
export function ramInGB(product) {
  const match = product.ram?.match(/(\d+)\s*GB/i);
  return match ? Number(match[1]) : null;
}

// What the tools return for a product: store facts plus a clear availability flag.
function describe(product) {
  return {
    name: product.name,
    category: product.category,
    priceINR: product.price,
    ram: product.ram ?? "not applicable",
    stock: product.stock,
    availability: product.stock > 0 ? "in stock" : "out of stock",
  };
}

// Finds products by name: exact (case/space-insensitive) first, then partial matches.
function findByName(productName) {
  const wanted = normalize(productName);
  const exact = products.filter((product) => normalize(product.name) === wanted);
  if (exact.length > 0) return exact;
  return products.filter(
    (product) => normalize(product.name).includes(wanted) || wanted.includes(normalize(product.name))
  );
}

export function searchProduct(productName) {
  const matches = findByName(productName);
  if (matches.length === 0) {
    return { found: false, message: `No product named "${productName.trim()}" in the store catalogue.` };
  }
  if (matches.length > 1) {
    return { found: true, ambiguous: true, message: "Several products match; ask which one.", matches: matches.map(describe) };
  }
  return { found: true, product: describe(matches[0]) };
}

export function checkStock(productName) {
  const result = searchProduct(productName);
  if (!result.found || result.ambiguous) return result;
  const { name, stock, availability } = result.product;
  return { found: true, name, stock, availability, purchasableNow: stock > 0 };
}

// Filters in JavaScript. maxPrice is INCLUSIVE; out-of-stock products are still
// returned (with availability) so the agent can mention them without recommending them.
export function filterProducts({ category, maxPrice, minRamGB }) {
  const wanted = categoryAliases[normalize(category)] ?? normalize(category);
  if (!categories.includes(wanted)) {
    return { found: false, message: `Unknown category "${category.trim()}".`, availableCategories: categories };
  }

  const matches = products.filter((product) => {
    if (product.category !== wanted) return false;
    if (maxPrice !== undefined && product.price > maxPrice) return false;
    if (minRamGB !== undefined) {
      const ram = ramInGB(product);
      if (ram === null || ram < minRamGB) return false; // no RAM info = cannot meet a RAM requirement
    }
    return true;
  });

  return {
    found: matches.length > 0,
    filters: { category: wanted, maxPriceINR: maxPrice ?? "none", minRamGB: minRamGB ?? "none" },
    count: matches.length,
    products: matches.map(describe),
  };
}

// BONUS: exact total for several products (with quantities) and a budget check.
export function calculateBundlePrice(items, budget) {
  const lines = [];
  const problems = [];

  for (const { productName, quantity } of items) {
    const matches = findByName(productName);
    if (matches.length !== 1) {
      problems.push(matches.length === 0 ? `"${productName}" is not in the catalogue` : `"${productName}" matches several products`);
      continue;
    }
    const product = matches[0];
    lines.push({
      name: product.name,
      unitPriceINR: product.price,
      quantity,
      lineTotalINR: product.price * quantity,
      enoughStock: product.stock >= quantity,
    });
  }

  if (problems.length > 0) return { ok: false, problems };

  const totalINR = lines.reduce((total, line) => total + line.lineTotalINR, 0);
  const result = { ok: true, items: lines, totalINR, allItemsInStock: lines.every((line) => line.enoughStock) };
  if (budget !== undefined) {
    result.budgetINR = budget;
    result.withinBudget = totalINR <= budget; // inclusive, like maxPrice
    result.differenceINR = budget - totalINR; // negative = over budget
  }
  return result;
}

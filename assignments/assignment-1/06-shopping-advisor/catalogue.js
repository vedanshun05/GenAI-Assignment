const products = [
  { id: 1, name: "Lenovo IdeaPad", category: "laptop", price: 45000, stock: 8, ram: "8GB" },
  { id: 2, name: "ASUS Vivobook", category: "laptop", price: 55000, stock: 5, ram: "16GB" },
  { id: 3, name: "MacBook Air", category: "laptop", price: 90000, stock: 3, ram: "16GB" },
  { id: 4, name: "Dell Inspiron", category: "laptop", price: 60000, stock: 0, ram: "16GB" },
  { id: 5, name: "Logitech Mouse", category: "accessories", price: 1500, stock: 20 },
  { id: 6, name: "Mechanical Keyboard", category: "accessories", price: 3500, stock: 12 }
];
const currency = "INR";
const normalize = (value) => value.toLowerCase().trim().replace(/\s+/g, " ");

export function searchProduct(productName) {
  const query = normalize(productName);
  const exact = products.find(({ name }) => normalize(name) === query);
  if (exact) return { status: "ok", currency, product: exact };
  const matching = products.filter(({ name }) => ` ${normalize(name)} `.includes(` ${query} `));
  if (matching.length === 1) return { status: "ok", currency, product: matching[0] };
  if (matching.length > 1) return { status: "ambiguous", candidates: matching.map(({ name }) => name) };
  return { status: "not_found" };
}

export function filterProducts({ category, maxPrice, minRamGB }) {
  const categories = { laptop: "laptop", laptops: "laptop", accessory: "accessories", accessories: "accessories" };
  const query = normalize(category);
  if (!Object.hasOwn(categories, query)) return { status: "not_found", products: [] };
  const matching = products.filter((product) =>
    product.category === categories[query] &&
    (maxPrice === undefined || product.price <= maxPrice) &&
    (minRamGB === undefined || (product.ram && Number.parseInt(product.ram, 10) >= minRamGB))
  );
  return { status: matching.length ? "ok" : "empty", currency, products: matching };
}

export function checkStock(productName) {
  const result = searchProduct(productName);
  if (result.status !== "ok") return result;
  const { name, stock } = result.product;
  return { status: "ok", name, stock, available: stock > 0 };
}

export function priceBundle(productNames, budget) {
  const items = new Map();
  for (const name of productNames) {
    const result = searchProduct(name);
    if (result.status !== "ok") return { ...result, requestedName: name };
    const product = result.product;
    const quantity = (items.get(product.id)?.quantity ?? 0) + 1;
    if (quantity > product.stock) return { status: "insufficient_stock", name: product.name, stock: product.stock };
    items.set(product.id, { name: product.name, price: product.price, quantity });
  }
  const total = Array.from(items.values()).reduce((sum, { price, quantity }) => sum + price * quantity, 0);
  return { status: "ok", currency, budget, total, withinBudget: total <= budget };
}

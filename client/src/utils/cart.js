const STORAGE_KEY = "nuurmart_cart_v1";

export function makeCartKey(productId, variantId = "") {
  return String(productId) + ":" + String(variantId || "base");
}

export function loadCart() {
  try {
    const items = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    if (!Array.isArray(items)) return [];

    const result = new Map();

    for (const item of items.slice(0, 200)) {
      if (!item || typeof item.name !== "string" || !item._id) continue;

      if (!import.meta.env?.DEV &&
          (item.demo || !/^[a-f0-9]{24}$/i.test(String(item._id)))) {
        continue;
      }

      if (
        !Number.isInteger(item.stock) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.stock < item.quantity ||
        !Number.isFinite(item.regularPrice) ||
        item.regularPrice < 0 ||
        (item.salePrice != null &&
          (!Number.isFinite(item.salePrice) || item.salePrice < 0))
      ) continue;

      const cartKey = makeCartKey(item._id, item.variantId);

      result.set(cartKey, {...item, cartKey});
    }

    return Array.from(result.values());

  } catch {
    return [];
  }
}

export function saveCart(cart) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Shopping remains available when storage is blocked.
  }
}

export function addCartItem(cart, product, quantity = 1, variantId = "") {

  if (!product?._id || !Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Invalid quantity or product");
  }

  const variants = product.variants || [];

  const variant = variants.find(
    item => String(item._id) === String(variantId)
  );

  if (variants.length && !variant) {
    throw new Error("Please select a variation");
  }

  if (!variants.length && variantId) {
    throw new Error("Invalid product variation");
  }

  const selected = variant || product;
  const stock = Number(selected.stock);
  const regularPrice = Number(selected.regularPrice);
  const salePrice = selected.salePrice == null
    ? null
    : Number(selected.salePrice);

  if (
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isFinite(regularPrice) ||
    regularPrice < 0 ||
    (salePrice !== null &&
      (!Number.isFinite(salePrice) ||
        salePrice < 0 ||
        salePrice > regularPrice))
  ) throw new Error("Invalid product information");

  const cartKey = makeCartKey(product._id, variant?._id);

  const old = cart.find(item => item.cartKey === cartKey);
  const nextQuantity = (old?.quantity || 0) + quantity;

  if (nextQuantity > stock) {
    throw new Error("Available stock limit reached");
  }

  const item = {
    _id: product._id,
    cartKey,
    variantId: variant?._id || "",
    variantName: variant?.name || "",
    sku: variant?.sku || product.sku || "",
    name: product.name,
    slug: product.slug,
    mainImage: product.mainImage || "",
    images: product.images || [],
    icon: typeof product.icon === "string" ? product.icon : "",
    demo: Boolean(product.demo),
    regularPrice,
    salePrice,
    stock,
    quantity: nextQuantity
  };

  return old
    ? cart.map(entry => entry.cartKey === cartKey ? item : entry)
    : [...cart, item];
}

export function changeCartQuantity(cart, cartKey, amount) {
  if (!Number.isInteger(amount)) return cart;

  return cart.map(item =>
    item.cartKey === cartKey
      ? {...item, quantity: Math.min(item.stock, item.quantity + amount)}
      : item
  ).filter(item => item.quantity > 0);
}

import {z} from "zod";

import {
  couponCodeSchema
} from "./couponPricing.js";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

const itemSchema = z.object({
  productId: objectId,
  variantId: objectId.optional(),
  quantity: z.number().int().min(1).max(50)
}).strict();

export const quoteSchema = z.object({

  items: z.array(itemSchema).min(1).max(30),

  deliveryArea: z.enum([
    "inside-dhaka",
    "outside-dhaka"
  ]),

  couponCode:couponCodeSchema.optional()

}).strict();

export const checkoutSchema = quoteSchema.extend({

  requestId: z.string().regex(
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
  ),

  expectedTotalMinor: z.number()
    .int()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER),

  customer: z.object({

    name: z.string().trim().min(2).max(100),

    phone: z.string()
      .trim()
      .regex(/^(?:\+?88)?01[3-9]\d{8}$/)
      .transform(value =>
        value.replace(/^\+?88/, "")
      ),

    address: z.string().trim().min(8).max(500),

    note: z.string().trim().max(500).default("")

  }).strict()

}).strict();

export class OrderError extends Error {
  constructor(message,code,status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function amountMinor(value) {

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    throw new OrderError(
      "Invalid store pricing configuration",
      "INVALID_PRICE",503
    );
  }

  const amount = Math.round(value * 100);

  if (!Number.isSafeInteger(amount)) {
    throw new OrderError(
      "Invalid price amount",
      "INVALID_PRICE",503
    );
  }

  return amount;
}

export async function calculateQuote({
  items,
  deliveryArea,
  settings,
  loadProduct
}) {

  if (settings.cashOnDelivery === false) {
    throw new OrderError(
      "Cash on Delivery is currently unavailable",
      "COD_DISABLED",409
    );
  }

  const seen = new Set();
  const lines = [];
  let subtotalMinor = 0;

  const totalUnits = items.reduce(
    (sum,item) => sum + item.quantity,0
  );

  if (totalUnits > 100) {
    throw new OrderError(
      "Maximum 100 units per order",
      "QUANTITY_LIMIT"
    );
  }

  for (const item of items) {

    const key = item.productId.toLowerCase() + ":" +
      (item.variantId || "base").toLowerCase();

    if (seen.has(key)) {
      throw new OrderError(
        "Duplicate cart item",
        "DUPLICATE_ITEM"
      );
    }

    seen.add(key);

    const product = await loadProduct(item.productId);

    if (!product || product.isActive !== true) {
      throw new OrderError(
        "A product is no longer available",
        "PRODUCT_UNAVAILABLE",409
      );
    }

    const variants = product.variants || [];

    const variant = variants.find(v =>
      String(v._id).toLowerCase() ===
      String(item.variantId || "").toLowerCase()
    );

    if (
      (variants.length > 0 && !variant) ||
      (item.variantId && !variant)
    ) {
      throw new OrderError(
        "Please select a valid product variation",
        "INVALID_VARIANT",409
      );
    }

    const selected = variant || product;

    if (
      !Number.isInteger(selected.stock) ||
      selected.stock < item.quantity
    ) {
      throw new OrderError(
        `${product.name}: insufficient stock`,
        "INSUFFICIENT_STOCK",409
      );
    }

    const unitPriceMinor = amountMinor(
      selected.salePrice ?? selected.regularPrice
    );

    const lineTotalMinor = unitPriceMinor * item.quantity;

    subtotalMinor += lineTotalMinor;

    if (
      !Number.isSafeInteger(lineTotalMinor) ||
      !Number.isSafeInteger(subtotalMinor)
    ) {
      throw new OrderError(
        "Order amount exceeds allowed range",
        "AMOUNT_LIMIT"
      );
    }

    lines.push({

      productId: String(product._id),

      variantId: variant
        ? String(variant._id)
        : null,

      name: product.name,
      variantName: variant?.name || "",
      sku: variant?.sku || product.sku || "",
      image: product.mainImage || "",
      quantity: item.quantity,
      unitPriceMinor,
      lineTotalMinor

    });
  }

  const deliveryChargeMinor = amountMinor(
    deliveryArea === "inside-dhaka"
      ? settings.insideDhakaCharge ?? 80
      : settings.outsideDhakaCharge ?? 130
  );

  const totalMinor = subtotalMinor + deliveryChargeMinor;

  if (!Number.isSafeInteger(totalMinor)) {
    throw new OrderError(
      "Order amount exceeds allowed range",
      "AMOUNT_LIMIT"
    );
  }

  return {
    items: lines,
    subtotalMinor,

    couponCode:null,

    discountMinor:0,

    netSubtotalMinor:subtotalMinor,

    deliveryChargeMinor,

    totalMinor,

    currency: "BDT"
  };
}

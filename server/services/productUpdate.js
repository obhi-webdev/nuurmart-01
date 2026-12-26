import {OrderError} from "./orderPricing.js";

export async function prepareProductUpdate(
  current,
  data,
  hasOpenOrder
) {

  const originals = new Map(
    (current.variants || []).map(variant=>[
      String(variant._id).toLowerCase(),
      variant
    ])
  );

  const seen = new Set();

  const nextVariants = [];

  for(const variant of data.variants || []) {

    if(variant._id) {

      const id = String(variant._id).toLowerCase();

      const old = originals.get(id);

      if(!old) {
        throw new OrderError(
          "Unknown existing product variation",
          "INVALID_VARIANT",409
        );
      }

      if(seen.has(id)) {
        throw new OrderError(
          "Duplicate variation identifier",
          "DUPLICATE_VARIANT",400
        );
      }

      seen.add(id);

      nextVariants.push({

        ...variant,

        _id:old._id,

        // Stock is managed through Inventory.
        stock:old.stock

      });

    } else {

      // Newly created variations may have initial stock.
      nextVariants.push({...variant});
    }
  }

  for(const [id,old] of originals) {

    if(seen.has(id)) continue;

    if(old.stock !== 0) {
      throw new OrderError(
        "Cannot remove a variation with remaining stock",
        "VARIANT_HAS_STOCK",409
      );
    }

    if(await hasOpenOrder(old._id)) {
      throw new OrderError(
        "Cannot remove a variation used in an active order",
        "VARIANT_IN_USE",409
      );
    }
  }

  if(originals.size === 0 && nextVariants.length > 0) {

    if(current.stock !== 0) {
      throw new OrderError(
        "Adjust standard product stock to zero before adding variations",
        "BASE_STOCK_EXISTS",409
      );
    }

    if(await hasOpenOrder(null)) {
      throw new OrderError(
        "Cannot change product type while active standard product orders exist",
        "PRODUCT_IN_USE",409
      );
    }
  }

  return {

    ...data,

    // Conversion from variant mode to standard mode
    // starts with zero standard stock.
    stock:originals.size > 0 && nextVariants.length === 0
      ? 0
      : current.stock,

    variants:nextVariants

  };
}

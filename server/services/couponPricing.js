import {z} from "zod";

export class CouponError extends Error{

  constructor(message,code="COUPON_INVALID"){

    super(message);
    this.code=code;
  }

}

export const couponCodeSchema=z.string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{3,32}$/)
  .transform(value=>value.toUpperCase());

const minor=z.number()
  .int()
  .min(0)
  .max(1000000000000);

function validDate(value){

  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)){
    return false;
  }

  const time=Date.parse(value+"T00:00:00Z");

  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0,10)===value;

}

export const couponSettingsSchema=z.object({

  name:z.string().trim().min(2).max(100),

  discountType:z.enum(["percentage","fixed"]),

  percent:z.number().int().min(1).max(100).nullable(),

  amountMinor:minor.min(1).nullable(),

  minimumSubtotalMinor:minor,

  maxDiscountMinor:minor.min(1).nullable(),

  usageLimit:z.number()
    .int().min(1).max(10000000).nullable(),

  expiresOn:z.string()
    .refine(validDate,"Invalid expiry date")
    .nullable(),

  isActive:z.boolean()

}).strict().superRefine((data,ctx)=>{

  if(data.discountType==="percentage"){

    if(data.percent===null || data.amountMinor!==null){

      ctx.addIssue({
        code:"custom",
        message:"Invalid percentage discount"
      });

    }

  }else if(
    data.amountMinor===null ||
    data.percent!==null ||
    data.maxDiscountMinor!==null
  ){

    ctx.addIssue({
      code:"custom",
      message:"Invalid fixed discount"
    });

  }

});

export const couponCreateSchema=z.object({

  code:couponCodeSchema,

  settings:couponSettingsSchema

}).strict();

export function calculateCouponDiscount(
  coupon,
  subtotalMinor,
  now=Date.now()
){

  if(
    !Number.isSafeInteger(subtotalMinor) ||
    subtotalMinor<0
  ){

    throw new CouponError("Invalid order subtotal");

  }

  if(!coupon || coupon.isActive!==true){

    throw new CouponError(
      "Coupon is unavailable",
      "COUPON_UNAVAILABLE"
    );

  }

  const settings=couponSettingsSchema.safeParse({

    name:coupon.name,

    discountType:coupon.discountType,

    percent:coupon.percent ?? null,

    amountMinor:coupon.amountMinor ?? null,

    minimumSubtotalMinor:coupon.minimumSubtotalMinor ?? 0,

    maxDiscountMinor:coupon.maxDiscountMinor ?? null,

    usageLimit:coupon.usageLimit ?? null,

    expiresOn:coupon.expiresOn ?? null,

    isActive:coupon.isActive

  });

  if(
    !settings.success ||
    !Number.isSafeInteger(coupon.usedCount ?? 0) ||
    (coupon.usedCount ?? 0)<0
  ){

    throw new CouponError("Invalid coupon configuration");

  }

  const rule=settings.data;

  const today=new Date(now+6*3600000)
    .toISOString().slice(0,10);

  if(rule.expiresOn && today>rule.expiresOn){

    throw new CouponError(
      "Coupon has expired",
      "COUPON_EXPIRED"
    );

  }

  if(
    rule.usageLimit!==null &&
    (coupon.usedCount ?? 0)>=rule.usageLimit
  ){

    throw new CouponError(
      "Coupon usage limit reached",
      "COUPON_LIMIT"
    );

  }

  if(subtotalMinor<rule.minimumSubtotalMinor){

    throw new CouponError(
      "Minimum order amount not reached",
      "COUPON_MINIMUM"
    );

  }

  let discountMinor;

  if(rule.discountType==="percentage"){

    discountMinor=Number(
      BigInt(subtotalMinor)*BigInt(rule.percent)/100n
    );

    if(rule.maxDiscountMinor!==null){

      discountMinor=Math.min(
        discountMinor,
        rule.maxDiscountMinor
      );

    }

  }else{

    discountMinor=rule.amountMinor;

  }

  discountMinor=Math.min(
    discountMinor,
    subtotalMinor
  );

  if(discountMinor<=0){

    throw new CouponError(
      "Coupon does not apply to this subtotal"
    );

  }

  return discountMinor;

}


export function applyCouponToQuote(
  quote,
  coupon,
  now=Date.now()
){

  if(!coupon){

    throw new CouponError(
      "Coupon is unavailable",
      "COUPON_UNAVAILABLE"
    );

  }

  const code=couponCodeSchema.parse(coupon._id);

  const discountMinor=calculateCouponDiscount(
    coupon,
    quote.subtotalMinor,
    now
  );

  if(
    !Number.isSafeInteger(quote.deliveryChargeMinor) ||
    quote.deliveryChargeMinor<0 ||
    !Array.isArray(quote.items) ||
    !quote.items.length
  ){

    throw new CouponError("Invalid order quote");

  }

  const subtotal=BigInt(quote.subtotalMinor);
  const discount=BigInt(discountMinor);

  let cumulative=0n;
  let allocated=0n;

  // Allocate the order discount proportionally to product lines.
  // All calculations use integer paisa.

  const items=quote.items.map(item=>{

    if(
      !Number.isSafeInteger(item.lineTotalMinor) ||
      item.lineTotalMinor<0
    ){

      throw new CouponError("Invalid product amount");

    }

    cumulative+=BigInt(item.lineTotalMinor);

    const nextAllocation=
      discount*cumulative/subtotal;

    const itemDiscount=Number(
      nextAllocation-allocated
    );

    allocated=nextAllocation;

    return {

      ...item,

      netLineTotalMinor:
        item.lineTotalMinor-itemDiscount

    };

  });

  if(
    cumulative!==subtotal ||
    allocated!==discount
  ){

    throw new CouponError("Order totals are inconsistent");

  }

  const netSubtotalMinor=
    quote.subtotalMinor-discountMinor;

  const totalMinor=
    netSubtotalMinor+quote.deliveryChargeMinor;

  if(!Number.isSafeInteger(totalMinor)){

    throw new CouponError("Invalid discounted total");

  }

  return {

    ...quote,

    items,

    couponCode:code,

    discountMinor,

    netSubtotalMinor,

    totalMinor

  };

}

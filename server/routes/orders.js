import express from "express";
import mongoose from "mongoose";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";

import Order from "../models/Order.js";

import {
  loadCustomer
} from "../middleware/customerAuth.js";

import {
  CUSTOMER_COOKIE,
  clearCustomerCookie
} from "../services/customerSession.js";
import Product from "../models/Product.js";
import Settings from "../models/Settings.js";
import Coupon from "../models/Coupon.js";

import {
  CouponError,
  applyCouponToQuote
} from "../services/couponPricing.js";

import {
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  quoteSchema,
  checkoutSchema,
  calculateQuote,
  OrderError
} from "../services/orderPricing.js";

import {
  getPurchaseTracking,
  deliverOrderPurchase
} from "../services/metaPurchase.js";

const router = express.Router();

const purchaseFields=
  "+metaPurchaseConsent +metaPurchasePixelId";

const quoteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false
});

const checkoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

let collectionPromise;

function ensureOrderCollection() {

  if (!collectionPromise) {
    collectionPromise = Order.createCollection()
      .catch(error => {
        if (error.code !== 48) {
          collectionPromise = null;
          throw error;
        }
      });
  }

  return collectionPromise;
}

async function buildQuote(
  input,
  session = null,
  captureMarketing = false
) {

  const query = Settings.findOne({key:"website"});

  if (session) query.session(session);

  const settings = await query || new Settings();

  let quote = await calculateQuote({

    items: input.items,
    deliveryArea: input.deliveryArea,
    settings,

    loadProduct: async id => {

      const product = Product.findOne({
        _id:id,
        isActive:true
      });

      if (session) product.session(session);

      return product.lean();
    }
  });

  if(input.couponCode){

    const couponQuery=Coupon.findById(
      input.couponCode
    ).lean();

    if(session){
      couponQuery.session(session);
    }

    const coupon=await couponQuery;

    try{

      quote=applyCouponToQuote(
        quote,
        coupon
      );

    }catch(error){

      if(error instanceof CouponError){

        throw new OrderError(
          error.message,
          error.code,
          409
        );

      }

      throw error;

    }

  }

  if(
    captureMarketing &&
    settings.metaPixelEnabled===true &&
    /^[0-9]{5,25}$/.test(settings.metaPixelId || "")
  ){
    quote.marketingPixelId=settings.metaPixelId;
  }

  return quote;
}

function receipt(order) {

  const purchaseTracking=getPurchaseTracking(order);

  return {
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotalMinor: order.subtotalMinor,

    couponCode:order.couponCode || null,

    discountMinor:order.discountMinor ?? 0,

    deliveryChargeMinor: order.deliveryChargeMinor,
    totalMinor: order.totalMinor,
    currency: order.currency,

    ...(purchaseTracking
      ? {purchaseTracking}
      : {})
  };
}

function existingReceipt(order,hash) {

  if (order.idempotencyHash !== hash) {
    throw new OrderError(
      "Order request conflicts with a previous submission",
      "REQUEST_CONFLICT",409
    );
  }

  return receipt(order);
}

function handleError(error,res,next) {

  if (error instanceof OrderError) {
    return res.status(error.status).json({
      success:false,
      code:error.code,
      message:error.message
    });
  }

  return next(error);
}

router.post(
  "/quote",
  trustedOrigin,
  quoteLimiter,
  async (req,res,next) => {

    try {

      const parsed = quoteSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          success:false,
          message:"Invalid cart information"
        });
      }

      const quote = await buildQuote(parsed.data);

      res.set("Cache-Control","no-store");

      res.json({
        success:true,
        quote
      });

    } catch(error) {
      handleError(error,res,next);
    }
  }
);

router.post(
  "/receipt",
  trustedOrigin,
  quoteLimiter,
  async (req,res,next) => {

    try {

      res.set("Cache-Control","no-store");

      const parsed = checkoutSchema.shape.requestId
        .safeParse(req.body?.requestId);

      if (!parsed.success) {
        return res.status(400).json({
          success:false,
          message:"Invalid order request"
        });
      }

      const order = await Order.findById(parsed.data)
        .select(purchaseFields);

      if (!order) {
        return res.status(404).json({
          success:false,
          message:"Order confirmation not found"
        });
      }

      const result=receipt(order);

      await deliverOrderPurchase(req,parsed.data);

      res.json({
        success:true,
        order:result
      });

    } catch(error) {
      next(error);
    }
  }
);

router.post(
  "/",
  trustedOrigin,
  checkoutLimiter,
  async (req,res,next) => {

    try {

      const parsed = checkoutSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          success:false,
          message:"Invalid checkout information"
        });
      }

      res.set("Cache-Control","no-store");

      const {requestId,...input} = parsed.data;

      const hash = crypto
        .createHash("sha256")
        .update(JSON.stringify(input))
        .digest("hex");

      const previous = await Order.findById(requestId)
        .select("+idempotencyHash "+purchaseFields);

      if (previous) {

        const result=existingReceipt(previous,hash);

        await deliverOrderPurchase(req,requestId);

        return res.status(200).json({
          success:true,
          order:result
        });
      }

      const customerToken=req.cookies?.[CUSTOMER_COOKIE];

      let customerAccountId=null;

      if(customerToken){

        const customerAccount=await loadCustomer(customerToken);

        if(!customerAccount){

          clearCustomerCookie(res);

          return res.status(401).json({
            success:false,
            code:"ACCOUNT_SESSION_EXPIRED",
            message:"Your customer session expired. Sign in again or continue as a guest."
          });

        }

        customerAccountId=customerAccount._id;

      }

      await ensureOrderCollection();

      let result;
      let replayed = false;

      try {

        await mongoose.connection.transaction(
          async session => {

            replayed = false;

            const existing = await Order.findById(requestId)
              .select("+idempotencyHash "+purchaseFields)
              .session(session);

            if (existing) {
              result = existingReceipt(existing,hash);
              replayed = true;
              return;
            }

            const quote = await buildQuote(
              input,
              session,
              req.cookies?.nuurmart_marketing_consent==="accepted"
            );

            if (
              quote.totalMinor !== input.expectedTotalMinor
            ) {
              throw new OrderError(
                "Price or delivery charge changed. Please review the updated total.",
                "PRICE_CHANGED",409
              );
            }

            if(quote.couponCode){

              // Reading and updating this coupon in the same
              // transaction protects against concurrent usage
              // and concurrent admin changes to coupon rules.

              const redeemed=await Coupon.updateOne(
                {
                  _id:quote.couponCode,
                  isActive:true,

                  $or:[
                    {usageLimit:null},
                    {
                      $expr:{
                        $lt:[
                          "$usedCount",
                          "$usageLimit"
                        ]
                      }
                    }
                  ]
                },
                {
                  $inc:{usedCount:1}
                },
                {
                  session
                }
              );

              if(redeemed.modifiedCount!==1){

                throw new OrderError(
                  "Coupon usage limit reached",
                  "COUPON_LIMIT",
                  409
                );

              }

            }

            for (const item of quote.items) {

              const filter = {
                _id:item.productId,
                isActive:true
              };

              let update;

              if (item.variantId) {

                filter.variants = {
                  $elemMatch:{
                    _id:item.variantId,
                    stock:{$gte:item.quantity}
                  }
                };

                update = {
                  $inc:{
                    "variants.$.stock":-item.quantity
                  }
                };

              } else {

                filter.stock = {
                  $gte:item.quantity
                };

                filter["variants.0"] = {
                  $exists:false
                };

                update = {
                  $inc:{
                    stock:-item.quantity
                  }
                };
              }

              const changed = await Product.updateOne(
                filter,
                update,
                {session}
              );

              if (changed.modifiedCount !== 1) {
                throw new OrderError(
                  "Product stock changed. Please review your cart.",
                  "STOCK_CHANGED",409
                );
              }
            }

            const [order] = await Order.create([{

              _id:requestId,

              orderNumber:"NM-" +
                crypto.randomBytes(12)
                  .toString("hex")
                  .toUpperCase(),

              idempotencyHash:hash,

              customer:input.customer,

              customerAccountId,

              items:quote.items,

              deliveryArea:input.deliveryArea,

              subtotalMinor:quote.subtotalMinor,

              couponCode:quote.couponCode || null,

              discountMinor:quote.discountMinor ?? 0,

              deliveryChargeMinor:quote.deliveryChargeMinor,

              totalMinor:quote.totalMinor,

              currency:"BDT",

              paymentMethod:"cod",

              paymentStatus:"unpaid",

              status:"pending",

              metaPurchaseConsent: Boolean(
                quote.marketingPixelId
              ),

              metaPurchasePixelId:
                quote.marketingPixelId || "",

              stockDeducted:true

            }], {session});

            result = receipt(order);

          },
          {
            readPreference:"primary"
          }
        );

      } catch(error) {

        if (error.code === 11000) {

          const existing = await Order.findById(requestId)
            .select("+idempotencyHash "+purchaseFields);

          if (!existing) throw error;

          result = existingReceipt(existing,hash);
          replayed = true;

        } else {
          throw error;
        }
      }

      res.set("Cache-Control","no-store");

      // The order transaction has already committed.

      await deliverOrderPurchase(req,requestId);

      res.status(replayed ? 200 : 201).json({

        success:true,

        order:result

      });

    } catch(error) {
      handleError(error,res,next);
    }
  }
);

export default router;

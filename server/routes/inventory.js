import express from "express";
import mongoose from "mongoose";
import {z} from "zod";

import Product from "../models/Product.js";
import InventoryMovement from "../models/InventoryMovement.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {OrderError} from "../services/orderPricing.js";

const router = express.Router();

const objectId =
  z.string().regex(/^[a-f0-9]{24}$/i);

const stock =
  z.number().int().min(0).max(10000000);

export const stockAdjustmentSchema = z.object({

  requestId:z.string().regex(
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
  ),

  variantId:objectId.optional(),

  expectedStock:stock,

  newStock:stock,

  reason:z.string().trim().min(3).max(200)

}).strict().refine(
  input=>input.expectedStock !== input.newStock,
  "Stock has not changed"
);

router.use(requireAdmin);

router.use((req,res,next)=>{
  res.set("Cache-Control","no-store");
  next();
});

router.get("/",async(req,res,next)=>{

  try {

    const page = Math.min(
      1000,
      Math.max(1,parseInt(req.query.page,10) || 1)
    );

    const limit = 20;

    const conditions = [];

    if(typeof req.query.search === "string") {

      const search = req.query.search.trim()
        .slice(0,100)
        .replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

      if(search) {
        const match = {$regex:search,$options:"i"};

        conditions.push({
          $or:[
            {name:match},
            {sku:match},
            {"variants.sku":match}
          ]
        });
      }
    }

    if(["low","out"].includes(req.query.stock)) {

      const threshold = req.query.stock === "out"
        ? 0
        : 5;

      conditions.push({
        $or:[
          {
            "variants.0":{$exists:false},
            stock:{$lte:threshold}
          },
          {
            variants:{
              $elemMatch:{
                stock:{$lte:threshold}
              }
            }
          }
        ]
      });
    }

    const filter = conditions.length
      ? {$and:conditions}
      : {};

    const [products,total] = await Promise.all([

      Product.find(filter)
        .select("name sku stock variants isActive mainImage")
        .sort({name:1,_id:1})
        .skip((page-1)*limit)
        .limit(limit),

      Product.countDocuments(filter)

    ]);

    res.json({
      success:true,
      products,
      pagination:{
        page,
        total,
        pages:Math.ceil(total/limit)
      }
    });

  } catch(error) {
    next(error);
  }
});

router.get("/history",async(req,res,next)=>{

  try {

    const history = await InventoryMovement.find()
      .populate("changedBy","name")
      .sort({createdAt:-1})
      .limit(50);

    res.json({
      success:true,
      history
    });

  } catch(error) {
    next(error);
  }
});

let collectionPromise;

function ensureCollection() {

  if(!collectionPromise) {

    collectionPromise = InventoryMovement
      .createCollection()
      .catch(error=>{

        if(error.code !== 48) {
          collectionPromise = null;
          throw error;
        }
      });
  }

  return collectionPromise;
}

router.patch(
  "/:id/stock",
  trustedOrigin,
  async(req,res,next)=>{

    try {

      const parsed = stockAdjustmentSchema
        .safeParse(req.body);

      if(
        !parsed.success ||
        !objectId.safeParse(req.params.id).success
      ) {
        return res.status(400).json({
          success:false,
          message:"Invalid stock adjustment"
        });
      }

      const input = parsed.data;
      const productId = req.params.id;

      await ensureCollection();

      let result;

      function verifyReplay(existing) {

        if(
          String(existing.productId).toLowerCase() !== productId.toLowerCase() ||
          String(existing.variantId || "").toLowerCase() !==
            String(input.variantId || "").toLowerCase() ||
          existing.previousStock !== input.expectedStock ||
          existing.newStock !== input.newStock ||
          existing.reason !== input.reason ||
          String(existing.changedBy) !== String(req.admin._id)
        ) {
          throw new OrderError(
            "Stock adjustment request conflicts with an earlier request",
            "REQUEST_CONFLICT",409
          );
        }

        return existing;
      }

      try {

        await mongoose.connection.transaction(
          async session=>{

            const existing =
              await InventoryMovement.findById(input.requestId)
                .session(session);

            if(existing) {
              result = verifyReplay(existing);
              return;
            }

            const product = await Product.findById(productId)
              .session(session);

            if(!product) {
              throw new OrderError(
                "Product not found",
                "NOT_FOUND",404
              );
            }

            const variants = product.variants || [];

            const variant = variants.find(v=>
              String(v._id).toLowerCase() ===
              String(input.variantId || "").toLowerCase()
            );

            if(
              (variants.length && !variant) ||
              (input.variantId && !variant)
            ) {
              throw new OrderError(
                "Select a valid product variation",
                "INVALID_VARIANT",409
              );
            }

            const current = variant || product;

            if(current.stock !== input.expectedStock) {
              throw new OrderError(
                "Stock changed. Refresh before adjusting.",
                "STALE_STOCK",409
              );
            }

            const filter = {_id:productId};

            let update;

            if(variant) {

              filter.variants = {
                $elemMatch:{
                  _id:variant._id,
                  stock:input.expectedStock
                }
              };

              update = {
                $set:{
                  "variants.$.stock":input.newStock
                }
              };

            } else {

              filter["variants.0"] = {$exists:false};
              filter.stock = input.expectedStock;

              update = {
                $set:{
                  stock:input.newStock
                }
              };
            }

            const changed = await Product.updateOne(
              filter,
              update,
              {session}
            );

            if(changed.modifiedCount !== 1) {
              throw new OrderError(
                "Stock update conflict",
                "STALE_STOCK",409
              );
            }

            const [movement] =
              await InventoryMovement.create([{

                _id:input.requestId,

                productId:product._id,

                variantId:variant?._id || null,

                productName:product.name,

                variantName:variant?.name || "",

                sku:variant?.sku || product.sku,

                previousStock:input.expectedStock,

                newStock:input.newStock,

                difference:
                  input.newStock - input.expectedStock,

                reason:input.reason,

                changedBy:req.admin._id

              }],{session});

            result = movement;

          },
          {readPreference:"primary"}
        );

      } catch(error) {

        if(error.code === 11000) {

          const existing = await InventoryMovement.findById(
            input.requestId
          );

          if(!existing) throw error;

          result = verifyReplay(existing);

        } else {

          throw error;
        }
      }

      res.json({
        success:true,
        movement:result
      });

    } catch(error) {

      if(error instanceof OrderError) {

        return res.status(error.status).json({
          success:false,
          message:error.message,
          code:error.code
        });
      }

      next(error);
    }
  }
);

export default router;

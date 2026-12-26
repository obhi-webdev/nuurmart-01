import express from "express";
import mongoose from "mongoose";
import {z} from "zod";

import Order from "../models/Order.js";
import Product from "../models/Product.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  allowedOrderStatuses,
  validateOrderTransition
} from "../services/orderStatus.js";

import {OrderError} from "../services/orderPricing.js";

const router = express.Router();

const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled"
];

const statusSchema = z.object({
  status:z.enum(statuses),
  expectedStatus:z.enum(statuses)
}).strict();

const requestId = z.string().regex(
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
);

router.use(requireAdmin);

router.use((req,res,next) => {
  res.set("Cache-Control","no-store");
  next();
});

function present(order) {

  const data = order.toObject();

  delete data.idempotencyHash;

  return {
    ...data,
    allowedStatuses:allowedOrderStatuses(data.status)
  };
}

function handleError(error,res,next) {

  if (error instanceof OrderError) {
    return res.status(error.status).json({
      success:false,
      code:error.code,
      message:error.message
    });
  }

  next(error);
}

router.get("/",async(req,res,next) => {

  try {

    const page = Math.min(
      1000,
      Math.max(1,parseInt(req.query.page,10) || 1)
    );

    const limit = 20;

    const filter = {};

    if (statuses.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    if (typeof req.query.search === "string") {

      const search = req.query.search
        .trim()
        .slice(0,100)
        .replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

      if (search) {

        const matcher = {$regex:search,$options:"i"};

        filter.$or = [
          {orderNumber:matcher},
          {"customer.name":matcher},
          {"customer.phone":matcher}
        ];
      }
    }

    const [orders,total] = await Promise.all([

      Order.find(filter)
        .sort({createdAt:-1})
        .skip((page-1)*limit)
        .limit(limit),

      Order.countDocuments(filter)

    ]);

    res.json({
      success:true,
      orders:orders.map(present),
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

router.get("/:id",async(req,res,next) => {

  try {

    if (!requestId.safeParse(req.params.id).success) {
      return res.status(400).json({
        success:false,
        message:"Invalid order ID"
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      throw new OrderError(
        "Order not found","NOT_FOUND",404
      );
    }

    res.json({
      success:true,
      order:present(order)
    });

  } catch(error) {

    handleError(error,res,next);
  }
});

router.patch(
  "/:id/status",
  trustedOrigin,
  async(req,res,next) => {

    try {

      const parsed = statusSchema.safeParse(req.body);

      if (
        !parsed.success ||
        !requestId.safeParse(req.params.id).success
      ) {
        return res.status(400).json({
          success:false,
          message:"Invalid order status request"
        });
      }

      const {status,expectedStatus} = parsed.data;

      let result;

      await mongoose.connection.transaction(
        async session => {

          const order = await Order.findById(req.params.id)
            .session(session);

          if (!order) {
            throw new OrderError(
              "Order not found","NOT_FOUND",404
            );
          }

          if (order.status === status) {

            result = present(order);
            return;
          }

          if (order.status !== expectedStatus) {
            throw new OrderError(
              "Order was updated. Refresh and try again.",
              "STALE_STATUS",409
            );
          }

          validateOrderTransition(order.status,status);

          if (status === "cancelled") {

            if (order.paymentStatus === "paid") {
              throw new OrderError(
                "Paid orders require a separate refund process",
                "REFUND_REQUIRED",409
              );
            }

            if (!order.stockDeducted) {
              throw new OrderError(
                "Order stock state requires verification",
                "STOCK_STATE_ERROR",409
              );
            }

            for (const item of order.items) {

              const filter = {
                _id:item.productId
              };

              let update;

              if (item.variantId) {

                filter["variants._id"] = item.variantId;

                update = {
                  $inc:{
                    "variants.$.stock":item.quantity
                  }
                };

              } else {

                filter["variants.0"] = {$exists:false};

                update = {
                  $inc:{
                    stock:item.quantity
                  }
                };
              }

              const restored = await Product.updateOne(
                filter,
                update,
                {session}
              );

              if (restored.modifiedCount !== 1) {
                throw new OrderError(
                  "Original product or variation is missing. Inventory verification is required.",
                  "RESTOCK_FAILED",409
                );
              }
            }

            order.stockDeducted = false;
          }

          order.statusHistory.push({
            from:order.status,
            to:status,
            changedAt:new Date(),
            changedBy:req.admin._id
          });

          order.status = status;

          await order.save({session});

          result = present(order);

        },
        {readPreference:"primary"}
      );

      res.json({
        success:true,
        order:result
      });

    } catch(error) {

      handleError(error,res,next);
    }
  }
);

router.patch(
  "/:id/payment",
  trustedOrigin,
  async(req,res,next) => {

    try {

      if (
        !requestId.safeParse(req.params.id).success ||
        req.body?.paymentStatus !== "paid"
      ) {
        return res.status(400).json({
          success:false,
          message:"Invalid payment request"
        });
      }

      let order = await Order.findOneAndUpdate({

        _id:req.params.id,

        status:"delivered",

        paymentStatus:"unpaid"

      },{

        $set:{
          paymentStatus:"paid",
          paymentRecordedAt:new Date(),
          paymentRecordedBy:req.admin._id
        }

      },{
        new:true,
        runValidators:true
      });

      if (!order) {

        order = await Order.findById(req.params.id);

        if (!order) {
          throw new OrderError(
            "Order not found","NOT_FOUND",404
          );
        }

        if (
          order.status !== "delivered" ||
          order.paymentStatus !== "paid"
        ) {
          throw new OrderError(
            "Confirm delivery before recording payment",
            "DELIVERY_REQUIRED",409
          );
        }
      }

      res.json({
        success:true,
        order:present(order)
      });

    } catch(error) {

      handleError(error,res,next);
    }
  }
);

export default router;

import express from "express";
import mongoose from "mongoose";
import {rateLimit} from "express-rate-limit";

import Product from "../models/Product.js";
import Order from "../models/Order.js";
import Review from "../models/Review.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  reviewSchema,
  moderationSchema,
  reviewId,
  pageNumber
} from "../services/reviewValidation.js";

export const publicReviewRoutes = express.Router();
export const adminReviewRoutes = express.Router();

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attempts. Please try again later."
  }
});

function fail(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

publicReviewRoutes.get(
  "/products/:productId",
  async (req,res,next) => {

    try {

      const id = req.params.productId;
      const page = pageNumber(req.query.page);

      if (
        !/^[a-f0-9]{24}$/i.test(id) ||
        page === null
      ) {
        return fail(res,400,"Invalid review request");
      }

      const product = await Product.exists({
        _id: id,
        isActive: true
      });

      if (!product) {
        return fail(res,404,"Product unavailable");
      }

      const filter = {
        productId: new mongoose.Types.ObjectId(id),
        status: "approved"
      };

      const [result] = await Review.aggregate([
        {$match: filter},
        {$facet: {

          reviews: [
            {$sort: {createdAt: -1, _id: -1}},
            {$skip: (page-1)*10},
            {$limit: 10},
            {$project: {
              _id: 0,
              rating: 1,
              comment: 1,
              createdAt: 1
            }}
          ],

          summary: [
            {$group: {
              _id: null,
              count: {$sum: 1},
              average: {$avg: "$rating"}
            }}
          ],

          distribution: [
            {$group: {
              _id: "$rating",
              count: {$sum: 1}
            }}
          ]

        }}
      ]);

      const summary = result?.summary?.[0];

      res.set("Cache-Control","no-store");

      res.json({
        success: true,
        reviews: result?.reviews || [],
        count: summary?.count || 0,
        average: summary
          ? Math.round(summary.average*10)/10
          : null,
        distribution: result?.distribution || [],
        page,
        pages: Math.max(
          1,
          Math.ceil((summary?.count || 0)/10)
        )
      });

    } catch(error) {
      next(error);
    }

  }
);

publicReviewRoutes.post(
  "/submit",
  trustedOrigin,
  submitLimiter,
  async (req,res,next) => {

    res.set("Cache-Control","no-store");

    try {

      const parsed = reviewSchema.safeParse(req.body);

      if (!parsed.success) {
        return fail(
          res,400,
          "Please provide valid review information"
        );
      }

      const input = parsed.data;

      const order = await Order.findOne({
        orderNumber: input.orderNumber,
        "customer.phone": input.phone,
        status: "delivered",
        "items.productId": input.productId
      }).select("_id items").lean();

      const product = await Product.findOne({
        _id: input.productId,
        isActive: true
      }).select("name").lean();

      if (!order || !product) {
        return fail(
          res,404,
          "Eligible delivered purchase could not be verified"
        );
      }

      const id = reviewId(
        order._id,
        input.productId
      );

      try {

        await Review.create({
          _id: id,
          productId: input.productId,
          productName: product.name,
          rating: input.rating,
          comment: input.comment,
          status: "pending"
        });

      } catch(error) {

        if (error.code === 11000) {
          return fail(
            res,409,
            "A review has already been submitted for this purchase"
          );
        }

        throw error;
      }

      res.status(201).json({
        success: true,
        message: "Review submitted for moderation"
      });

    } catch(error) {
      next(error);
    }
  }
);

adminReviewRoutes.use(requireAdmin);

adminReviewRoutes.use((req,res,next)=>{
  res.set("Cache-Control","no-store");
  next();
});

adminReviewRoutes.get("/",async (req,res,next)=>{

  try {

    const page = pageNumber(req.query.page);
    const status = req.query.status || "all";
    const rating = req.query.rating || "all";

    if (
      page === null ||
      !["all","pending","approved","rejected"]
        .includes(status) ||
      !["all","1","2","3","4","5"]
        .includes(rating)
    ) {
      return fail(res,400,"Invalid review filter");
    }

    const filter = {};

    if (status !== "all") {
      filter.status = status;
    }

    if (rating !== "all") {
      filter.rating = Number(rating);
    }

    const [reviews,count,summary] = await Promise.all([

      Review.find(filter)
        .sort({createdAt:-1,_id:-1})
        .skip((page-1)*20)
        .limit(20)
        .lean(),

      Review.countDocuments(filter),

      Review.aggregate([
        {$group:{
          _id:"$status",
          count:{$sum:1}
        }}
      ])

    ]);

    res.json({
      success:true,
      reviews,
      count,
      summary,
      pages:Math.max(1,Math.ceil(count/20))
    });

  } catch(error) {
    next(error);
  }
});

adminReviewRoutes.patch(
  "/:id/status",
  trustedOrigin,
  async (req,res,next)=>{

    try {

      const parsed = moderationSchema.safeParse(req.body);

      if (
        !parsed.success ||
        !/^[a-f0-9]{64}$/.test(req.params.id)
      ) {
        return fail(res,400,"Invalid moderation request");
      }

      const review = await Review.findOneAndUpdate(
        {
          _id:req.params.id,
          status:parsed.data.expectedStatus
        },
        {
          $set:{
            status:parsed.data.status,
            moderatedAt:new Date(),
            moderatedBy:req.admin._id
          }
        },
        {
          returnDocument:"after",
          runValidators:true
        }
      ).lean();

      if (!review) {
        return fail(
          res,409,
          "Review changed or unavailable. Refresh and try again."
        );
      }

      res.json({
        success:true,
        review
      });

    } catch(error) {
      next(error);
    }
  }
);

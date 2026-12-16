import express from "express";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import User from "../models/User.js";

import {
  requireAdmin
} from "../middleware/adminAuth.js";

const router = express.Router();

router.use(requireAdmin);

router.get("/dashboard", async (req, res, next) => {
  try {

    const [
      products,
      categories,
      brands,
      customers,
      lowStock
    ] = await Promise.all([
      Product.countDocuments(),
      Category.countDocuments(),
      Brand.countDocuments(),
      User.countDocuments({ role: "customer" }),
      Product.countDocuments({
        isActive: true,
        stock: { $lte: 5 },
        "variants.0": { $exists: false }
      })
    ]);

    res.json({
      success: true,
      stats: {
        products,
        categories,
        brands,
        customers,
        lowStock,
        orders: null,
        revenue: null
      }
    });

  } catch (error) {
    next(error);
  }
});

export default router;

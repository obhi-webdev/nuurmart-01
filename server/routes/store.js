import express from "express";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import Banner from "../models/Banner.js";
import HomeSection from "../models/HomeSection.js";
import Settings from "../models/Settings.js";

const router = express.Router();

router.get("/products", async (req, res, next) => {
  try {
    const page = Math.min(
      1000,
      Math.max(1, parseInt(req.query.page, 10) || 1)
    );

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 20)
    );

    const filter = { isActive: true };

    if (typeof req.query.search === "string") {
      const search = req.query.search.slice(0, 100)
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.name = {
        $regex: search,
        $options: "i"
      };
    }

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate("category", "name slug")
        .populate("brand", "name slug logo")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter)
    ]);

    res.json({
      success: true,
      products,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    next(error);
  }
});

router.get("/products/:slug", async (req, res, next) => {
  try {
    const product = await Product.findOne({
      slug: req.params.slug,
      isActive: true
    })
      .populate("category", "name slug")
      .populate("brand", "name slug logo");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }

    res.json({ success: true, product });

  } catch (error) {
    next(error);
  }
});

router.get("/categories", async (req, res, next) => {
  try {
    const categories = await Category.find({
      isActive: true
    }).sort({ sortOrder: 1 });

    res.json({ success: true, categories });
  } catch (error) {
    next(error);
  }
});

router.get("/brands", async (req, res, next) => {
  try {
    const brands = await Brand.find({
      isActive: true
    }).sort({ sortOrder: 1 });

    res.json({ success: true, brands });
  } catch (error) {
    next(error);
  }
});

router.get("/banners", async (req, res, next) => {
  try {
    const banners = await Banner.find({
      isActive: true
    }).sort({ sortOrder: 1, _id: 1 });

    res.json({ success: true, banners });
  } catch (error) {
    next(error);
  }
});

router.get("/homepage", async (req, res, next) => {
  try {
    const [categories, brands, banners, sections, bestSelling] =
      await Promise.all([
        Category.find({
          isActive: true,
          isFeatured: true
        }).sort({ sortOrder: 1 }),

        Brand.find({
          isActive: true
        }).sort({ sortOrder: 1 }),

        Banner.find({
          isActive: true
        }).sort({ sortOrder: 1, _id: 1 }),

        HomeSection.find({
          isActive: true
        }).sort({ sortOrder: 1 }).populate({
          path: "products",
          match: { isActive: true }
        }),

        Product.find({
          isActive: true,
          isBestSelling: true
        }).limit(10)
      ]);

    res.json({
      success: true,
      categories,
      brands,
      banners,
      sections,
      bestSelling
    });

  } catch (error) {
    next(error);
  }
});

router.get("/settings", async (req, res, next) => {
  try {
    const settings = await Settings.findOne({
      key: "website"
    });

    res.json({
      success: true,
      settings: settings || new Settings()
    });

  } catch (error) {
    next(error);
  }
});

export default router;

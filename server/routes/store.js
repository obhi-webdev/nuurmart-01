import collectionRoutes from "./collections.js";
import express from "express";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import Banner from "../models/Banner.js";
import {resolveHomepageSections} from "../services/homepageSections.js";
import Settings from "../models/Settings.js";

const router = express.Router();

router.use("/collections",collectionRoutes);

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


router.post("/wishlist-products",async(req,res,next)=>{

  try{

    const ids=req.body?.productIds;

    if(
      !Array.isArray(ids) ||
      ids.length>100 ||
      ids.some(id=>
        typeof id!=="string" ||
        !/^[a-fA-F0-9]{24}$/.test(id)
      )
    ){

      return res.status(400).json({

        success:false,

        message:"Invalid saved product list"

      });

    }

    const productIds=[
      ...new Set(ids.map(id=>id.toLowerCase()))
    ];

    const records=await Product.find({

      _id:{$in:productIds},

      isActive:true

    })

      .select(

        "name slug mainImage images "+
        "regularPrice salePrice stock badge "+
        "variants._id variants.name "+
        "variants.regularPrice variants.salePrice "+
        "variants.stock"

      )

      .lean();

    const byId=new Map(

      records.map(product=>[
        String(product._id),
        product
      ])

    );

    res.set("Cache-Control","no-store");

    res.json({

      success:true,

      productIds,

      products:productIds
        .map(id=>byId.get(id))
        .filter(Boolean),

      unavailableIds:productIds.filter(
        id=>!byId.has(id)
      )

    });

  }catch(error){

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
    const [categories, brands, banners, home, bestSelling] =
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

        resolveHomepageSections(),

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
      sections:home.sections,
      sectionsConfigured:home.configured,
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

import express from "express";
import mongoose from "mongoose";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import HomeSection from "../models/HomeSection.js";
import Order from "../models/Order.js";

import {
  prepareProductUpdate
} from "../services/productUpdate.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  productSchema,
  categorySchema,
  brandSchema
} from "../validators/catalog.js";

const router = express.Router();

router.use(requireAdmin);

router.use((req,res,next) => {
  res.set("Cache-Control","no-store");

  if (["POST","PUT","PATCH","DELETE"].includes(req.method)) {
    return trustedOrigin(req,res,next);
  }

  next();
});

const resources = {
  products: {
    model: Product,
    schema: productSchema
  },
  categories: {
    model: Category,
    schema: categorySchema
  },
  brands: {
    model: Brand,
    schema: brandSchema
  }
};

function fail(status,message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function getResource(name) {
  if (!Object.hasOwn(resources,name)) {
    fail(404,"Invalid resource");
  }

  return resources[name];
}

function validateId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    fail(400,"Invalid record ID");
  }
}

async function checkReferences(type,data,currentId) {

  if (type === "products") {

    if (!await Category.exists({_id:data.category})) {
      fail(400,"Selected category does not exist");
    }

    if (
      data.brand &&
      !await Brand.exists({_id:data.brand})
    ) {
      fail(400,"Selected brand does not exist");
    }
  }

  if (type === "categories" && data.parent) {

    let parent = data.parent;
    const visited = new Set();

    while (parent) {

      const parentId = String(parent);

      if (
        parentId === String(currentId) ||
        visited.has(parentId)
      ) {
        fail(400,"Invalid category hierarchy");
      }

      visited.add(parentId);

      const record = await Category.findById(parent)
        .select("parent")
        .lean();

      if (!record) {
        fail(400,"Parent category does not exist");
      }

      parent = record.parent;
    }
  }
}

function handle(error,res,next) {

  if (error.code === 11000) {
    return res.status(409).json({
      success:false,
      message:"Duplicate slug or SKU. Use a unique value."
    });
  }

  if (error.status) {
    return res.status(error.status).json({
      success:false,
      message:error.message
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success:false,
      message:"Invalid record data"
    });
  }

  next(error);
}

router.get("/:resource", async (req,res,next) => {
  try {

    const {model} = getResource(req.params.resource);

    const page = Math.min(
      10000,
      Math.max(1,parseInt(req.query.page,10)||1)
    );

    const limit = Math.min(
      100,
      Math.max(1,parseInt(req.query.limit,10)||25)
    );

    const filter = {};

    if (typeof req.query.search === "string") {

      const search = req.query.search
        .slice(0,100)
        .replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

      filter.name = {
        $regex:search,
        $options:"i"
      };
    }

    const [items,total] = await Promise.all([
      model.find(filter)
        .sort({createdAt:-1})
        .skip((page-1)*limit)
        .limit(limit),
      model.countDocuments(filter)
    ]);

    res.json({
      success:true,
      items,
      pagination:{
        page,
        limit,
        total,
        pages:Math.ceil(total/limit)
      }
    });

  } catch(error) {
    handle(error,res,next);
  }
});

router.get("/:resource/:id", async (req,res,next) => {
  try {

    const {model} = getResource(req.params.resource);

    validateId(req.params.id);

    const item = await model.findById(req.params.id);

    if (!item) fail(404,"Record not found");

    res.json({success:true,item});

  } catch(error) {
    handle(error,res,next);
  }
});

router.post("/:resource", async (req,res,next) => {
  try {

    const type = req.params.resource;
    const {model,schema} = getResource(type);

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success:false,
        message:parsed.error.issues[0].message
      });
    }

    if (
      type === "products" &&
      parsed.data.variants.some(variant=>variant._id)
    ) {
      fail(400,"New variations cannot supply existing IDs");
    }

    await checkReferences(type,parsed.data);

    const item = await model.create(parsed.data);

    res.status(201).json({success:true,item});

  } catch(error) {
    handle(error,res,next);
  }
});

router.put("/:resource/:id", async (req,res,next) => {
  try {

    const type = req.params.resource;
    const {model,schema} = getResource(type);

    validateId(req.params.id);

    const item = await model.findById(req.params.id);

    if (!item) fail(404,"Record not found");

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success:false,
        message:parsed.error.issues[0].message
      });
    }

    await checkReferences(
      type,
      parsed.data,
      item._id
    );

    if(type === "products") {

      let updated;

      await mongoose.connection.transaction(
        async session=>{

          const current = await Product.findById(req.params.id)
            .session(session);

          if(!current) {
            fail(404,"Product not found");
          }

          const prepared = await prepareProductUpdate(

            current,

            parsed.data,

            async variantId=>{

              const activeOrder = await Order.exists({

                status:{
                  $in:[
                    "pending",
                    "confirmed",
                    "processing",
                    "shipped"
                  ]
                },

                items:{
                  $elemMatch:{
                    productId:current._id,
                    variantId:variantId || null
                  }
                }

              }).session(session);

              return Boolean(activeOrder);
            }
          );

          current.set(prepared);

          await current.save({session});

          updated = current;

        },
        {readPreference:"primary"}
      );

      return res.json({
        success:true,
        item:updated
      });
    }

    item.set(parsed.data);

    await item.save();

    res.json({success:true,item});

  } catch(error) {
    handle(error,res,next);
  }
});

router.delete("/:resource/:id", async (req,res,next) => {
  try {

    const type = req.params.resource;
    const {model} = getResource(type);
    const id = req.params.id;

    validateId(id);

    const item = await model.findById(id);

    if (!item) fail(404,"Record not found");

    if (type === "products") {

      item.isActive = false;
      await item.save();

      return res.json({
        success:true,
        message:"Product archived"
      });
    }

    if (type === "categories") {

      const [products,children,sections] =
        await Promise.all([
          Product.exists({category:id}),
          Category.exists({parent:id}),
          HomeSection.exists({category:id})
        ]);

      if (products || children || sections) {
        fail(409,"Category is in use. Deactivate it instead.");
      }
    }

    if (
      type === "brands" &&
      await Product.exists({brand:id})
    ) {
      fail(409,"Brand is in use. Deactivate it instead.");
    }

    await item.deleteOne();

    res.json({
      success:true,
      message:"Record deleted"
    });

  } catch(error) {
    handle(error,res,next);
  }
});

export default router;

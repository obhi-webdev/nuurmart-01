import express from "express";
import mongoose from "mongoose";
import {z} from "zod";

import HomeSection from "../models/HomeSection.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  sectionSchema,
  cleanSection
} from "../services/homepageSections.js";

const router = express.Router();

router.use(requireAdmin);

router.use((req,res,next)=>{
  res.set("Cache-Control","no-store");
  next();
});

function fail(res,status,message) {

  return res.status(status).json({
    success:false,
    message
  });

}

async function referencesValid(input) {

  if(input.category) {

    if(!await Category.exists({
      _id:input.category,
      isActive:true
    })) return false;

  }

  if(input.products.length) {

    const count = await Product.countDocuments({
      _id:{$in:input.products},
      isActive:true
    });

    if(count!==input.products.length) {
      return false;
    }

  }

  return true;

}

router.get("/",async(req,res,next)=>{

  try {

    const sections = await HomeSection.find({})
      .sort({sortOrder:1,_id:1})
      .populate("products","name sku isActive")
      .populate("category","name slug isActive")
      .lean();

    res.json({
      success:true,
      sections
    });

  } catch(error) {
    next(error);
  }

});

router.post("/",trustedOrigin,async(req,res,next)=>{

  try {

    const parsed = sectionSchema.safeParse(req.body);

    if(!parsed.success) {

      return fail(
        res,400,
        parsed.error.issues[0]?.message ||
        "Invalid homepage section"
      );

    }

    const data = cleanSection(parsed.data);

    if(!await referencesValid(data)) {
      return fail(res,400,"Invalid or inactive catalog selection");
    }

    const id = new mongoose.Types.ObjectId();

    const section = await HomeSection.create({
      ...data,
      _id:id,
      slug:"section-"+String(id)
    });

    res.status(201).json({
      success:true,
      section
    });

  } catch(error) {
    next(error);
  }

});

router.put("/:id",trustedOrigin,async(req,res,next)=>{

  try {

    if(!mongoose.isObjectIdOrHexString(req.params.id)) {
      return fail(res,400,"Invalid section ID");
    }

    const parsed = sectionSchema.safeParse(req.body);

    if(!parsed.success) {
      return fail(
        res,400,
        parsed.error.issues[0]?.message ||
        "Invalid homepage section"
      );
    }

    const data = cleanSection(parsed.data);

    if(!await referencesValid(data)) {
      return fail(res,400,"Invalid or inactive catalog selection");
    }

    const section = await HomeSection.findByIdAndUpdate(
      req.params.id,
      {$set:data},
      {returnDocument:"after",runValidators:true}
    );

    if(!section) {
      return fail(res,404,"Section not found");
    }

    res.json({
      success:true,
      section
    });

  } catch(error) {
    next(error);
  }

});

router.patch("/:id/visibility",trustedOrigin,async(req,res,next)=>{

  try {

    const parsed = z.object({
      isActive:z.boolean()
    }).strict().safeParse(req.body);

    if(
      !parsed.success ||
      !mongoose.isObjectIdOrHexString(req.params.id)
    ) {
      return fail(res,400,"Invalid visibility request");
    }

    const section = await HomeSection.findByIdAndUpdate(
      req.params.id,
      {$set:{isActive:parsed.data.isActive}},
      {returnDocument:"after",runValidators:true}
    );

    if(!section) {
      return fail(res,404,"Section not found");
    }

    res.json({
      success:true,
      section
    });

  } catch(error) {
    next(error);
  }

});

router.post("/reorder",trustedOrigin,async(req,res,next)=>{

  const id = z.string().regex(/^[a-f0-9]{24}$/);

  const parsed = z.object({
    expected:z.array(id).max(1000),
    ids:z.array(id).max(1000)
  }).strict().safeParse(req.body);

  if(!parsed.success) {
    return fail(res,400,"Invalid section order");
  }

  const {expected,ids} = parsed.data;

  if(
    ids.length!==expected.length ||
    new Set(ids).size!==ids.length ||
    new Set(expected).size!==expected.length ||
    !ids.every(value=>expected.includes(value))
  ) {
    return fail(res,400,"Invalid section order");
  }

  const session = await mongoose.startSession();

  try {

    await session.withTransaction(async()=>{

      const records = await HomeSection.find({})
        .sort({sortOrder:1,_id:1})
        .select("_id")
        .session(session)
        .lean();

      const current = records.map(item=>String(item._id));

      if(
        current.length!==expected.length ||
        current.some((value,index)=>value!==expected[index])
      ) {
        const error = new Error("Homepage order changed");
        error.code = "STALE_HOMEPAGE_ORDER";
        throw error;
      }

      if(ids.length) {

        await HomeSection.bulkWrite(
          ids.map((value,index)=>({
            updateOne:{
              filter:{_id:value},
              update:{$set:{sortOrder:index*10}}
            }
          })),
          {session}
        );

      }

    });

    res.json({
      success:true
    });

  } catch(error) {

    if(error.code==="STALE_HOMEPAGE_ORDER") {
      return fail(
        res,409,
        "Homepage changed. Refresh and try again."
      );
    }

    next(error);

  } finally {
    await session.endSession();
  }

});

export default router;

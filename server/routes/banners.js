import express from "express";
import Banner from "../models/Banner.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  bannerSchema,
  reorderSchema
} from "../validators/banner.js";

const router = express.Router();

router.use(requireAdmin);

router.use((req,res,next) => {

  res.set("Cache-Control","no-store");

  if (["POST","PUT","PATCH","DELETE"].includes(req.method)) {
    return trustedOrigin(req,res,next);
  }

  next();

});

function validationError(res,parsed) {

  return res.status(400).json({
    success:false,
    message:"Invalid banner information",
    errors:parsed.error.issues.map(issue=>({
      field:issue.path.join("."),
      message:issue.message
    }))
  });

}

router.get("/",async (req,res,next) => {

  try {

    const items = await Banner.find()
      .sort({sortOrder:1,_id:1});

    res.json({
      success:true,
      items
    });

  } catch(error) {
    next(error);
  }

});

router.post("/",async (req,res,next) => {

  try {

    const parsed = bannerSchema.safeParse(req.body);

    if (!parsed.success) {
      return validationError(res,parsed);
    }

    const item = await Banner.create(parsed.data);

    res.status(201).json({
      success:true,
      item
    });

  } catch(error) {
    next(error);
  }

});

router.put("/order",async (req,res,next) => {

  try {

    const parsed = reorderSchema.safeParse(req.body);

    if (!parsed.success) {
      return validationError(res,parsed);
    }

    const {position,ids} = parsed.data;

    if (new Set(ids).size !== ids.length) {

      return res.status(400).json({
        success:false,
        message:"Duplicate banner IDs"
      });

    }

    const existing = await Banner.find({position})
      .select("_id")
      .lean();

    const currentIds = new Set(
      existing.map(item=>String(item._id))
    );

    if (
      existing.length !== ids.length ||
      !ids.every(id=>currentIds.has(id))
    ) {

      return res.status(409).json({
        success:false,
        message:"Banner list changed. Refresh and try again."
      });

    }

    await Banner.bulkWrite(

      ids.map((id,index)=>({

        updateOne:{
          filter:{_id:id,position},
          update:{
            $set:{sortOrder:(index+1)*10}
          }
        }

      }))

    );

    res.json({
      success:true,
      message:"Banner order updated"
    });

  } catch(error) {
    next(error);
  }

});

router.param("id",(req,res,next,id) => {

  if (!/^[a-fA-F0-9]{24}$/.test(id)) {

    return res.status(400).json({
      success:false,
      message:"Invalid banner ID"
    });

  }

  next();

});

router.put("/:id",async (req,res,next) => {

  try {

    const parsed = bannerSchema.safeParse(req.body);

    if (!parsed.success) {
      return validationError(res,parsed);
    }

    const item = await Banner.findByIdAndUpdate(
      req.params.id,
      {$set:parsed.data},
      {new:true,runValidators:true}
    );

    if (!item) {

      return res.status(404).json({
        success:false,
        message:"Banner not found"
      });

    }

    res.json({
      success:true,
      item
    });

  } catch(error) {
    next(error);
  }

});

router.patch("/:id/status",async (req,res,next) => {

  try {

    if (typeof req.body?.isActive !== "boolean") {

      return res.status(400).json({
        success:false,
        message:"Invalid banner status"
      });

    }

    const item = await Banner.findByIdAndUpdate(
      req.params.id,
      {$set:{isActive:req.body.isActive}},
      {new:true,runValidators:true}
    );

    if (!item) {

      return res.status(404).json({
        success:false,
        message:"Banner not found"
      });

    }

    res.json({
      success:true,
      item
    });

  } catch(error) {
    next(error);
  }

});

router.delete("/:id",async (req,res,next) => {

  try {

    const item = await Banner.findByIdAndDelete(
      req.params.id
    );

    if (!item) {

      return res.status(404).json({
        success:false,
        message:"Banner not found"
      });

    }

    res.json({
      success:true,
      message:"Banner deleted"
    });

  } catch(error) {
    next(error);
  }

});

export default router;

import express from "express";

import Coupon from "../models/Coupon.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  couponCodeSchema,
  couponCreateSchema,
  couponSettingsSchema
} from "../services/couponPricing.js";

const router=express.Router();

router.use(requireAdmin);

router.use((req,res,next)=>{
  res.set("Cache-Control","private, no-store");
  next();
});

router.get("/",async(req,res,next)=>{

  try{

    const page=Number(req.query.page ?? 1);

    const search=String(
      req.query.search || ""
    ).trim();

    if(
      !Number.isInteger(page) ||
      page<1 ||
      page>10000 ||
      search.length>80
    ){
      return res.status(400).json({
        success:false,
        message:"Invalid search information"
      });
    }

    const escaped=search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const filter=search
      ? {
          $or:[
            {_id:{$regex:escaped,$options:"i"}},
            {name:{$regex:escaped,$options:"i"}}
          ]
        }
      : {};

    const [coupons,total]=await Promise.all([

      Coupon.find(filter)
        .sort({createdAt:-1,_id:1})
        .skip((page-1)*20)
        .limit(20)
        .lean(),

      Coupon.countDocuments(filter)

    ]);

    res.json({
      success:true,
      coupons,
      total,
      page,
      pages:Math.max(1,Math.ceil(total/20))
    });

  }catch(error){

    next(error);

  }

});

router.post("/",trustedOrigin,async(req,res,next)=>{

  try{

    const parsed=couponCreateSchema.safeParse(req.body);

    if(!parsed.success){

      return res.status(400).json({
        success:false,
        message:"Invalid coupon settings"
      });

    }

    const {code,settings}=parsed.data;

    const coupon=await Coupon.create({
      _id:code,
      ...settings,
      usedCount:0
    });

    res.status(201).json({
      success:true,
      coupon
    });

  }catch(error){

    if(error.code===11000){

      return res.status(409).json({
        success:false,
        message:"Coupon code already exists"
      });

    }

    next(error);

  }

});

router.patch("/:code",trustedOrigin,async(req,res,next)=>{

  try{

    const code=couponCodeSchema.safeParse(req.params.code);

    const parsed=couponSettingsSchema.safeParse(req.body);

    if(!code.success || !parsed.success){

      return res.status(400).json({
        success:false,
        message:"Invalid coupon settings"
      });

    }

    const settings=parsed.data;

    const filter={_id:code.data};

    if(settings.usageLimit!==null){

      filter.usedCount={$lte:settings.usageLimit};

    }

    const coupon=await Coupon.findOneAndUpdate(
      filter,
      {$set:settings},
      {
        returnDocument:"after",
        runValidators:true
      }
    );

    if(!coupon){

      return res.status(409).json({
        success:false,
        message:"Coupon not found or usage limit is below current usage"
      });

    }

    res.json({
      success:true,
      coupon
    });

  }catch(error){

    next(error);

  }

});

export default router;

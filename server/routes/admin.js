import express from "express";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import {
  parseSalesRange,
  getSalesAnalytics
} from "../services/salesAnalytics.js";
import Order from "../models/Order.js";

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
      lowStock,
      orders,
      revenueData,
      recentOrders
    ] = await Promise.all([
      Product.countDocuments(),
      Category.countDocuments(),
      Brand.countDocuments(),
      Order.aggregate([
        {
          $match:{
            "customer.phone":{
              $type:"string",
              $ne:""
            }
          }
        },
        {$group:{_id:"$customer.phone"}},
        {$count:"total"}
      ]),
      Product.countDocuments({
        isActive: true,
        $or:[
          {
            stock:{$lte:5},
            "variants.0":{$exists:false}
          },
          {
            variants:{
              $elemMatch:{stock:{$lte:5}}
            }
          }
        ]
      }),

      Order.countDocuments(),

      Order.aggregate([
        {
          $match:{
            status:"delivered",
            paymentStatus:"paid"
          }
        },
        {
          $group:{
            _id:null,
            amount:{$sum:"$totalMinor"}
          }
        }
      ]),

      Order.find({})
        .select("orderNumber status paymentStatus totalMinor createdAt")
        .sort({createdAt:-1,_id:-1})
        .limit(5)
        .lean()

    ]);

    res.set("Cache-Control","private, no-store");

    res.json({
      success: true,
      stats: {
        products,
        categories,
        brands,
        customers:customers[0]?.total || 0,
        recentOrders,
        lowStock,
        orders,
        revenue:(revenueData[0]?.amount || 0)/100
      }
    });

  } catch (error) {
    next(error);
  }
});

router.get("/analytics",async(req,res,next)=>{

  res.set("Cache-Control","private, no-store");

  let range;

  try {
    range = parseSalesRange(req.query.from,req.query.to);
  } catch(error) {
    return res.status(400).json({
      success:false,
      message:error.message
    });
  }

  try{

    const analytics = await getSalesAnalytics(range);

    res.json({
      success:true,
      analytics
    });

  }catch(error){

    next(error);

  }
});

export default router;

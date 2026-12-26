import express from "express";
import Order from "../models/Order.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

const router = express.Router();

router.use(requireAdmin);

router.use((req,res,next)=>{
  res.set("Cache-Control","private, no-store");
  next();
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
}

router.post("/search",trustedOrigin,async(req,res,next)=>{
  try {

    const search = String(req.body?.search ?? "").trim();
    const page = Number(req.body?.page ?? 1);

    if (
      search.length > 80 ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > 10000
    ) {
      return res.status(400).json({
        success:false,
        message:"Invalid search parameters"
      });
    }

    const limit = 20;

    const pipeline = [
      {
        $match:{
          "customer.phone":{
            $type:"string",
            $ne:""
          }
        }
      },
      {$sort:{createdAt:-1,_id:-1}},
      {
        $group:{
          _id:"$customer.phone",
          name:{$first:"$customer.name"},
          lastOrder:{$first:"$createdAt"},
          totalOrders:{$sum:1},
          deliveredOrders:{
            $sum:{
              $cond:[
                {$eq:["$status","delivered"]},1,0
              ]
            }
          },
          cancelledOrders:{
            $sum:{
              $cond:[
                {$eq:["$status","cancelled"]},1,0
              ]
            }
          },
          totalSpentMinor:{
            $sum:{
              $cond:[
                {
                  $and:[
                    {$eq:["$status","delivered"]},
                    {$eq:["$paymentStatus","paid"]}
                  ]
                },
                "$totalMinor",
                0
              ]
            }
          }
        }
      }
    ];

    if(search) {

      const regex = new RegExp(escapeRegex(search),"i");

      pipeline.push({
        $match:{
          $or:[
            {_id:regex},
            {name:regex}
          ]
        }
      });
    }

    pipeline.push(
      {
        $facet:{
          customers:[
            {$sort:{lastOrder:-1,_id:1}},
            {$skip:(page-1)*limit},
            {$limit:limit},
            {
              $project:{
                _id:0,
                phone:"$_id",
                name:1,
                lastOrder:1,
                totalOrders:1,
                deliveredOrders:1,
                cancelledOrders:1,
                totalSpentMinor:1
              }
            }
          ],
          count:[{$count:"total"}]
        }
      }
    );

    const [result] = await Order.aggregate(pipeline)
      .allowDiskUse(true)
      .option({maxTimeMS:15000});

    const total = result?.count?.[0]?.total || 0;

    res.json({
      success:true,
      customers:result?.customers || [],
      total,
      page,
      pages:Math.max(1,Math.ceil(total/limit))
    });

  } catch(error) {
    next(error);
  }
});

router.post("/history",trustedOrigin,async(req,res,next)=>{
  try {

    const phone = String(req.body?.phone ?? "").trim();
    const page = Number(req.body?.page ?? 1);

    if(
      !/^\+?[0-9]{8,15}$/.test(phone) ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > 10000
    ){
      return res.status(400).json({
        success:false,
        message:"Invalid customer history request"
      });
    }

    const filter = {"customer.phone":phone};
    const limit = 20;

    const [orders,total] = await Promise.all([
      Order.find(filter)
        .select(
          "orderNumber status paymentStatus totalMinor createdAt"
        )
        .sort({createdAt:-1,_id:-1})
        .skip((page-1)*limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    res.json({
      success:true,
      orders,
      total,
      page,
      pages:Math.max(1,Math.ceil(total/limit))
    });

  } catch(error) {
    next(error);
  }
});

export default router;

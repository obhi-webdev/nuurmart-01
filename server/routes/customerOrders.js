
import express from "express";

import Order from "../models/Order.js";

import {
  requireCustomer
} from "../middleware/customerAuth.js";

const router=express.Router();

export function parseOrderPage(value){

  if(value===undefined) return 1;

  if(
    typeof value!=="string" ||
    !/^[1-9]\d{0,2}$/.test(value)
  ) return null;

  return Number(value);

}

export function customerOrderView(order){

  return {

    orderNumber:order.orderNumber,

    createdAt:order.createdAt,

    status:order.status,

    paymentStatus:order.paymentStatus,

    paymentMethod:order.paymentMethod,

    subtotalMinor:order.subtotalMinor,

    discountMinor:order.discountMinor ?? 0,

    couponCode:order.couponCode || null,

    deliveryChargeMinor:order.deliveryChargeMinor,

    totalMinor:order.totalMinor,

    currency:order.currency || "BDT",

    items:(order.items || []).map(item=>({

      name:item.name,

      variantName:item.variantName || "",

      quantity:item.quantity,

      unitPriceMinor:item.unitPriceMinor,

      lineTotalMinor:item.lineTotalMinor,

      netLineTotalMinor:
        item.netLineTotalMinor ?? item.lineTotalMinor

    }))

  };

}

router.get("/",requireCustomer,async(req,res,next)=>{

  try{

    res.set("Cache-Control","no-store");

    const page=parseOrderPage(req.query.page);

    if(page===null){

      return res.status(400).json({
        success:false,
        message:"Invalid page number"
      });

    }

    const pageSize=10;

    const rows=await Order.find({
      customerAccountId:req.customer._id
    })
      .select(
        "orderNumber createdAt status paymentStatus "+
        "paymentMethod subtotalMinor discountMinor "+
        "couponCode deliveryChargeMinor totalMinor "+
        "currency items.name items.variantName "+
        "items.quantity items.unitPriceMinor "+
        "items.lineTotalMinor items.netLineTotalMinor"
      )
      .sort({createdAt:-1,_id:-1})
      .skip((page-1)*pageSize)
      .limit(pageSize+1)
      .lean();

    res.json({

      success:true,

      page,

      hasMore:rows.length>pageSize,

      orders:rows
        .slice(0,pageSize)
        .map(customerOrderView)

    });

  }catch(error){

    next(error);

  }

});

export default router;

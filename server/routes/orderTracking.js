import express from "express";
import {rateLimit} from "express-rate-limit";

import Order from "../models/Order.js";

import {
  trustedOrigin
} from "../middleware/adminAuth.js";

const router=express.Router();

const limiter=rateLimit({
  windowMs:15*60*1000,
  limit:15,
  standardHeaders:true,
  legacyHeaders:false,
  message:{
    success:false,
    message:"Too many tracking requests. Please try again later."
  }
});

const statuses=new Set([
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled"
]);

export function normalizeTrackingPhone(value){

  if(typeof value!=="string" || value.length>25){
    return null;
  }

  const phone=value.trim()
    .replace(/[\s-]/g,"")
    .replace(/^\+?88/,"");

  return /^01[3-9]\d{8}$/.test(phone)
    ? phone
    : null;
}

export function normalizeTrackingOrder(value){

  if(typeof value!=="string" || value.length>40){
    return null;
  }

  const number=value.trim();

  if(!/^NM-[a-f0-9]{24}$/i.test(number)){
    return null;
  }

  return "NM-"+number.slice(3).toLowerCase();
}

router.use((req,res,next)=>{

  res.set("Cache-Control","private, no-store");
  res.set("X-Robots-Tag","noindex, nofollow");

  next();

});

router.post("/",limiter,trustedOrigin,async(req,res,next)=>{

  try{

    const number=normalizeTrackingOrder(req.body?.orderNumber);
    const phone=normalizeTrackingPhone(req.body?.phone);

    if(!number || !phone){

      return res.status(400).json({
        success:false,
        message:"Enter a valid order number and mobile number."
      });

    }

    const order=await Order.findOne({

      orderNumber:{
        $in:[
          number,
          "NM-"+number.slice(3).toUpperCase()
        ]
      },

      "customer.phone":{
        $in:[
          phone,
          "88"+phone,
          "+88"+phone
        ]
      }

    })
      .select(
        "orderNumber status paymentStatus createdAt "+
        "statusHistory.to statusHistory.changedAt"
      )
      .lean();

    if(!order){

      return res.status(404).json({
        success:false,
        message:"No matching order found. Check your order number and mobile number."
      });

    }

    const history=(order.statusHistory || [])
      .filter(item=>statuses.has(item.to))
      .map(item=>({
        status:item.to,
        date:item.changedAt
      }))
      .sort((a,b)=>new Date(a.date)-new Date(b.date));

    res.json({
      success:true,

      order:{
        orderNumber:order.orderNumber,
        status:order.status,
        paymentStatus:order.paymentStatus,
        placedAt:order.createdAt,
        history
      }
    });

  }catch(error){

    next(error);

  }

});

export default router;

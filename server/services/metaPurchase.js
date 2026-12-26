import crypto from "node:crypto";

import Order from "../models/Order.js";
import Settings from "../models/Settings.js";
import MetaConfig from "../models/MetaConfig.js";

import {sendMetaEvent} from "./metaCapi.js";

import {
  buildMetaUserData,
  buildEventURL
} from "./metaEventData.js";

import {
  buildCommerceData
} from "./metaCommerce.js";

const MAX_AGE=24*60*60*1000;
const LOCK_AGE=2*60*1000;

export function purchaseEventId(orderId){

  return "nm-"+crypto
    .createHash("sha256")
    .update("nuurmart:purchase:"+String(orderId))
    .digest("hex");

}

export function getPurchaseTracking(order,now=Date.now()){

  try{

    if(
      !order ||
      order.metaPurchaseConsent!==true ||
      !/^[0-9]{5,25}$/.test(order.metaPurchasePixelId || "") ||
      order.status==="cancelled" ||
      order.currency!=="BDT" ||
      !order._id ||
      !Array.isArray(order.items) ||
      !order.items.length
    ){
      return null;
    }

    const created=new Date(order.createdAt).getTime();

    if(
      !Number.isFinite(created) ||
      created>now+60000 ||
      now-created>MAX_AGE
    ){
      return null;
    }

    const discountMinor=order.discountMinor ?? 0;

    if(
      !Number.isSafeInteger(discountMinor) ||
      discountMinor<0 ||
      discountMinor>order.subtotalMinor ||
      !Number.isSafeInteger(order.subtotalMinor) ||
      !Number.isSafeInteger(order.deliveryChargeMinor) ||
      !Number.isSafeInteger(order.totalMinor) ||
      order.subtotalMinor<0 ||
      order.deliveryChargeMinor<0 ||
      order.totalMinor<0 ||
      order.subtotalMinor-discountMinor+
        order.deliveryChargeMinor!==order.totalMinor
    ){
      return null;
    }

    const lines=[];

    let subtotal=0;
    let netSubtotal=0;

    for(const item of order.items){

      const id=String(item.productId || "");
      const quantity=item.quantity;
      const price=item.unitPriceMinor;

      if(
        !/^[a-f0-9]{24}$/i.test(id) ||
        !Number.isInteger(quantity) ||
        quantity<1 ||
        quantity>100 ||
        !Number.isSafeInteger(price) ||
        price<0 ||
        !Number.isSafeInteger(price*quantity) ||
        price*quantity!==item.lineTotalMinor
      ){
        return null;
      }

      subtotal+=price*quantity;

      const netLineTotal=item.netLineTotalMinor ??
        item.lineTotalMinor;

      if(
        !Number.isSafeInteger(netLineTotal) ||
        netLineTotal<0 ||
        netLineTotal>item.lineTotalMinor
      ){
        return null;
      }

      netSubtotal+=netLineTotal;

      lines.push({
        id,
        quantity,
        item_price:price/100
      });

    }

    if(
      !Number.isSafeInteger(subtotal) ||
      subtotal!==order.subtotalMinor ||
      !Number.isSafeInteger(netSubtotal) ||
      netSubtotal!==order.subtotalMinor-discountMinor
    ){
      return null;
    }

    return {

      pixelId:order.metaPurchasePixelId,

      eventId:purchaseEventId(order._id),

      eventTime:Math.floor(created/1000),

      customData:{
        ...buildCommerceData(lines),
        value:order.totalMinor/100,
        currency:"BDT"
      }

    };

  }catch{

    return null;

  }

}

export async function deliverOrderPurchase(req,requestId){

  let claimed=false;

  const claimId=crypto.randomUUID();

  try{

    // Tracking must not occur without current permission.

    if(
      req.cookies?.nuurmart_marketing_consent!=="accepted"
    ){
      return "skipped";
    }

    const order=await Order.findById(requestId)
      .select(
        "items currency status subtotalMinor "+
        "deliveryChargeMinor discountMinor totalMinor createdAt "+
        "+metaPurchaseConsent +metaPurchasePixelId "+
        "+metaPurchaseSentAt"
      )
      .lean();

    const tracking=getPurchaseTracking(order);

    if(!tracking){
      return "skipped";
    }

    if(order.metaPurchaseSentAt){
      return "already-sent";
    }

    const [settings,config]=await Promise.all([

      Settings.findOne({key:"website"})
        .select("metaPixelId metaPixelEnabled"),

      MetaConfig.findById("meta")
        .select("+encryptedToken")

    ]);

    if(
      !settings?.metaPixelEnabled ||
      !config?.enabled ||
      !config.encryptedToken ||
      settings.metaPixelId!==tracking.pixelId ||
      config.pixelId!==tracking.pixelId
    ){
      return "skipped";
    }

    const requestOrigin=req.get("origin");

    const sourceURL=buildEventURL(
      requestOrigin,"/checkout"
    );

    if(!sourceURL){
      return "skipped";
    }

    const hostname=new URL(requestOrigin).hostname;

    const localhost=[
      "localhost",
      "127.0.0.1",
      "[::1]"
    ].includes(hostname);

    if(
      localhost &&
      (
        process.env.NODE_ENV==="production" ||
        !config.testEventCode
      )
    ){
      return "skipped";
    }

    const userData=buildMetaUserData(req);

    if(!userData.client_user_agent){
      return "skipped";
    }

    // Atomic claim avoids simultaneous CAPI submissions.

    const now=new Date();

    const claim=await Order.findOneAndUpdate(
      {
        _id:requestId,

        status:{$ne:"cancelled"},

        metaPurchaseConsent:true,

        metaPurchasePixelId:tracking.pixelId,

        metaPurchaseSentAt:{$exists:false},

        $or:[
          {metaPurchaseClaim:{$exists:false}},
          {
            "metaPurchaseClaim.at":{
              $lt:new Date(now.getTime()-LOCK_AGE)
            }
          }
        ]
      },
      {
        $set:{
          metaPurchaseClaim:{
            id:claimId,
            at:now
          }
        }
      },
      {
        returnDocument:"after",
        timestamps:false
      }
    ).select("_id").lean();

    if(!claim){
      return "already-claimed";
    }

    claimed=true;

    const result=await sendMetaEvent(
      config,
      {
        event_name:"Purchase",
        event_time:tracking.eventTime,
        event_id:tracking.eventId,
        event_source_url:sourceURL,
        action_source:"website",
        user_data:userData,
        custom_data:tracking.customData
      },
      localhost?config.testEventCode:""
    );

    if(!result.success){

      console.warn(
        "Purchase CAPI delivery unsuccessful"
      );

      return "failed";
    }

    await Order.updateOne(
      {
        _id:requestId,
        "metaPurchaseClaim.id":claimId
      },
      {
        $set:{
          metaPurchaseSentAt:new Date()
        },
        $unset:{
          metaPurchaseClaim:1
        }
      },
      {
        timestamps:false
      }
    );

    claimed=false;

    return "sent";

  }catch{

    // An advertising service failure never rejects an order.

    console.warn(
      "Purchase tracking temporarily unavailable"
    );

    return "failed";

  }finally{

    if(claimed){

      try{

        await Order.updateOne(
          {
            _id:requestId,
            "metaPurchaseClaim.id":claimId
          },
          {
            $unset:{metaPurchaseClaim:1}
          },
          {
            timestamps:false
          }
        );

      }catch{

        // The short claim expires for a later receipt retry.

        console.warn(
          "Purchase tracking claim cleanup deferred"
        );

      }

    }

  }

}

import User from "../models/User.js";

import {
  CUSTOMER_COOKIE,
  verifyCustomerToken
} from "../services/customerSession.js";

export async function loadCustomer(token){

  if(!token)return null;

  let payload;

  try{

    payload=verifyCustomerToken(token);

  }catch{

    return null;

  }

  const customer=await User.findOne({

    _id:payload.sub,

    role:"customer",

    isActive:true,

    tokenVersion:payload.ver

  }).select("+tokenVersion");

  return customer||null;

}

export async function requireCustomer(req,res,next){

  res.set("Cache-Control","private, no-store");

  try{

    const customer=await loadCustomer(
      req.cookies?.[CUSTOMER_COOKIE]
    );

    if(!customer){

      return res.status(401).json({

        success:false,

        message:"Please sign in to your account"

      });

    }

    req.customer=customer;

    next();

  }catch(error){

    next(error);

  }

}


import crypto from "node:crypto";

import User from "../models/User.js";

import {
  isMailConfigured,
  sendAccountEmail
} from "./accountMail.js";

export const RESET_TTL=20*60*1000;
export const VERIFY_TTL=24*60*60*1000;
export const SEND_COOLDOWN=60*1000;

export function hashActionToken(token){

  if(
    typeof token!=="string" ||
    !/^[a-f0-9]{64}$/.test(token)
  ){
    return null;
  }

  return crypto.createHash("sha256")
    .update(token)
    .digest("hex");

}

export function makeActionToken(){

  const token=crypto.randomBytes(32)
    .toString("hex");

  return {
    token,
    hash:hashActionToken(token)
  };

}

function cooldown(field,now){

  return [
    {[field]:null},
    {[field]:{
      $lte:new Date(now.getTime()-SEND_COOLDOWN)
    }}
  ];

}

export async function issuePasswordReset(email){

  const customer=await User.findOne({

    email,
    role:"customer",
    isActive:true

  }).select("+tokenVersion");

  if(!customer)return null;

  const now=new Date();
  const action=makeActionToken();

  const result=await User.updateOne({

    _id:customer._id,
    email,
    role:"customer",
    isActive:true,
    tokenVersion:customer.tokenVersion,

    $or:cooldown(
      "passwordResetRequestedAt",now
    )

  },{

    $set:{

      passwordResetTokenHash:action.hash,

      passwordResetExpiresAt:
        new Date(now.getTime()+RESET_TTL),

      passwordResetRequestedAt:now,

      passwordResetVersion:
        customer.tokenVersion

    }

  });

  if(result.modifiedCount!==1)return null;

  return {
    purpose:"reset",
    to:customer.email,
    token:action.token
  };

}

export async function issueEmailVerification(id){

  const now=new Date();
  const action=makeActionToken();

  const customer=await User.findOneAndUpdate({

    _id:id,
    role:"customer",
    isActive:true,
    emailVerifiedAt:null,

    $or:cooldown(
      "emailVerificationRequestedAt",now
    )

  },{

    $set:{

      emailVerificationTokenHash:action.hash,

      emailVerificationExpiresAt:
        new Date(now.getTime()+VERIFY_TTL),

      emailVerificationRequestedAt:now

    }

  },{

    returnDocument:"after"

  }).select("email");

  if(!customer)return null;

  return {
    purpose:"verify",
    to:customer.email,
    token:action.token
  };

}

export function queueAccountMail(
  action,
  mailer=sendAccountEmail
){

  if(!action)return;

  Promise.resolve()
    .then(()=>mailer(action))
    .catch(()=>{
      console.error("Account email delivery unsuccessful");
    });

}

export async function queueInitialVerification(id){

  if(!isMailConfigured())return;

  try{

    const action=await issueEmailVerification(id);

    queueAccountMail(action);

  }catch{

    console.error("Initial email verification unavailable");

  }

}

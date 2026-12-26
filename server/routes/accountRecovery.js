
import express from "express";
import bcrypt from "bcryptjs";
import {z} from "zod";
import {rateLimit} from "express-rate-limit";

import User from "../models/User.js";

import {trustedOrigin} from "../middleware/adminAuth.js";
import {requireCustomer} from "../middleware/customerAuth.js";

import {
  emailSchema,
  passwordSchema
} from "../services/customerValidation.js";

import {
  clearCustomerCookie
} from "../services/customerSession.js";

import {
  hashActionToken,
  issuePasswordReset,
  issueEmailVerification,
  queueAccountMail
} from "../services/accountRecovery.js";

import {
  isMailConfigured,
  sendAccountEmail
} from "../services/accountMail.js";

export const actionTokenSchema=
  z.string().regex(/^[a-f0-9]{64}$/);

export const forgotSchema=z.object({
  email:emailSchema
}).strict();

export const verifySchema=z.object({
  token:actionTokenSchema
}).strict();

export const resetSchema=z.object({
  token:actionTokenSchema,
  password:passwordSchema
}).strict();

const genericResetMessage=
  "If an eligible account exists, a password reset email will be sent.";

const genericVerifyMessage=
  "If verification is required, an email will be sent.";

function limiter(limit,windowMs){

  return rateLimit({

    windowMs,
    limit,
    standardHeaders:true,
    legacyHeaders:false,

    message:{
      success:false,
      message:"Too many requests. Please try again later."
    }

  });

}

function invalid(res){

  return res.status(400).json({
    success:false,
    message:"Invalid request or expired link"
  });

}

function unavailable(res){

  return res.status(503).json({
    success:false,
    message:"Email service is temporarily unavailable"
  });

}

export function createRecoveryRouter({

  mailer=sendAccountEmail,
  configured=isMailConfigured

}={}){

  const router=express.Router();

  const forgotLimiter=limiter(5,15*60*1000);
  const resendLimiter=limiter(5,15*60*1000);
  const resetLimiter=limiter(10,15*60*1000);
  const verifyLimiter=limiter(10,15*60*1000);

  router.use((req,res,next)=>{

    res.set("Cache-Control","private, no-store");

    next();

  });

  router.get("/status",(req,res)=>{

    res.json({
      success:true,
      enabled:configured()
    });

  });

  router.post(
    "/forgot-password",
    trustedOrigin,
    forgotLimiter,

    async(req,res,next)=>{

      try{

        const parsed=forgotSchema.safeParse(req.body);

        if(!parsed.success)return invalid(res);

        if(!configured())return unavailable(res);

        const action=await issuePasswordReset(
          parsed.data.email
        );

        res.status(202).json({
          success:true,
          message:genericResetMessage
        });

        queueAccountMail(action,mailer);

      }catch(error){

        next(error);

      }

    }
  );

  router.post(
    "/resend-verification",
    trustedOrigin,
    resendLimiter,
    requireCustomer,

    async(req,res,next)=>{

      try{

        if(
          !z.object({}).strict()
            .safeParse(req.body||{}).success
        ){
          return invalid(res);
        }

        if(!configured())return unavailable(res);

        const action=await issueEmailVerification(
          req.customer._id
        );

        res.status(202).json({
          success:true,
          message:genericVerifyMessage
        });

        queueAccountMail(action,mailer);

      }catch(error){

        next(error);

      }

    }
  );

  router.post(
    "/verify-email",
    trustedOrigin,
    verifyLimiter,

    async(req,res,next)=>{

      try{

        const parsed=verifySchema.safeParse(req.body);

        if(!parsed.success)return invalid(res);

        const result=await User.updateOne({

          role:"customer",
          isActive:true,
          emailVerifiedAt:null,

          emailVerificationTokenHash:
            hashActionToken(parsed.data.token),

          emailVerificationExpiresAt:{
            $gt:new Date()
          }

        },{

          $set:{
            emailVerifiedAt:new Date()
          },

          $unset:{
            emailVerificationTokenHash:1,
            emailVerificationExpiresAt:1
          }

        });

        if(result.modifiedCount!==1){
          return invalid(res);
        }

        res.json({
          success:true,
          message:"Email verified successfully"
        });

      }catch(error){

        next(error);

      }

    }
  );

  router.post(
    "/reset-password",
    trustedOrigin,
    resetLimiter,

    async(req,res,next)=>{

      try{

        const parsed=resetSchema.safeParse(req.body);

        if(!parsed.success)return invalid(res);

        const hash=hashActionToken(parsed.data.token);

        const customer=await User.findOne({

          role:"customer",
          isActive:true,

          passwordResetTokenHash:hash,

          passwordResetExpiresAt:{
            $gt:new Date()
          }

        }).select(
          "+tokenVersion +passwordResetVersion"
        );

        if(
          !customer ||
          customer.tokenVersion!==customer.passwordResetVersion
        ){
          return invalid(res);
        }

        const passwordHash=await bcrypt.hash(
          parsed.data.password,
          12
        );

        const result=await User.updateOne({

          _id:customer._id,
          role:"customer",
          isActive:true,

          tokenVersion:customer.tokenVersion,

          passwordResetVersion:
            customer.passwordResetVersion,

          passwordResetTokenHash:hash,

          passwordResetExpiresAt:{
            $gt:new Date()
          }

        },{

          $set:{passwordHash},

          $inc:{tokenVersion:1},

          $unset:{
            passwordResetTokenHash:1,
            passwordResetExpiresAt:1,
            passwordResetVersion:1
          }

        });

        if(result.modifiedCount!==1){
          return invalid(res);
        }

        clearCustomerCookie(res);

        res.json({
          success:true,
          message:"Password reset successful. Please sign in."
        });

      }catch(error){

        next(error);

      }

    }
  );

  return router;

}

export default createRecoveryRouter();

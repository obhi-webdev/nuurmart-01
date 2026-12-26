import accountRecoveryRouter from "./accountRecovery.js";

import {
  queueInitialVerification
} from "../services/accountRecovery.js";

import wishlistRouter from "./wishlist.js";
import customerOrdersRouter from "./customerOrders.js";
import express from "express";
import bcrypt from "bcryptjs";
import {rateLimit} from "express-rate-limit";

import User from "../models/User.js";

import {
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  requireCustomer,
  loadCustomer
} from "../middleware/customerAuth.js";

import {
  registerSchema,
  loginSchema,
  profileSchema,
  changePasswordSchema
} from "../services/customerValidation.js";

import {
  CUSTOMER_COOKIE,
  setCustomerCookie,
  clearCustomerCookie,
  publicCustomer
} from "../services/customerSession.js";

const router=express.Router();

const hashRounds=12;

let dummyHashPromise;

function dummyHash(){

  if(!dummyHashPromise){

    dummyHashPromise=bcrypt.hash(
      "nuurmart-invalid-account-placeholder",
      hashRounds
    );

  }

  return dummyHashPromise;

}

router.use((req,res,next)=>{

  res.set(
    "Cache-Control",
    "private, no-store"
  );

  next();

});

const registrationLimiter=rateLimit({

  windowMs:60*60*1000,
  limit:8,
  standardHeaders:true,
  legacyHeaders:false,

  message:{
    success:false,
    message:"Too many registration requests"
  }

});

const loginLimiter=rateLimit({

  windowMs:15*60*1000,
  limit:10,
  skipSuccessfulRequests:true,
  standardHeaders:true,
  legacyHeaders:false,

  message:{
    success:false,
    message:"Too many login attempts. Try again later."
  }

});

const passwordLimiter=rateLimit({

  windowMs:15*60*1000,
  limit:5,
  standardHeaders:true,
  legacyHeaders:false

});

function invalidInput(res){

  return res.status(400).json({

    success:false,

    message:"Please check the supplied information"

  });

}

function invalidLogin(res){

  return res.status(401).json({

    success:false,

    message:"Invalid email or password"

  });

}

// CUSTOMER REGISTRATION

router.post(

  "/register",

  trustedOrigin,

  registrationLimiter,

  async(req,res,next)=>{

    try{

      const parsed=registerSchema.safeParse(
        req.body
      );

      if(!parsed.success){
        return invalidInput(res);
      }

      if(!process.env.JWT_SECRET){
        throw new Error("JWT configuration unavailable");
      }

      const {name,email,password}=parsed.data;

      const passwordHash=await bcrypt.hash(
        password,
        hashRounds
      );

      // Unique email index prevents concurrent duplicates.

      const customer=await User.create({

        name,
        email,
        passwordHash,

        role:"customer",

        isActive:true,

        tokenVersion:0,

        savedAddress:null

      });

      setCustomerCookie(res,customer);

      res.status(201).json({

        success:true,

        user:publicCustomer(customer)

      });

      void queueInitialVerification(customer._id);

    }catch(error){

      if(error.code===11000){

        return res.status(409).json({

          success:false,

          message:"Unable to register with this email"

        });

      }

      next(error);

    }

  }

);

// CUSTOMER LOGIN

router.post(

  "/login",

  trustedOrigin,

  loginLimiter,

  async(req,res,next)=>{

    try{

      const parsed=loginSchema.safeParse(
        req.body
      );

      if(!parsed.success){
        return invalidInput(res);
      }

      const {email,password}=parsed.data;

      const customer=await User.findOne({

        email,

        role:"customer",

        isActive:true

      }).select(
        "+passwordHash +tokenVersion"
      );

      const hash=customer?.passwordHash ||
        await dummyHash();

      const valid=await bcrypt.compare(
        password,
        hash
      );

      if(!customer||!valid){

        return invalidLogin(res);

      }

      setCustomerCookie(res,customer);

      res.json({

        success:true,

        user:publicCustomer(customer)

      });

    }catch(error){

      next(error);

    }

  }

);

// CURRENT CUSTOMER

router.get(

  "/me",

  requireCustomer,

  (req,res)=>{

    res.json({

      success:true,

      user:publicCustomer(req.customer)

    });

  }

);

// PROFILE AND DELIVERY ADDRESS

router.patch(

  "/profile",

  trustedOrigin,

  requireCustomer,

  async(req,res,next)=>{

    try{

      const parsed=profileSchema.safeParse(
        req.body
      );

      if(!parsed.success){
        return invalidInput(res);
      }

      const customer=await User.findOneAndUpdate(

        {

          _id:req.customer._id,

          role:"customer",

          isActive:true,

          tokenVersion:req.customer.tokenVersion

        },

        {
          $set:{
            name:parsed.data.name,
            savedAddress:parsed.data.savedAddress
          }
        },

        {

          returnDocument:"after",

          runValidators:true

        }

      );

      if(!customer){

        return res.status(401).json({

          success:false,

          message:"Session expired"

        });

      }

      res.json({

        success:true,

        user:publicCustomer(customer)

      });

    }catch(error){

      next(error);

    }

  }

);

// CHANGE PASSWORD

router.post(

  "/change-password",

  trustedOrigin,

  passwordLimiter,

  requireCustomer,

  async(req,res,next)=>{

    try{

      const parsed=changePasswordSchema.safeParse(
        req.body
      );

      if(!parsed.success){
        return invalidInput(res);
      }

      const customer=await User.findOne({

        _id:req.customer._id,

        role:"customer",

        isActive:true,

        tokenVersion:req.customer.tokenVersion

      }).select(
        "+passwordHash +tokenVersion"
      );

      if(!customer){

        return res.status(401).json({

          success:false,

          message:"Session expired"

        });

      }

      const valid=await bcrypt.compare(

        parsed.data.currentPassword,

        customer.passwordHash

      );

      if(!valid){

        return res.status(400).json({

          success:false,

          message:"Incorrect current password"

        });

      }

      const passwordHash=await bcrypt.hash(

        parsed.data.newPassword,

        hashRounds

      );

      const result=await User.updateOne(

        {

          _id:customer._id,

          role:"customer",

          isActive:true,

          tokenVersion:customer.tokenVersion,

          passwordHash:customer.passwordHash

        },

        {

          $set:{passwordHash},

          $inc:{tokenVersion:1}

        }

      );

      if(result.modifiedCount!==1){

        return res.status(409).json({

          success:false,

          message:"Account changed. Please sign in again."

        });

      }

      clearCustomerCookie(res);

      res.json({

        success:true,

        message:"Password changed. Please sign in again."

      });

    }catch(error){

      next(error);

    }

  }

);

// LOGOUT AND SESSION REVOCATION

router.post(

  "/logout",

  trustedOrigin,

  async(req,res,next)=>{

    try{

      const customer=await loadCustomer(
        req.cookies?.[CUSTOMER_COOKIE]
      );

      if(customer){

        await User.updateOne(

          {

            _id:customer._id,

            role:"customer",

            tokenVersion:customer.tokenVersion

          },

          {

            $inc:{tokenVersion:1}

          }

        );

      }

      clearCustomerCookie(res);

      res.json({

        success:true,

        message:"Logged out"

      });

    }catch(error){

      next(error);

    }

  }

);

router.use("/orders",customerOrdersRouter);

router.use("/wishlist",wishlistRouter);

router.use("/recovery",accountRecoveryRouter);

export default router;

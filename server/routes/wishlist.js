
import express from "express";

import mongoose from "mongoose";

import {rateLimit} from "express-rate-limit";

import Wishlist,{
  MAX_WISHLIST_ITEMS
} from "../models/Wishlist.js";

import Product from "../models/Product.js";

import {
  requireCustomer
} from "../middleware/customerAuth.js";

import {
  trustedOrigin
} from "../middleware/adminAuth.js";

const router=express.Router();

export function normalizeWishlistId(value){

  if(
    typeof value!=="string" ||
    !/^[a-fA-F0-9]{24}$/.test(value)
  ){

    return null;

  }

  return value.toLowerCase();

}

const mutationLimiter=rateLimit({

  windowMs:60*1000,

  limit:60,

  standardHeaders:true,

  legacyHeaders:false

});

router.use(requireCustomer);

async function readWishlist(customerId){

  const wishlist=await Wishlist
    .findById(customerId)
    .select("productIds")
    .lean();

  const productIds=(wishlist?.productIds || [])
    .map(String);

  const records=productIds.length

    ?await Product.find({

        _id:{$in:productIds},

        isActive:true

      })

      .select(

        "name slug mainImage images "+
        "regularPrice salePrice stock badge "+
        "variants._id variants.name "+
        "variants.regularPrice variants.salePrice "+
        "variants.stock"

      )

      .lean()

    :[];

  const productsById=new Map(

    records.map(product=>[
      String(product._id),
      product
    ])

  );

  const products=productIds

    .map(id=>productsById.get(id))

    .filter(Boolean);

  return {

    success:true,

    productIds,

    products,

    unavailableIds:productIds.filter(

      id=>!productsById.has(id)

    ),

    limit:MAX_WISHLIST_ITEMS

  };

}

router.get("/",async(req,res,next)=>{

  try{

    res.set("Cache-Control","private, no-store");

    res.json(

      await readWishlist(req.customer._id)

    );

  }catch(error){

    next(error);

  }

});

router.put(

  "/:productId",

  trustedOrigin,

  mutationLimiter,

  async(req,res,next)=>{

    try{

      const id=normalizeWishlistId(
        req.params.productId
      );

      if(!id){

        return res.status(400).json({

          success:false,

          message:"Invalid product identifier"

        });

      }

      const productId=
        new mongoose.Types.ObjectId(id);

      const customerId=req.customer._id;

      const exists=await Product.exists({

        _id:productId,

        isActive:true

      });

      if(!exists){

        return res.status(404).json({

          success:false,

          message:"Product unavailable"

        });

      }

      // Ensure exactly one wishlist per customer.

      try{

        await Wishlist.updateOne(

          {
            _id:customerId
          },

          {
            $setOnInsert:{
              productIds:[]
            }
          },

          {
            upsert:true
          }

        );

      }catch(error){

        if(error.code!==11000){

          throw error;

        }

      }

      // The limit and duplicate checks are atomic.

      const result=await Wishlist.updateOne(

        {

          _id:customerId,

          $or:[

            {
              productIds:productId
            },

            {

              $expr:{

                $lt:[

                  {

                    $size:{

                      $ifNull:[
                        "$productIds",
                        []
                      ]

                    }

                  },

                  MAX_WISHLIST_ITEMS

                ]

              }

            }

          ]

        },

        {

          $addToSet:{
            productIds:productId
          }

        }

      );

      if(result.matchedCount!==1){

        return res.status(409).json({

          success:false,

          message:"Wishlist is full. Remove an item first."

        });

      }

      res.set(
        "Cache-Control",
        "private, no-store"
      );

      res.json(

        await readWishlist(customerId)

      );

    }catch(error){

      next(error);

    }

  }

);

router.delete(

  "/:productId",

  trustedOrigin,

  mutationLimiter,

  async(req,res,next)=>{

    try{

      const id=normalizeWishlistId(
        req.params.productId
      );

      if(!id){

        return res.status(400).json({

          success:false,

          message:"Invalid product identifier"

        });

      }

      await Wishlist.updateOne(

        {
          _id:req.customer._id
        },

        {

          $pull:{

            productIds:
              new mongoose.Types.ObjectId(id)

          }

        }

      );

      res.set(
        "Cache-Control",
        "private, no-store"
      );

      res.json(

        await readWishlist(req.customer._id)

      );

    }catch(error){

      next(error);

    }

  }

);


router.post(

  "/merge",

  trustedOrigin,

  mutationLimiter,

  async(req,res,next)=>{

    try{

      const input=req.body?.productIds;

      if(

        !Array.isArray(input) ||

        input.length>MAX_WISHLIST_ITEMS ||

        input.some(id=>!normalizeWishlistId(id))

      ){

        return res.status(400).json({

          success:false,

          message:"Invalid wishlist import"

        });

      }

      const ids=[
        ...new Set(input.map(normalizeWishlistId))
      ].map(id=>new mongoose.Types.ObjectId(id));

      const records=await Product.find({

        _id:{$in:ids},

        isActive:true

      }).select("_id").lean();

      const incoming=records.map(p=>p._id);

      const customerId=req.customer._id;

      if(incoming.length){

        try{

          await Wishlist.updateOne(

            {_id:customerId},

            {$setOnInsert:{productIds:[]}},

            {upsert:true}

          );

        }catch(error){

          if(error.code!==11000) throw error;

        }

        const result=await Wishlist.updateOne(

          {

            _id:customerId,

            $expr:{

              $lte:[

                {

                  $size:{

                    $setUnion:[

                      {$ifNull:["$productIds",[]]},

                      incoming

                    ]

                  }

                },

                MAX_WISHLIST_ITEMS

              ]

            }

          },

          {

            $addToSet:{

              productIds:{

                $each:incoming

              }

            }

          }

        );

        if(result.matchedCount!==1){

          return res.status(409).json({

            success:false,

            message:"Not enough wishlist space. Remove some saved items."

          });

        }

      }

      res.set(
        "Cache-Control",
        "private, no-store"
      );

      res.json(
        await readWishlist(customerId)
      );

    }catch(error){

      next(error);

    }

  }

);

export default router;

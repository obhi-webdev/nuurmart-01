
import express from "express";

import Product from "../models/Product.js";

import Category from "../models/Category.js";

import Brand from "../models/Brand.js";

import {

  parseCatalogQuery,

  buildCatalogPipeline

} from "../services/catalogQuery.js";

const router=express.Router();

router.get("/:slug/products",async(req,res,next)=>{

  res.set("Cache-Control","no-store");

  try{

    const slug=req.params.slug;

    if(

      typeof slug!=="string" ||

      slug.length>150 ||

      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)

    ){

      return res.status(400).json({

        success:false,

        message:"Invalid collection"

      });

    }

    const query=parseCatalogQuery(req.query);

    let category=null;

    if(!["all","offer-zone"].includes(slug)){

      category=await Category.findOne({

        slug,

        isActive:true

      }).select("name slug").lean().maxTimeMS(5000);

      if(!category){

        return res.status(404).json({

          success:false,

          message:"Collection not found"

        });

      }

    }

    const selectedBrands=query.brands.length

      ?await Brand.find({

        name:{$in:query.brands},

        isActive:true

      }).select("_id").lean().maxTimeMS(5000)

      :[];

    const [result]=await Product.aggregate(

      buildCatalogPipeline(

        slug,

        query,

        category?._id,

        selectedBrands.map(brand=>brand._id)

      )

    ).option({maxTimeMS:8000});

    const products=await Product.populate(

      result?.products||[],

      [

        {path:"category",select:"name slug"},

        {path:"brand",select:"name slug logo"}

      ]

    );

    const total=result?.total?.[0]?.count||0;

    const highest=result?.ceiling?.[0]?.max||0;

    const priceCeiling=Math.max(

      100,

      Math.ceil(highest/100)*100

    );

    return res.json({

      success:true,

      collection:{

        slug,

        name:category?.name||

          (slug==="all"?"All Products":"Offer Zone")

      },

      products,

      priceCeiling,

      pagination:{

        page:query.page,

        limit:query.limit,

        total,

        pages:Math.ceil(total/query.limit),

        hasMore:query.page*query.limit<total

      }

    });

  }catch(error){

    if(error.status===400){

      return res.status(400).json({

        success:false,

        message:error.message

      });

    }

    next(error);

  }

});

export default router;

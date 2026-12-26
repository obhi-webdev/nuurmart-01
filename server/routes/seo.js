
import express from "express";

import {
  getPageSeo,
  getSitemap,
  robotsText
} from "../services/seo.js";

const router=express.Router();

router.get("/robots.txt",(req,res)=>{
  res.set("Cache-Control","public, max-age=3600");
  res.type("text/plain").send(robotsText());
});

router.get("/sitemap.xml",async(req,res)=>{

  try{

    const xml=await getSitemap();

    res.set("Cache-Control","public, max-age=300");
    res.type("application/xml").send(xml);

  }catch{

    res.set("Retry-After","60");

    res.status(503).type("text/plain")
      .send("Sitemap temporarily unavailable");

  }

});

router.get("/api/store/seo",async(req,res,next)=>{

  res.set("Cache-Control","no-store");
  res.set("X-Robots-Tag","noindex");

  if(
    typeof req.query.path!=="string" ||
    req.query.path.length>500 ||
    !req.query.path.startsWith("/") ||
    /[?#\\]/.test(req.query.path)
  ){
    return res.status(400).json({
      success:false,
      message:"Invalid SEO path"
    });
  }

  try{

    res.json({

      success:true,

      metadata:await getPageSeo(req.query.path)

    });

  }catch(error){

    next(error);

  }

});

export default router;

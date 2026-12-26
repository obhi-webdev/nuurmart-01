import express from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";

import Product from "../models/Product.js";
import Settings from "../models/Settings.js";
import MetaConfig from "../models/MetaConfig.js";

import {
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  sendMetaEvent
} from "../services/metaCapi.js";

import {
  buildMetaUserData,
  buildEventURL
} from "../services/metaEventData.js";

import {
  MetaCommerceError,
  buildProductLine,
  buildCommerceData,
  buildCheckoutEvent
} from "../services/metaCommerce.js";

const router = express.Router();

const events = z.object({

  eventName: z.enum([
    "PageView",
    "AddToCart",
    "AddToWishlist",
    "Search",
    "ViewContent",
    "InitiateCheckout"
  ]),

  eventId: z.string()
    .regex(/^nm-[a-f0-9-]{32,64}$/i),

  pixelId: z.string()
    .regex(/^[0-9]{5,25}$/),

  path: z.string().min(1).max(1024),

  productId: z.string()
    .regex(/^[a-f0-9]{24}$/i)
    .optional(),

  variantId: z.string()
    .regex(/^[a-f0-9]{24}$/i)
    .optional(),

  quantity: z.number()
    .int().min(1).max(100)
    .optional(),

  items: z.array(
    z.object({
      productId:z.string().regex(/^[a-f0-9]{24}$/i),
      variantId:z.string().regex(/^[a-f0-9]{24}$/i).optional(),
      quantity:z.number().int().min(1).max(100)
    }).strict()
  ).min(1).max(100).optional()

}).strict();

const eventLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false
});

router.post(
  "/events",
  trustedOrigin,
  eventLimiter,

  async (req, res) => {

    res.set("Cache-Control", "no-store");

    try {

      if (
        req.cookies?.nuurmart_marketing_consent !==
        "accepted"
      ) {
        return res.status(403).json({
          success: false,
          message: "Marketing consent required"
        });
      }

      const parsed = events.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Invalid tracking event"
        });
      }

      const input = parsed.data;

      const sourceURL = buildEventURL(
        req.get("origin"),
        input.path
      );

      if (!sourceURL) {
        return res.status(400).json({
          success: false,
          message: "Invalid event source"
        });
      }

      const [settings, config] = await Promise.all([

        Settings.findOne({
          key: "website"
        }).select("metaPixelId metaPixelEnabled"),

        MetaConfig.findById("meta")
          .select("+encryptedToken")

      ]);

      if (
        !settings?.metaPixelEnabled ||
        !config?.enabled ||
        !config.encryptedToken ||
        settings.metaPixelId !== config.pixelId ||
        input.pixelId !== config.pixelId
      ) {
        return res.status(204).end();
      }

      const userData = buildMetaUserData(req);

      if (!userData.client_user_agent) {
        return res.status(400).json({
          success: false,
          message: "Invalid browser"
        });
      }

      const event = {
        event_name: input.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: input.eventId,
        event_source_url: sourceURL,
        action_source: "website",
        user_data: userData
      };

      const loadProduct = async id =>
        Product.findOne({
          _id:id,
          isActive:true
        }).select(
          "name isActive regularPrice salePrice stock variants"
        ).lean();

      if ([
        "AddToCart",
        "AddToWishlist",
        "ViewContent"
      ].includes(input.eventName)) {

        if (!input.productId || input.items) {
          return res.status(400).json({
            success:false,
            message:"Invalid product tracking information"
          });
        }

        const product = await loadProduct(input.productId);

        const line = buildProductLine(product,{
          variantId:input.variantId,
          quantity:input.quantity ?? 1,
          requireStock:input.eventName==="AddToCart"
        });

        event.custom_data={
          ...buildCommerceData([line]),
          content_name:product.name
        };

      } else if(input.eventName==="InitiateCheckout") {

        if(
          !input.items ||
          input.productId ||
          input.variantId ||
          input.quantity ||
          sourceURL!==new URL("/checkout",req.get("origin")).href
        ){
          return res.status(400).json({
            success:false,
            message:"Invalid checkout tracking information"
          });
        }

        event.custom_data=await buildCheckoutEvent(
          input.items,
          loadProduct
        );

      } else if(
        input.productId ||
        input.variantId ||
        input.quantity ||
        input.items
      ){

        return res.status(400).json({
          success:false,
          message:"Unexpected commerce data"
        });

      }

      // Test Event Code must not be applied
      // automatically to genuine customer traffic.
      const origin = new URL(req.get("origin"));

      const isLocalhost = [
        "localhost",
        "127.0.0.1",
        "[::1]"
      ].includes(origin.hostname);

      // Never attach a test code to production customer traffic.

      if (
        isLocalhost &&
        (
          process.env.NODE_ENV === "production" ||
          !config.testEventCode
        )
      ) {
        return res.status(204).end();
      }

      const testEventCode = isLocalhost
        ? config.testEventCode
        : "";

      const result = await sendMetaEvent(
        config,
        event,
        testEventCode
      );

      if (!result.success) {

        console.warn(
          "Meta CAPI rejected event:",
          input.eventName,
          result.errorCode || "unknown"
        );

        return res.status(502).json({
          success: false,
          message: "Tracking delivery unsuccessful"
        });
      }

      return res.json({
        success: true,
        eventId: input.eventId
      });

    } catch(error) {

      if(error instanceof MetaCommerceError){
        return res.status(error.status).json({
          success:false,
          message:error.message
        });
      }

      return res.status(502).json({
        success: false,
        message: "Tracking temporarily unavailable"
      });
    }
  }
);

export default router;

import express from "express";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import { z } from "zod";

import MetaConfig from "../models/MetaConfig.js";
import Settings from "../models/Settings.js";

import {
  encryptToken
} from "../services/metaEncryption.js";

import {
  sendMetaEvent
} from "../services/metaCapi.js";

import {
  requireAdmin,
  requireSuperAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

const router = express.Router();

router.use(requireAdmin);
router.use(requireSuperAdmin);

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

const schema = z.object({

  pixelId: z.string()
    .trim()
    .regex(/^[0-9]{5,25}$/),

  pixelEnabled: z.boolean(),

  enabled: z.boolean(),

  accessToken: z.string()
    .trim()
    .max(4096)
    .regex(/^\S*$/)
    .default(""),

  testEventCode: z.string()
    .trim()
    .max(100)
    .regex(/^[A-Za-z0-9_-]*$/)
    .default("")
}).strict();

function safeConfig(config) {
  return {
    pixelId: config?.pixelId || "",
    enabled: config?.enabled || false,
    tokenConfigured: Boolean(config?.encryptedToken),
    testEventCode: config?.testEventCode || ""
  };
}

router.get("/", async (req, res, next) => {
  try {
    const config = await MetaConfig.findById("meta")
      .select("+encryptedToken");

    res.json({
      success: true,
      config: safeConfig(config)
    });
  } catch (error) {
    next(error);
  }
});

router.put("/", trustedOrigin, async (req, res, next) => {

  try {
    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid CAPI configuration"
      });
    }


    const {
      pixelId,
      pixelEnabled
    } = parsed.data;


    const previous = await MetaConfig.findById("meta")
      .select("+encryptedToken");

    const {
      enabled,
      accessToken,
      testEventCode
    } = parsed.data;

    const encryptedToken = accessToken
      ? encryptToken(accessToken)
      : previous?.pixelId === pixelId
        ? previous.encryptedToken
        : "";

    if (enabled && !encryptedToken) {
      return res.status(400).json({
        success: false,
        message: "Enter a CAPI access token for this Pixel"
      });
    }

    // Save only the marketing fields.
    // Existing website settings remain unchanged.

    const savedSettings = await Settings.findOneAndUpdate(
      { key: "website" },
      {
        $set: {
          metaPixelId: pixelId,
          metaPixelEnabled: pixelEnabled
        },
        $setOnInsert: {
          key: "website"
        }
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    if (
      savedSettings?.metaPixelId !== pixelId ||
      savedSettings?.metaPixelEnabled !== pixelEnabled
    ) {
      return res.status(500).json({
        success: false,
        message: "Unable to persist Pixel settings"
      });
    }

    const config = await MetaConfig.findOneAndUpdate(
      { _id: "meta" },
      {
        $set: {
          pixelId,
          enabled,
          encryptedToken,
          testEventCode
        }
      },
      {
        upsert: true,
        new: true,
        runValidators: true
      }
    ).select("+encryptedToken");

    res.json({
      success: true,
      message: "CAPI settings saved",
      config: safeConfig(config)
    });

  } catch (error) {
    next(error);
  }
});

const testLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

router.post(
  "/test",
  trustedOrigin,
  testLimiter,
  async (req, res) => {
    try {
      const config = await MetaConfig.findById("meta")
        .select("+encryptedToken");

      const settings = await Settings.findOne({
        key: "website"
      });

      if (
        !config?.encryptedToken ||
        !config.testEventCode ||
        config.pixelId !== settings?.metaPixelId
      ) {
        return res.status(400).json({
          success: false,
          message: "Save matching Pixel ID, Token and Test Event Code first"
        });
      }

      const userAgent = req.get("user-agent");

      if (!userAgent) {
        return res.status(400).json({
          success: false,
          message: "Browser user agent is required"
        });
      }

      const eventId = `nm-test-${crypto.randomUUID()}`;

      const result = await sendMetaEvent(
        config,
        {
          event_name: "PageView",
          event_time: Math.floor(Date.now() / 1000),
          event_id: eventId,
          action_source: "website",
          event_source_url: new URL(
            "/",
            req.get("origin")
          ).href,
          user_data: {
            client_user_agent: userAgent
          }
        },
        config.testEventCode
      );

      res.status(result.success ? 200 : 422).json({
        ...result,
        eventId,
        message: result.success
          ? "Meta accepted the test event"
          : "Meta rejected the test event"
      });

    } catch {
      res.status(502).json({
        success: false,
        message: "Unable to send Meta test event"
      });
    }
  }
);

export default router;

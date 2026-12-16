import express from "express";

import Settings from "../models/Settings.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  settingsSchema
} from "../validators/settings.js";

const router = express.Router();

router.use(requireAdmin);

router.use((req,res,next) => {
  res.set("Cache-Control","no-store");
  next();
});

router.get("/", async (req,res,next) => {

  try {

    const settings = await Settings.findOne({
      key:"website"
    });

    res.json({
      success:true,
      settings:settings || new Settings()
    });

  } catch(error) {
    next(error);
  }

});

router.put(
  "/",
  trustedOrigin,
  async (req,res,next) => {

    try {

      const parsed = settingsSchema.safeParse(req.body);

      if (!parsed.success) {

        return res.status(400).json({
          success:false,
          message:"Invalid website settings",
          errors:parsed.error.issues.map(issue => ({
            field:issue.path.join("."),
            message:issue.message
          }))
        });

      }

      const settings = await Settings.findOneAndUpdate(
        {key:"website"},
        {
          $set:parsed.data,
          $setOnInsert:{key:"website"}
        },
        {
          new:true,
          upsert:true,
          runValidators:true,
          setDefaultsOnInsert:true
        }
      );

      res.json({
        success:true,
        message:"Website settings saved successfully",
        settings
      });

    } catch(error) {
      next(error);
    }

  }
);

export default router;

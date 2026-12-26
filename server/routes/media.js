import express from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

import {
  checkImageKit,
  uploadImage,
  listImages,
  validateMediaQuery
} from "../services/imagekit.js";

const router = express.Router();

const folders = new Set([
  "products",
  "categories",
  "brands",
  "banners",
  "branding",
  "reviews",
  "media"
]);

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 1,
    fields: 1,
    parts: 2,
    fieldSize: 100
  },
  fileFilter(req,file,callback) {

    const supported = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!supported.includes(file.mimetype)) {
      return callback(
        new Error("Only JPG, PNG and WEBP are allowed")
      );
    }

    callback(null,true);
  }
});

function validSignature(file) {

  const b = file.buffer;

  if (file.mimetype === "image/jpeg") {
    return b.length >= 3 &&
      b[0] === 0xff &&
      b[1] === 0xd8 &&
      b[2] === 0xff;
  }

  if (file.mimetype === "image/png") {
    return b.subarray(0,8).equals(
      Buffer.from([
        137,80,78,71,13,10,26,10
      ])
    );
  }

  if (file.mimetype === "image/webp") {
    return b.length >= 12 &&
      b.toString("ascii",0,4) === "RIFF" &&
      b.toString("ascii",8,12) === "WEBP";
  }

  return false;
}

router.use(requireAdmin);

const mediaListLimiter = rateLimit({
  windowMs:60000,
  limit:60,
  standardHeaders:true,
  legacyHeaders:false,
  message:{
    success:false,
    message:"Too many media requests"
  }
});

router.get(
  "/files",
  mediaListLimiter,
  async(req,res)=>{

    res.set("Cache-Control","private, no-store");

    if(!validateMediaQuery(req.query)){

      return res.status(400).json({
        success:false,
        message:"Invalid media filters"
      });

    }

    try{

      const result = await listImages(req.query);

      res.json({
        success:true,
        ...result
      });

    }catch{

      res.status(502).json({
        success:false,
        message:"Unable to load ImageKit media"
      });

    }

  }
);


router.get("/status",async (req,res) => {

  try {

    const status = await checkImageKit();

    res.status(status.connected ? 200 : 502).json({
      success: status.connected,
      imagekit: status.connected
        ? "connected"
        : "unavailable"
    });

  } catch {

    res.status(503).json({
      success:false,
      message:"ImageKit unavailable"
    });
  }
});

router.post(
  "/upload",
  trustedOrigin,
  uploadLimiter,
  (req,res,next) => {

    upload.single("file")(req,res,error => {

      if (error) {
        return res.status(400).json({
          success:false,
          message: error.code === "LIMIT_FILE_SIZE"
            ? "Maximum image size is 8 MB"
            : "Invalid image upload"
        });
      }

      next();
    });
  },
  async (req,res) => {

    try {

      const folder = req.body.folder || "media";

      if (!folders.has(folder)) {
        return res.status(400).json({
          success:false,
          message:"Invalid media folder"
        });
      }

      if (!req.file || !validSignature(req.file)) {
        return res.status(400).json({
          success:false,
          message:"Invalid image file"
        });
      }

      const image = await uploadImage(
        req.file,
        folder
      );

      res.status(201).json({
        success:true,
        image
      });

    } catch {

      res.status(502).json({
        success:false,
        message:"Image upload failed"
      });
    }
  }
);

export default router;

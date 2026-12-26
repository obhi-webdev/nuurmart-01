import homepageSectionRoutes from "./routes/homepageSections.js";
import { publicReviewRoutes, adminReviewRoutes } from "./routes/reviews.js";
import couponRoutes from "./routes/coupons.js";
import orderTrackingRoutes from "./routes/orderTracking.js";
import customerRoutes from "./routes/customers.js";
import customerAuthRoutes from "./routes/customerAuth.js";
import inventoryRoutes from "./routes/inventory.js";
import adminOrderRoutes from "./routes/adminOrders.js";
import orderRoutes from "./routes/orders.js";
import metaEventRoutes from "./routes/metaEvents.js";
import metaAdminRoutes from "./routes/metaAdmin.js";
import bannerRoutes from "./routes/banners.js";
import settingsRoutes from "./routes/settings.js";
import mediaRoutes from "./routes/media.js";
import catalogRoutes from "./routes/catalog.js";
import express from "express";
import {readFile} from "node:fs/promises";
import seoRoutes from "./routes/seo.js";
import {getPageSeo,renderSeoHtml} from "./services/seo.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import { connectDatabase } from "./config/database.js";
import storeRoutes from "./routes/store.js";
import adminAuthRoutes from "./routes/adminAuth.js";
import adminRoutes from "./routes/admin.js";

dotenv.config({ quiet: true });

const app = express();

const serveClient =
  process.env.NUURMART_SERVE_CLIENT === "true";

const currentDirectory = path.dirname(
  fileURLToPath(import.meta.url)
);

const clientDirectory = path.resolve(
  currentDirectory,
  "../client/dist"
);

const indexFile = path.join(
  clientDirectory,
  "index.html"
);

if (serveClient && !existsSync(indexFile)) {
  throw new Error("Frontend production build missing");
}


app.disable("x-powered-by");

if (process.env.VERCEL === "1") {
  app.set("trust proxy", 1);
}

app.use(helmet(
  serveClient ? {
    contentSecurityPolicy: {
      directives: {
        scriptSrc: [
          "'self'",
          "https://connect.facebook.net"
        ],
        connectSrc: [
          "'self'",
          "https://*.facebook.com",
          "https://*.facebook.net"
        ],
        imgSrc: [
          "'self'",
          "data:",
          "blob:",
          "https:"
        ]
      }
    }
  } : {}
));

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}

app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false
}));

if (!serveClient) {
  app.get("/", (req, res) => {
    res.json({
      success: true,
      message: "Nuurmart API is running"
    });
  });
}

app.get("/api/health", (req, res) => {
  const connected =
    mongoose.connection.readyState === 1;

  res.status(connected ? 200 : 503).json({
    success: connected,
    project: "Nuurmart",
    status: connected ? "healthy" : "unavailable",
    database: connected ? "connected" : "disconnected",
    timestamp: new Date().toISOString()
  });
});

app.use(seoRoutes);
app.use("/api/store/marketing/meta", metaEventRoutes);
app.use("/api/store/orders", orderRoutes);
app.use("/api/store/orders/track", orderTrackingRoutes);
app.use("/api/store/reviews", publicReviewRoutes);
app.use("/api/store/account", customerAuthRoutes);
app.use("/api/store", storeRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/admin/catalog", catalogRoutes);
app.use("/api/admin/media", mediaRoutes);
app.use("/api/admin/settings", settingsRoutes);
app.use("/api/admin/banners", bannerRoutes);
app.use("/api/admin/marketing/meta", metaAdminRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/inventory", inventoryRoutes);
app.use("/api/admin/customers", customerRoutes);
app.use("/api/admin/coupons", couponRoutes);
app.use("/api/admin/reviews", adminReviewRoutes);
app.use("/api/admin/homepage-sections", homepageSectionRoutes);
app.use("/api/admin", adminRoutes);

// NUURMART HOSTINGER FRONTEND HOSTING

if (serveClient) {

  app.get("/index.html",(req,res)=>{
    res.redirect(301,"/");
  });

  app.use((req, res, next) => {

    if (
      req.path === "/api" ||
      req.path.startsWith("/api/")
    ) {
      return next();
    }

    return express.static(clientDirectory, {
      index: false,
      dotfiles: "ignore"
    })(req, res, next);

  });

  app.use(async (req, res, next) => {

    if (
      !["GET", "HEAD"].includes(req.method) ||
      req.path === "/api" ||
      req.path.startsWith("/api/") ||
      req.path.startsWith("/assets/") ||
      path.extname(req.path) ||
      !req.accepts("html")
    ) {
      return next();
    }

    res.set("Cache-Control", "no-cache");
    try{

      const metadata=await getPageSeo(req.path);

      if(metadata.robots.startsWith("noindex")){
        res.set("X-Robots-Tag","noindex, nofollow");
      }

      const template=await readFile(indexFile,"utf8");

      return res.status(metadata.status)
        .type("html")
        .send(renderSeoHtml(template,metadata));

    }catch{

      res.set("Retry-After","60");

      res.set("X-Robots-Tag","noindex");
      res.set("Cache-Control","no-store");

      return res.status(503).sendFile(indexFile);

    }

  });
}

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});

app.use((error, req, res, next) => {
  console.error(error.name);

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

export default app;

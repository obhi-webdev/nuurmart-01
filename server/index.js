import bannerRoutes from "./routes/banners.js";
import settingsRoutes from "./routes/settings.js";
import mediaRoutes from "./routes/media.js";
import catalogRoutes from "./routes/catalog.js";
import express from "express";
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
const PORT = Number(process.env.PORT || 5001);

app.disable("x-powered-by");

app.use(helmet());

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

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Nuurmart API is running"
  });
});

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

app.use("/api/store", storeRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/admin/catalog", catalogRoutes);
app.use("/api/admin/media", mediaRoutes);
app.use("/api/admin/settings", settingsRoutes);
app.use("/api/admin/banners", bannerRoutes);
app.use("/api/admin", adminRoutes);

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

async function startServer() {
  try {
    await connectDatabase();

    const server = app.listen(
      PORT,
      process.env.HOST || "127.0.0.1",
      () => {
        console.log(
          `Nuurmart API: http://localhost:${PORT}`
        );
      }
    );

    let stopping = false;

    function shutdown() {
      if (stopping) return;
      stopping = true;

      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });

      setTimeout(() => process.exit(1), 10000).unref();
    }

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

  } catch (error) {
    console.error("Startup failed:", error.name);
    process.exit(1);
  }
}

startServer();

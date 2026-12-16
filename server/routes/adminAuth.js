import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { z } from "zod";

import User from "../models/User.js";

import {
  requireAdmin,
  trustedOrigin
} from "../middleware/adminAuth.js";

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Try again later."
  }
});

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(72)
});

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/"
  };
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}

router.post(
  "/login",
  trustedOrigin,
  loginLimiter,
  async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      const { email, password } = parsed.data;

      const user = await User.findOne({
        email: email.toLowerCase(),
        isActive: true,
        role: { $in: ["admin", "superadmin"] }
      }).select("+passwordHash +tokenVersion");

      const valid = user &&
        await bcrypt.compare(password, user.passwordHash);

      if (!valid) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      const token = jwt.sign(
        {
          sub: user._id.toString(),
          ver: user.tokenVersion
        },
        process.env.JWT_SECRET,
        {
          algorithm: "HS256",
          expiresIn: "8h",
          issuer: "nuurmart",
          audience: "nuurmart-admin"
        }
      );

      res.cookie("nuurmart_admin", token, {
        ...cookieOptions(),
        maxAge: 8 * 60 * 60 * 1000
      });

      res.set("Cache-Control", "no-store");

      res.json({
        success: true,
        user: publicUser(user)
      });

    } catch (error) {
      next(error);
    }
  }
);

router.get("/me", requireAdmin, (req, res) => {
  res.set("Cache-Control", "no-store");

  res.json({
    success: true,
    user: publicUser(req.admin)
  });
});

router.post(
  "/logout",
  trustedOrigin,
  requireAdmin,
  async (req, res, next) => {
    try {
      await User.updateOne(
        { _id: req.admin._id },
        { $inc: { tokenVersion: 1 } }
      );

      res.clearCookie(
        "nuurmart_admin",
        cookieOptions()
      );

      res.json({
        success: true,
        message: "Logged out"
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

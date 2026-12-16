import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.nuurmart_admin;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
        issuer: "nuurmart",
        audience: "nuurmart-admin"
      }
    );

    const user = await User.findById(payload.sub)
      .select("+tokenVersion");

    if (
      !user ||
      !user.isActive ||
      user.tokenVersion !== payload.ver ||
      !["admin", "superadmin"].includes(user.role)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    req.admin = user;
    next();

  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired session"
    });
  }
}

export function requireSuperAdmin(req, res, next) {
  if (req.admin?.role !== "superadmin") {
    return res.status(403).json({
      success: false,
      message: "Super admin permission required"
    });
  }

  next();
}

export function trustedOrigin(req, res, next) {
  const origin = req.get("origin");

  const allowed = (
    process.env.CLIENT_URL ||
    "http://localhost:5173"
  ).split(",").map(v => v.trim());

  if (!origin || !allowed.includes(origin)) {
    return res.status(403).json({
      success: false,
      message: "Untrusted request origin"
    });
  }

  next();
}

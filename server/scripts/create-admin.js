import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import { z } from "zod";

import { connectDatabase } from "../config/database.js";
import User from "../models/User.js";

dotenv.config({ quiet: true });

try {

  const email = z.string().email().max(254)
    .parse(process.argv[2]?.trim().toLowerCase());

  const password = fs.readFileSync(0, "utf8");

  if (
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new Error("Password requirements not met");
  }

  await connectDatabase();

  if (mongoose.connection.name !== "nuurmart_mern") {
    throw new Error("Unexpected database");
  }

  const existing = await User.findOne({ email });

  if (existing) {
    throw new Error("Account already exists. Nothing changed.");
  }

  await User.create({
    name: "Nuurmart Super Admin",
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role: "superadmin",
    isActive: true
  });

  console.log("PASS: Super Admin account created");
  console.log("Role: superadmin");

} catch (error) {
  const safeMessages = [
    "Password requirements not met",
    "Account already exists. Nothing changed.",
    "Unexpected database"
  ];

  console.error(
    "Admin creation failed:",
    safeMessages.includes(error.message)
      ? error.message
      : error.name
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

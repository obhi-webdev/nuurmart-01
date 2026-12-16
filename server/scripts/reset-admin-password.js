import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import fs from "node:fs";

import User from "../models/User.js";
import { connectDatabase } from "../config/database.js";

dotenv.config({ quiet: true });

try {

  const email = "admin@gmail.com";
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

  const filter = {
    email,
    role: "superadmin",
    isActive: true
  };

  const count = await User.countDocuments(filter);

  if (count !== 1) {
    throw new Error("Expected exactly one active super admin account");
  }

  const user = await User.findOne(filter);

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await User.updateOne(
    {
      ...filter,
      _id: user._id
    },
    {
      $set: { passwordHash },
      $inc: { tokenVersion: 1 }
    }
  );

  if (result.modifiedCount !== 1) {
    throw new Error("Password update unsuccessful");
  }

  const updated = await User.findById(user._id)
    .select("+passwordHash");

  if (
    !updated ||
    !await bcrypt.compare(password, updated.passwordHash)
  ) {
    throw new Error("Password verification failed");
  }

  console.log("PASS: Password reset successful");
  console.log("PASS: New password verified");
  console.log("PASS: Previous sessions invalidated");
  console.log("Email:", updated.email);
  console.log("Role:", updated.role);
  console.log("Account:", updated.isActive ? "ACTIVE" : "INACTIVE");

} catch (error) {

  const safeMessages = [
    "Password requirements not met",
    "Unexpected database",
    "Expected exactly one active super admin account",
    "Password update unsuccessful",
    "Password verification failed"
  ];

  console.error(
    "FAIL:",
    safeMessages.includes(error.message)
      ? error.message
      : error.name
  );

  process.exitCode = 1;

} finally {

  await mongoose.disconnect();

}

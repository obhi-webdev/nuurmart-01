import mongoose from "mongoose";
import dotenv from "dotenv";

import { connectDatabase } from "../config/database.js";

import User from "../models/User.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import Banner from "../models/Banner.js";
import HomeSection from "../models/HomeSection.js";
import Settings from "../models/Settings.js";

dotenv.config({ quiet: true });

try {
  await connectDatabase();

  if (mongoose.connection.name !== "nuurmart_mern") {
    throw new Error("Unexpected database");
  }

  for (const model of [
    User,
    Product,
    Category,
    Brand,
    Banner,
    HomeSection,
    Settings
  ]) {
    await model.createIndexes();
    console.log("PASS: Indexes created:", model.modelName);
  }

} finally {
  await mongoose.disconnect();
}

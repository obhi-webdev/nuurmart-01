import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import mongoose from "mongoose";
import dotenv from "dotenv";

import {connectDatabase} from "../config/database.js";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";

dotenv.config({quiet:true});

const base = "http://localhost:5173";
const password = fs.readFileSync(0,"utf8");
const tag = "qa-" + crypto.randomUUID();
const headers = {
  Origin:base,
  "Content-Type":"application/json"
};

let cookie = "";
let categoryId;
let brandId;
let productId;
let fileId;
let passed = 0;
let cleanupFailed = false;

function pass(message) {
  passed++;
  console.log("PASS:",message);
}

async function request(path,method="GET",body) {

  const response = await fetch(base+path,{
    method,
    headers:{
      ...headers,
      ...(cookie ? {Cookie:cookie} : {})
    },
    ...(body !== undefined
      ? {body:JSON.stringify(body)}
      : {}),
    signal:AbortSignal.timeout(20000)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      `${method} ${path}: HTTP ${response.status}`
    );
  }

  return {response,data};
}

try {

  await connectDatabase();

  assert.equal(
    mongoose.connection.name,
    "nuurmart_mern"
  );

  pass("Dedicated database verified");

  const health = await request("/api/health");

  assert.equal(health.data.database,"connected");

  pass("Backend health");

  const login = await request(
    "/api/admin/auth/login",
    "POST",
    {
      email:"admin@gmail.com",
      password
    }
  );

  const setCookie =
    login.response.headers.get("set-cookie");

  assert.ok(setCookie);

  cookie = setCookie.split(";")[0];

  assert.equal(login.data.user.role,"superadmin");

  pass("Super Admin login");

  const session = await request(
    "/api/admin/auth/me"
  );

  assert.equal(session.data.user.email,"admin@gmail.com");

  pass("Admin session verification");

  const status = await request(
    "/api/admin/media/status"
  );

  assert.equal(status.data.imagekit,"connected");

  pass("Authenticated ImageKit status");

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64"
  );

  const form = new FormData();

  form.append("folder","media");

  form.append(
    "file",
    new Blob([png],{type:"image/png"}),
    tag+".png"
  );

  const upload = await fetch(
    base+"/api/admin/media/upload",
    {
      method:"POST",
      headers:{
        Origin:base,
        Cookie:cookie
      },
      body:form,
      signal:AbortSignal.timeout(90000)
    }
  );

  const uploaded = await upload.json();

  fileId = uploaded.image?.fileId;

  assert.equal(
    upload.status,
    201,
    `Upload HTTP ${upload.status}`
  );

  assert.ok(fileId);
  assert.ok(uploaded.image.url);

  pass("Real ImageKit image upload");

  const imageResponse = await fetch(
    uploaded.image.url,
    {signal:AbortSignal.timeout(20000)}
  );

  assert.equal(imageResponse.status,200);

  pass("Uploaded image publicly accessible");

  const category = await request(
    "/api/admin/catalog/categories",
    "POST",
    {
      name:"QA Test Category",
      slug:tag+"-category",
      image:uploaded.image.url,
      isFeatured:false,
      isActive:false
    }
  );

  categoryId = category.data.item._id;

  assert.equal(category.response.status,201);

  pass("Category creation");

  const brand = await request(
    "/api/admin/catalog/brands",
    "POST",
    {
      name:"QA Test Brand",
      slug:tag+"-brand",
      logo:uploaded.image.url,
      isActive:false
    }
  );

  brandId = brand.data.item._id;

  assert.equal(brand.response.status,201);

  pass("Brand creation");

  const payload = {
    name:"QA Test Product",
    slug:tag+"-product",
    sku:tag.toUpperCase(),
    category:categoryId,
    brand:brandId,
    regularPrice:1000,
    salePrice:800,
    stock:10,
    mainImage:uploaded.image.url,
    images:[uploaded.image.url],
    isActive:false
  };

  const product = await request(
    "/api/admin/catalog/products",
    "POST",
    payload
  );

  productId = product.data.item._id;

  assert.equal(product.response.status,201);
  assert.equal(product.data.item.finalPrice,800);
  assert.equal(product.data.item.discountPercentage,20);

  pass("Product creation");
  pass("Automatic discount calculation");

  const updated = await request(
    "/api/admin/catalog/products/"+productId,
    "PUT",
    {
      ...payload,
      salePrice:750,
      stock:20
    }
  );

  assert.equal(updated.data.item.stock,20);
  assert.equal(updated.data.item.finalPrice,750);

  pass("Product update");

  const stored = await request(
    "/api/admin/catalog/products/"+productId
  );

  assert.equal(stored.data.item.stock,20);

  pass("Product persistence verified");

  const hidden = await fetch(
    base+"/api/store/products/"+payload.slug
  );

  assert.equal(hidden.status,404);

  pass("Inactive product hidden from public store");

  console.log("\nTOTAL FUNCTIONAL CHECKS PASSED:",passed);

} catch(error) {

  const safe = String(error.message)
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi,"[REDACTED]");

  console.error("TEST FAILED:",safe);
  process.exitCode = 1;

} finally {

  console.log("\n=== TEST DATA CLEANUP ===");

  if (mongoose.connection.name === "nuurmart_mern") {

    for (const [model,id,slug] of [
      [Product,productId,tag+"-product"],
      [Brand,brandId,tag+"-brand"],
      [Category,categoryId,tag+"-category"]
    ]) {

      try {

        const result = await model.deleteOne({
          slug,
          ...(id ? {_id:id} : {})
        });

        console.log(
          model.modelName,
          "test records removed:",
          result.deletedCount
        );

      } catch {

        cleanupFailed = true;

        console.log(
          "WARNING: Cleanup failed:",
          model.modelName
        );
      }
    }
  }

  if (fileId) {

    try {

      const auth = Buffer.from(
        process.env.IMAGEKIT_PRIVATE_KEY+":"
      ).toString("base64");

      const result = await fetch(
        "https://api.imagekit.io/v1/files/"+
        encodeURIComponent(fileId),
        {
          method:"DELETE",
          headers:{
            Authorization:"Basic "+auth
          },
          signal:AbortSignal.timeout(20000)
        }
      );

      if (result.ok) {

        console.log("PASS: Temporary image removed");

      } else {

        cleanupFailed = true;
        console.log(
          "WARNING: Image cleanup HTTP",
          result.status
        );
      }

    } catch {

      cleanupFailed = true;
      console.log("WARNING: Image cleanup failed");

    }
  }

  if (cleanupFailed) process.exitCode = 1;

  await mongoose.disconnect();

  console.log("Test identifier:",tag);
  console.log("NO EXISTING STORE DATA INTENTIONALLY MODIFIED");

}

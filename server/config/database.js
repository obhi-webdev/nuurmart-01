import mongoose from "mongoose";

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required");
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: "nuurmart_mern",
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
    autoIndex: false,
    autoCreate: false
  });

  if (mongoose.connection.name !== "nuurmart_mern") {
    await mongoose.disconnect();
    throw new Error("Unexpected database");
  }

  console.log("MongoDB connected:", mongoose.connection.name);
}


export function databaseReady() {
  return mongoose.connection.readyState === 1;
}

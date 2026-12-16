import mongoose from "mongoose";

const schema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  desktopImage: {
    type: String,
    required: true
  },
  mobileImage: {
    type: String,
    default: ""
  },
  position: {
    type: String,
    enum: ["hero", "hero-side", "promotional"],
    default: "hero"
  },
  link: {
    type: String,
    default: ""
  },
  sortOrder: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

export default mongoose.model("Banner", schema);

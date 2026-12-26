import mongoose from "mongoose";

const schema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  slug: {
    type: String,
    required: true,
    unique: true
  },
  type: {
    type: String,
    enum: [
      "products",
      "categories",
      "brands",
      "banner",
      "reviews"
    ],
    default: "products"
  },
  source: {
    type: String,
    enum: [
      "manual",
      "category",
      "featured",
      "best-selling",
      "latest"
    ]
  },
  layout: {
    type: String,
    enum: ["grid", "slider", "horizontal", "banner"],
    default: "slider"
  },
  products: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product"
  }],
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Category",
    default: null
  },
  bannerImage: {
    type: String,
    default: ""
  },
  viewAllLink: {
    type: String,
    default: ""
  },
  productLimit: {
    type: Number,
    default: 10,
    min: 1,
    max: 100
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

export default mongoose.model("HomeSection", schema);

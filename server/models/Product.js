import mongoose from "mongoose";

const variantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  sku: {
    type: String,
    trim: true
  },
  regularPrice: {
    type: Number,
    required: true,
    min: 0
  },
  salePrice: {
    type: Number,
    default: null,
    min: 0
  },
  stock: {
    type: Number,
    default: 0,
    min: 0,
    validate: Number.isInteger
  }
});

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  sku: {
    type: String,
    required: true,
    unique: true
  },
  shortDescription: {
    type: String,
    default: ""
  },
  description: {
    type: String,
    default: ""
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Category",
    required: true
  },
  brand: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Brand",
    default: null
  },
  regularPrice: {
    type: Number,
    required: true,
    min: 0
  },
  salePrice: {
    type: Number,
    default: null,
    min: 0
  },
  stock: {
    type: Number,
    default: 0,
    min: 0,
    validate: Number.isInteger
  },
  mainImage: {
    type: String,
    default: ""
  },
  images: [String],
  variants: [variantSchema],
  tags: [String],
  badge: {
    type: String,
    default: ""
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  isBestSelling: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  seoTitle: String,
  seoDescription: String
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

schema.pre("validate", function () {
  if (
    this.salePrice !== null &&
    this.salePrice > this.regularPrice
  ) {
    this.invalidate(
      "salePrice",
      "Sale price cannot exceed regular price"
    );
  }

  for (const variant of this.variants) {
    if (
      variant.salePrice !== null &&
      variant.salePrice > variant.regularPrice
    ) {
      this.invalidate(
        "variants",
        "Invalid variant sale price"
      );
    }
  }
});

schema.virtual("finalPrice").get(function () {
  return this.salePrice ?? this.regularPrice;
});

schema.virtual("discountPercentage").get(function () {
  if (
    this.salePrice === null ||
    this.regularPrice <= 0
  ) return 0;

  return Math.round(
    ((this.regularPrice - this.salePrice) /
      this.regularPrice) * 100
  );
});

schema.index({ category: 1, isActive: 1 });
schema.index({ isBestSelling: 1, isActive: 1 });

export default mongoose.model("Product", schema);

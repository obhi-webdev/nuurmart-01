import mongoose from "mongoose";

const schema = new mongoose.Schema({

  _id: {
    type: String,
    required: true
  },

  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true
  },

  productName: {
    type: String,
    required: true
  },

  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: Number.isInteger
  },

  comment: {
    type: String,
    required: true,
    trim: true,
    minlength: 10,
    maxlength: 1000
  },

  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending"
  },

  moderatedAt: Date,

  moderatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    select: false
  }

}, {timestamps: true});

schema.index({
  productId: 1,
  status: 1,
  createdAt: -1
});

schema.index({
  status: 1,
  createdAt: -1
});

export default mongoose.model("Review", schema);

import mongoose from "mongoose";

const itemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true
  },
  variantId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  name: {
    type: String,
    required: true
  },
  variantName: String,
  sku: String,
  image: String,
  quantity: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isInteger
  },
  unitPriceMinor: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isSafeInteger
  },
  lineTotalMinor: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isSafeInteger
  },

  netLineTotalMinor:{
    type:Number,
    min:0,
    validate:Number.isSafeInteger
  }
}, {_id: false});

const schema = new mongoose.Schema({

  _id: {
    type: String,
    required: true
  },

  orderNumber: {
    type: String,
    required: true,
    unique: true
  },

  customerAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    select: false,
    immutable: true
  },

  idempotencyHash: {
    type: String,
    required: true,
    select: false
  },

  customer: {
    name: {
      type: String,
      required: true,
      trim: true
    },
    phone: {
      type: String,
      required: true
    },
    address: {
      type: String,
      required: true
    },
    note: {
      type: String,
      default: ""
    }
  },

  items: {
    type: [itemSchema],
    validate: value => value.length > 0
  },

  deliveryArea: {
    type: String,
    enum: ["inside-dhaka","outside-dhaka"],
    required: true
  },

  subtotalMinor: {
    type: Number,
    required: true,
    min: 0
  },

  couponCode:{
    type:String,
    default:null
  },

  discountMinor:{
    type:Number,
    default:0,
    min:0,
    validate:Number.isSafeInteger
  },

  deliveryChargeMinor: {
    type: Number,
    required: true,
    min: 0
  },

  totalMinor: {
    type: Number,
    required: true,
    min: 0
  },

  currency: {
    type: String,
    default: "BDT"
  },

  paymentMethod: {
    type: String,
    enum: ["cod"],
    default: "cod"
  },

  paymentStatus: {
    type: String,
    enum: ["unpaid","paid"],
    default: "unpaid"
  },

  status: {
    type: String,
    enum: [
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled"
    ],
    default: "pending"
  },

  statusHistory: [{
    from: String,
    to: String,
    changedAt: {
      type: Date,
      default: Date.now
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  }],

  metaPurchaseConsent:{
    type:Boolean,
    default:false,
    select:false
  },

  metaPurchasePixelId:{
    type:String,
    default:"",
    select:false
  },

  metaPurchaseSentAt:{
    type:Date,
    select:false
  },

  metaPurchaseClaim:{
    type:new mongoose.Schema({
      id:String,
      at:Date
    },{_id:false}),
    default:undefined,
    select:false
  },

  paymentRecordedAt: Date,

  paymentRecordedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  stockDeducted: {
    type: Boolean,
    default: true
  }

}, {timestamps:true});

schema.index({createdAt:-1});
schema.index({status:1,createdAt:-1});
schema.index({"customer.phone":1});
schema.index({
  customerAccountId:1,
  createdAt:-1,
  _id:-1
});

export default mongoose.model("Order",schema);

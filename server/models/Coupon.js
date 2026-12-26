import mongoose from "mongoose";

const schema=new mongoose.Schema({

  _id:{
    type:String,
    required:true
  },

  name:{
    type:String,
    required:true,
    trim:true,
    maxlength:100
  },

  discountType:{
    type:String,
    enum:["percentage","fixed"],
    required:true
  },

  percent:{
    type:Number,
    default:null,
    min:1,
    max:100,
    validate:Number.isInteger
  },

  amountMinor:{
    type:Number,
    default:null,
    min:1
  },

  minimumSubtotalMinor:{
    type:Number,
    default:0,
    min:0
  },

  maxDiscountMinor:{
    type:Number,
    default:null,
    min:1
  },

  usageLimit:{
    type:Number,
    default:null,
    min:1
  },

  usedCount:{
    type:Number,
    default:0,
    min:0
  },

  expiresOn:{
    type:String,
    default:null
  },

  isActive:{
    type:Boolean,
    default:true
  }

},{timestamps:true});

export default mongoose.model("Coupon",schema);

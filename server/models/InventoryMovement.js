import mongoose from "mongoose";

const schema = new mongoose.Schema({

  _id:{
    type:String,
    required:true
  },

  productId:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"Product",
    required:true
  },

  variantId:{
    type:mongoose.Schema.Types.ObjectId,
    default:null
  },

  productName:String,

  variantName:String,

  sku:String,

  previousStock:{
    type:Number,
    required:true,
    min:0
  },

  newStock:{
    type:Number,
    required:true,
    min:0
  },

  difference:{
    type:Number,
    required:true
  },

  reason:{
    type:String,
    required:true,
    maxlength:200
  },

  changedBy:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"User",
    required:true
  }

},{timestamps:true});

schema.index({productId:1,createdAt:-1});
schema.index({createdAt:-1});

export default mongoose.model(
  "InventoryMovement",
  schema
);

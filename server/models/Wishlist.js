
import mongoose from "mongoose";

export const MAX_WISHLIST_ITEMS=100;

const schema=new mongoose.Schema({

  _id:{

    type:mongoose.Schema.Types.ObjectId,

    ref:"User",

    required:true

  },

  productIds:{

    type:[{

      type:mongoose.Schema.Types.ObjectId,

      ref:"Product"

    }],

    default:[],

    validate:{

      validator:values=>
        values.length<=MAX_WISHLIST_ITEMS,

      message:"Wishlist limit exceeded"

    }

  }

},{
  timestamps:true
});

export default mongoose.model("Wishlist",schema);

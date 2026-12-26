import mongoose from "mongoose";

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254
  },
  passwordHash: {
    type: String,
    required: true,
    select: false
  },
  emailVerifiedAt: {
    type: Date,
    default: null
  },

  emailVerificationTokenHash: {
    type: String,
    select: false
  },

  emailVerificationExpiresAt: {
    type: Date,
    select: false
  },

  emailVerificationRequestedAt: {
    type: Date,
    select: false
  },

  passwordResetTokenHash: {
    type: String,
    select: false
  },

  passwordResetExpiresAt: {
    type: Date,
    select: false
  },

  passwordResetRequestedAt: {
    type: Date,
    select: false
  },

  passwordResetVersion: {
    type: Number,
    select: false
  },

  savedAddress: {

    type:new mongoose.Schema({

      recipientName:{
        type:String,
        trim:true,
        maxlength:100,
        required:true
      },

      phone:{
        type:String,
        match:/^01[3-9]\d{8}$/,
        required:true
      },

      address:{
        type:String,
        trim:true,
        maxlength:500,
        required:true
      },

      deliveryArea:{
        type:String,
        enum:["inside-dhaka","outside-dhaka"],
        required:true
      }

    },{_id:false}),

    default:null

  },

  role: {
    type: String,
    enum: ["superadmin", "admin", "customer"],
    default: "customer"
  },
  isActive: {
    type: Boolean,
    default: true
  },
  tokenVersion: {
    type: Number,
    default: 0,
    select: false
  }
}, { timestamps: true });

schema.index(
  {emailVerificationTokenHash:1},
  {sparse:true}
);

schema.index(
  {passwordResetTokenHash:1},
  {sparse:true}
);

export default mongoose.model("User", schema);

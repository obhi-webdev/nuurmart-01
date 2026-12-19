import mongoose from "mongoose";

const schema = new mongoose.Schema({
  key: {
    type: String,
    default: "website",
    unique: true
  },
  websiteName: {
    type: String,
    default: "Nuurmart"
  },
  logo: {
    type: String,
    default: ""
  },
  footerLogo: {
    type: String,
    default: ""
  },
  favicon: {
    type: String,
    default: ""
  },
  primaryColor: {
    type: String,
    default: "#FF851B"
  },
  navigationColor: {
    type: String,
    default: "#062321"
  },
  backgroundColor: {
    type: String,
    default: "#F9F7F2"
  },
  phone: String,
  email: String,
  address: String,
  facebook: String,
  instagram: String,
  whatsapp: String,
  currency: {
    type: String,
    default: "BDT"
  },
  insideDhakaCharge: {
    type: Number,
    default: 80,
    min: 0
  },
  outsideDhakaCharge: {
    type: Number,
    default: 130,
    min: 0
  },
  cashOnDelivery: {
    type: Boolean,
    default: true
  },
  metaPixelId: {
    type: String,
    default: ""
  },
  metaPixelEnabled: {
    type: Boolean,
    default: false
  },
  seoTitle: String,
  seoDescription: String
}, { timestamps: true });

export default mongoose.model("Settings", schema);

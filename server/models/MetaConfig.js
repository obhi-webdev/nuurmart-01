import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: {
    type: String,
    default: "meta"
  },

  pixelId: {
    type: String,
    default: ""
  },

  enabled: {
    type: Boolean,
    default: false
  },

  encryptedToken: {
    type: String,
    default: "",
    select: false
  },

  testEventCode: {
    type: String,
    default: ""
  }
}, {
  timestamps: true
});

schema.set("toJSON", {
  transform(doc, result) {
    delete result.encryptedToken;
    return result;
  }
});

export default mongoose.model("MetaConfig", schema);

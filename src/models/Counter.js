const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    scope: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    seq: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

counterSchema.index({ name: 1, scope: 1 }, { unique: true });

counterSchema.statics.getNextSequence = async function (name, scope) {
  const counter = await this.findOneAndUpdate(
    { name, scope },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return counter.seq;
};

module.exports = mongoose.model("Counter", counterSchema);

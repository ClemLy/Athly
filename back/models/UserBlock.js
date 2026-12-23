const mongoose = require("mongoose");

// Blocage d'un compte par un autre (#86). Il coupe le contact dans les deux
// sens : voir services/block.service.js.
const UserBlockSchema = new mongoose.Schema(
  {
    blocker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    blocked: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

UserBlockSchema.index({ blocker: 1, blocked: 1 }, { unique: true });
UserBlockSchema.index({ blocked: 1 });

module.exports = mongoose.model("UserBlock", UserBlockSchema);

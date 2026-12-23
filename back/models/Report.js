const mongoose = require("mongoose");

// Signalement d'un compte (#86). Lu et marqué traité par
// scripts/signalements.js, supprimé six mois après par la purge.
const REASONS = ["pseudo", "harcelement", "triche", "autre"];

const ReportSchema = new mongoose.Schema(
  {
    reporter:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reported:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason:    { type: String, enum: REASONS, required: true },
    text:      { type: String, default: "", maxlength: 300 },
    status:    { type: String, enum: ["open", "handled"], default: "open" },
    handledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Un seul signalement en cours par personne visée.
ReportSchema.index(
  { reporter: 1, reported: 1 },
  { unique: true, partialFilterExpression: { status: "open" } }
);
ReportSchema.index({ reported: 1 });
ReportSchema.index({ status: 1, handledAt: 1 });

module.exports = mongoose.model("Report", ReportSchema);
module.exports.REASONS = REASONS;

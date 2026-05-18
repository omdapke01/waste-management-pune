import mongoose from "mongoose";

const alertSchema = new mongoose.Schema(
  {
    ward: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WardData"
    },
    alertType: {
      type: String,
      enum: [
        "aqi_threshold_breach",
        "rainfall_risk",
        "dengue_spike",
        "malaria_spike",
        "waste_hotspot",
        "system"
      ],
      required: true
    },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    triggerMetric: {
      type: String,
      trim: true
    },
    triggerValue: {
      type: Number
    },
    thresholdValue: {
      type: Number
    },
    status: {
      type: String,
      enum: ["active", "acknowledged", "resolved"],
      default: "active"
    },
    generatedAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    resolvedAt: {
      type: Date
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  { timestamps: true }
);

alertSchema.index({ ward: 1, status: 1, generatedAt: -1 });
alertSchema.index({ alertType: 1, severity: 1, generatedAt: -1 });
alertSchema.index({ generatedAt: -1 });

export const Alert = mongoose.model("Alert", alertSchema);

import mongoose from "mongoose";

const wasteReportSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      enum: ["citizen", "camera_feed"],
      required: true
    },
    reporterUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    ward: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WardData"
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
        required: true
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(value) {
            return value.length === 2;
          },
          message: "Location coordinates must be [longitude, latitude]."
        }
      }
    },
    yoloDetections: {
      type: [String],
      default: [],
      enum: [
        "stagnant water",
        "plastic waste",
        "mixed garbage",
        "overflowing bin",
        "construction debris",
        "other"
      ]
    },
    confidenceScores: {
      type: [Number],
      default: []
    },
    riskScore: {
      type: Number,
      min: 0
    },
    status: {
      type: String,
      enum: ["pending", "verified", "resolved", "rejected"],
      default: "pending"
    },
    description: {
      type: String,
      trim: true
    },
    detectedAt: {
      type: Date,
      required: true,
      default: Date.now
    }
  },
  { timestamps: true }
);

wasteReportSchema.index({ location: "2dsphere" });
wasteReportSchema.index({ ward: 1, status: 1, detectedAt: -1 });
wasteReportSchema.index({ sourceType: 1, detectedAt: -1 });
wasteReportSchema.index({ yoloDetections: 1 });

export const WasteReport = mongoose.model("WasteReport", wasteReportSchema);

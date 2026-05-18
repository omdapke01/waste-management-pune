import mongoose from "mongoose";

const geoBoundarySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Polygon", "MultiPolygon"],
      required: true
    },
    coordinates: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      validate: {
        validator(value) {
          return Array.isArray(value) && value.length > 0;
        },
        message: "Boundary coordinates must be a non-empty array."
      }
    }
  },
  { _id: false }
);

const wardDataSchema = new mongoose.Schema(
  {
    wardCode: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    wardName: {
      type: String,
      required: true,
      trim: true
    },
    city: {
      type: String,
      required: true,
      default: "Pune",
      trim: true
    },
    zone: {
      type: String,
      trim: true
    },
    boundary: {
      type: geoBoundarySchema,
      required: true
    },
    centroid: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point"
      },
      coordinates: {
        type: [Number],
        validate: {
          validator(value) {
            return value.length === 2;
          },
          message: "Centroid coordinates must be [longitude, latitude]."
        }
      }
    },
    populationTotal: {
      type: Number,
      min: 0
    },
    households: {
      type: Number,
      min: 0
    },
    malePopulation: {
      type: Number,
      min: 0
    },
    femalePopulation: {
      type: Number,
      min: 0
    },
    literacyRate: {
      type: Number,
      min: 0,
      max: 100
    },
    maleLiteracyRate: {
      type: Number,
      min: 0,
      max: 100
    },
    femaleLiteracyRate: {
      type: Number,
      min: 0,
      max: 100
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  { timestamps: true }
);

wardDataSchema.index({ wardName: 1, city: 1 });
wardDataSchema.index({ boundary: "2dsphere" });
wardDataSchema.index({ centroid: "2dsphere" });

export const WardData = mongoose.model("WardData", wardDataSchema);

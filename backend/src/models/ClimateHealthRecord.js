import mongoose from "mongoose";

const climateHealthRecordSchema = new mongoose.Schema(
  {
    ward: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WardData",
      required: true
    },
    year: {
      type: Number,
      required: true,
      min: 1990
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12
    },
    periodStart: {
      type: Date
    },
    periodEnd: {
      type: Date
    },
    avgAqi: {
      type: Number,
      min: 0
    },
    maxAqi: {
      type: Number,
      min: 0
    },
    avgTemperatureC: {
      type: Number
    },
    totalRainfallMm: {
      type: Number,
      min: 0
    },
    rainyDays: {
      type: Number,
      min: 0
    },
    dengueCases: {
      type: Number,
      default: 0,
      min: 0
    },
    malariaCases: {
      type: Number,
      default: 0,
      min: 0
    },
    diseaseBurdenIndex: {
      type: Number,
      min: 0
    },
    sourceSummary: {
      airQuality: {
        type: String,
        default: "air_qaulity(2015-2020).csv"
      },
      dengue: {
        type: String,
        default: "dengue(2015-2025).csv"
      },
      malaria: {
        type: String,
        default: "malaria(2015-2025).csv"
      },
      rainfall: {
        type: String,
        default: "RFone_imd_rf_1x1_2024.nc"
      }
    },
    ingestionNotes: {
      type: String,
      trim: true
    }
  },
  { timestamps: true }
);

climateHealthRecordSchema.index({ ward: 1, year: 1, month: 1 }, { unique: true });
climateHealthRecordSchema.index({ year: -1, month: -1 });
climateHealthRecordSchema.index({ dengueCases: -1, malariaCases: -1 });

export const ClimateHealthRecord = mongoose.model("ClimateHealthRecord", climateHealthRecordSchema);

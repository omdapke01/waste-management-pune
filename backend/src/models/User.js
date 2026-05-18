import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ["Admin", "Municipal Officer", "Citizen"],
      required: true,
      default: "Citizen"
    },
    assignedWard: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WardData"
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

userSchema.index({ role: 1 });
userSchema.index({ assignedWard: 1 });

export const User = mongoose.model("User", userSchema);

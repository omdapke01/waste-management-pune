import mongoose from "mongoose";

export const connectDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI || "mongodb://mongodb:27017/smart_city";
  await mongoose.connect(mongoUri, {
    autoIndex: true
  });
};

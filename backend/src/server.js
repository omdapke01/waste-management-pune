import "dotenv/config";
import cors from "cors";
import express from "express";
import { connectDatabase } from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import citizenReportRoutes from "./routes/citizenReportRoutes.js";
import geoRoutes from "./routes/geoRoutes.js";
import opsRoutes from "./routes/opsRoutes.js";
import { createSystemRoutes } from "./routes/systemRoutes.js";
import { scheduleDiseaseRiskCron } from "./jobs/diseaseRiskCron.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "backend", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/reports", citizenReportRoutes);
app.use("/api/geo", geoRoutes);
app.use("/api/ops", opsRoutes);

const startServer = async () => {
  try {
    await connectDatabase();
    const cron = scheduleDiseaseRiskCron();
    app.use("/api/system", createSystemRoutes(cron.triggerNow));

    app.listen(PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`Backend API listening on port ${PORT}`);
      // eslint-disable-next-line no-console
      console.log("Disease risk cron scheduled.");
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Failed to start backend:", error);
    process.exit(1);
  }
};

startServer();

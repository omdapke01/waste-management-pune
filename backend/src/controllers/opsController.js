import { Alert, ClimateHealthRecord, WasteReport, WardData } from "../models/index.js";

export const listAlerts = async (_req, res) => {
  try {
    const alerts = await Alert.find()
      .sort({ generatedAt: -1, createdAt: -1 })
      .limit(100)
      .populate("ward", "wardName wardCode");
    return res.status(200).json({ alerts });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch alerts", error: error.message });
  }
};

export const getOpsSummary = async (_req, res) => {
  try {
    const [wardCount, reportCount, alertCount, latestClimate] = await Promise.all([
      WardData.countDocuments(),
      WasteReport.countDocuments(),
      Alert.countDocuments({ status: "active" }),
      ClimateHealthRecord.findOne().sort({ year: -1, month: -1 }).lean()
    ]);

    return res.status(200).json({
      wardCount,
      reportCount,
      activeAlertCount: alertCount,
      latestPeriod: latestClimate ? `${latestClimate.year}-${String(latestClimate.month).padStart(2, "0")}` : null
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch ops summary", error: error.message });
  }
};

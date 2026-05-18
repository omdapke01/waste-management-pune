import cron from "node-cron";

import { getLatestWardAggregate } from "../controllers/citizenReportController.js";
import { Alert, WardData } from "../models/index.js";
import { predictDiseaseRisk } from "../services/mlClient.js";
import { triggerMockNotification } from "../services/notificationService.js";

const createCriticalAlert = async ({ ward, prediction }) => {
  const alert = await Alert.create({
    ward: ward._id,
    alertType: "dengue_spike",
    severity: "critical",
    title: `Critical disease risk detected for ${ward.wardName}`,
    message: `Predicted disease risk is critical with confidence ${Number(
      prediction.confidence_score || 0
    ).toFixed(2)}`,
    triggerMetric: "disease-risk",
    triggerValue: Number(prediction.predicted_value || 0),
    thresholdValue: 0,
    status: "active",
    generatedAt: new Date(),
    metadata: prediction
  });

  await triggerMockNotification({
    wardName: ward.wardName,
    riskLabel: prediction.risk_label,
    confidenceScore: prediction.confidence_score
  });

  return alert;
};

const runDailyDiseaseRiskCheck = async () => {
  const wards = await WardData.find().select("_id wardName").lean();
  for (const ward of wards) {
    // eslint-disable-next-line no-await-in-loop
    const features = await getLatestWardAggregate(ward._id);
    if (!features) {
      // eslint-disable-next-line no-continue
      continue;
    }

    try {
      // eslint-disable-next-line no-await-in-loop
      const prediction = await predictDiseaseRisk(features);
      if (prediction.risk_label === "Critical") {
        // eslint-disable-next-line no-await-in-loop
        await createCriticalAlert({ ward, prediction });
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(`Daily risk check failed for ward ${ward.wardName}:`, error.message);
    }
  }
};

export const scheduleDiseaseRiskCron = () => {
  const cronExpr = process.env.DISEASE_CRON_EXPR || "0 2 * * *";
  const task = cron.schedule(
    cronExpr,
    async () => {
      await runDailyDiseaseRiskCheck();
    },
    { timezone: process.env.CRON_TZ || "Asia/Kolkata" }
  );

  return {
    task,
    triggerNow: runDailyDiseaseRiskCheck
  };
};

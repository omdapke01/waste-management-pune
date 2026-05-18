import { WardData } from "../models/index.js";
import { getLatestWardAggregate } from "./citizenReportController.js";
import { predictDiseaseRisk } from "../services/mlClient.js";
import { mlClient } from "../services/mlClient.js";

const toRiskLevel = (riskLabel) => riskLabel || "Low";

export const getWardRiskGeoJson = async (_req, res) => {
  try {
    const wards = await WardData.find().lean();
    const features = [];

    for (const ward of wards) {
      // eslint-disable-next-line no-await-in-loop
      const aggregate = await getLatestWardAggregate(ward._id);
      let riskLabel = "Low";
      let riskValue = 0;

      if (aggregate) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const prediction = await predictDiseaseRisk(aggregate);
          riskLabel = toRiskLevel(prediction.risk_label);
          riskValue = Number(prediction.predicted_value || 0);
        } catch (_error) {
          riskLabel = "Low";
          riskValue = Number(aggregate.dengue_cases || 0) + Number(aggregate.malaria_cases || 0);
        }
      }

      features.push({
        type: "Feature",
        geometry: ward.boundary || null,
        properties: {
          wardId: ward._id.toString(),
          wardName: ward.wardName,
          wardCode: ward.wardCode,
          riskLabel,
          riskValue
        }
      });
    }

    return res.status(200).json({
      type: "FeatureCollection",
      features
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to build ward risk GeoJSON", error: error.message });
  }
};

export const explainWardRisk = async (req, res) => {
  try {
    const { wardId } = req.params;
    const aggregate = await getLatestWardAggregate(wardId);
    if (!aggregate) {
      return res.status(404).json({ message: "No aggregate data found for ward." });
    }

    const response = await mlClient.post("/explain/risk", { features: aggregate });
    const topFactors = (response.data?.top_factors || []).map((item) => ({
      feature: item.feature,
      contribution: Number(item.contribution || 0),
      contributionPercent: Number(item.contribution_percent || 0)
    }));
    return res.status(200).json({
      prediction: Number(response.data?.prediction || 0),
      topFactors
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to explain risk", error: error.message });
  }
};

import { Alert, ClimateHealthRecord, WardData, WasteReport } from "../models/index.js";
import { analyzeWasteImage } from "../services/mlClient.js";

const mapDetectionsToTags = (detections = []) => {
  const allowed = new Set([
    "stagnant water",
    "plastic waste",
    "mixed garbage",
    "overflowing bin",
    "construction debris",
    "other"
  ]);
  const tags = detections
    .map((detection) => detection.label)
    .filter(Boolean)
    .map((label) => label.toLowerCase());
  const normalized = tags.map((tag) => (allowed.has(tag) ? tag : "other"));
  return [...new Set(normalized)];
};

export const createCitizenReport = async (req, res) => {
  try {
    const { wardId, imageUrl, imageBase64, latitude, longitude, description } = req.body;

    if (!wardId || !imageUrl || latitude == null || longitude == null) {
      return res.status(400).json({
        message: "wardId, imageUrl, latitude, and longitude are required"
      });
    }

    const ward = await WardData.findById(wardId);
    if (!ward) {
      return res.status(404).json({ message: "Ward not found" });
    }

    const yoloResponse = await analyzeWasteImage({
      imageBase64: imageBase64 || "",
      source: "citizen"
    });

    const tags = mapDetectionsToTags(yoloResponse?.detections || []);
    const report = await WasteReport.create({
      sourceType: "citizen",
      reporterUserId: req.user._id,
      ward: ward._id,
      imageUrl,
      description,
      location: {
        type: "Point",
        coordinates: [Number(longitude), Number(latitude)]
      },
      yoloDetections: tags.length ? tags : ["other"],
      confidenceScores: (yoloResponse?.detections || []).map((item) => Number(item.confidence || 0)),
      detectedAt: new Date()
    });

    return res.status(201).json({
      message: "Report created successfully",
      report,
      mlAnalysis: yoloResponse
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create report", error: error.message });
  }
};

export const listCitizenReports = async (req, res) => {
  try {
    const reports = await WasteReport.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("ward", "wardName wardCode city")
      .populate("reporterUserId", "fullName email role");
    return res.status(200).json({ reports });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch reports", error: error.message });
  }
};

export const createManualAlert = async (req, res) => {
  try {
    const { wardId, severity, title, message } = req.body;
    const alert = await Alert.create({
      ward: wardId || null,
      alertType: "system",
      severity: severity || "medium",
      title: title || "Manual alert",
      message: message || "Manual alert created by operator",
      status: "active",
      generatedAt: new Date()
    });
    return res.status(201).json({ alert });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create alert", error: error.message });
  }
};

export const getLatestWardAggregate = async (wardId) => {
  const [climate, wasteCount] = await Promise.all([
    ClimateHealthRecord.findOne({ ward: wardId }).sort({ year: -1, month: -1 }).lean(),
    WasteReport.countDocuments({
      ward: wardId,
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    })
  ]);

  if (!climate) {
    return null;
  }

  const rainfall = Number(climate.totalRainfallMm || 0);
  const dengue = Number(climate.dengueCases || 0);
  const malaria = Number(climate.malariaCases || 0);
  const aqi = Number(climate.avgAqi || 0);
  const waterLogging = rainfall * 0.65;
  const wasteDensity = (wasteCount * 0.6) + (aqi * 0.2) + ((dengue + malaria) * 0.2);

  return {
    rainfall_mm: rainfall,
    Rainfall_Lag_1Month: rainfall,
    avg_aqi: aqi,
    dengue_cases: dengue,
    malaria_cases: malaria,
    Water_Logging_Index: waterLogging,
    Waste_Density_Score: wasteDensity
  };
};

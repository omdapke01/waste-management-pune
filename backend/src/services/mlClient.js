import axios from "axios";

const ML_SERVICE_BASE_URL = process.env.ML_SERVICE_BASE_URL || "http://localhost:8000";

export const mlClient = axios.create({
  baseURL: ML_SERVICE_BASE_URL,
  timeout: 30_000
});

export const analyzeWasteImage = async ({ imageBase64, source = "citizen" }) => {
  const { data } = await mlClient.post("/analyze/waste", {
    image_base64: imageBase64,
    source
  });
  return data;
};

export const predictDiseaseRisk = async (features) => {
  const { data } = await mlClient.post("/predict/disease-risk", { features });
  return data;
};

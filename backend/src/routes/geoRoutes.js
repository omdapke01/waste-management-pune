import { Router } from "express";

import { explainWardRisk, getWardRiskGeoJson } from "../controllers/geoController.js";

const router = Router();

router.get("/ward-risk", getWardRiskGeoJson);
router.post("/ward-risk/:wardId/explain", explainWardRisk);

export default router;
